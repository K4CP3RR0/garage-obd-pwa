import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  diagnosticSessions,
  telemetryRecords,
  vehicles,
} from "@/db/schema";
import type { ParseCarScannerResult } from "./parse-car-scanner-csv";
import { sessionTimesFromFilename } from "./session-times";

const INSERT_CHUNK = 500;

function numOrNull(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  return String(n);
}

export type PersistParsedSessionInput = {
  db: Db;
  userId: string;
  vehicleId: string;
  filename: string;
  parsed: ParseCarScannerResult;
};

export type PersistParsedSessionResult = {
  sessionId: string;
  pointsInserted: number;
  odometerAddedKm: number;
};

/**
 * Transakcja: sesja + batch telemetrii + bump przebiegu (tylko w górę).
 * Ownership: vehicle musi należeć do userId.
 */
export async function persistParsedSession(
  input: PersistParsedSessionInput,
): Promise<PersistParsedSessionResult> {
  const { db, userId, vehicleId, filename, parsed } = input;
  const safeName = filename.replace(/[/\\]/g, "_").slice(0, 255);

  return db.transaction(async (tx) => {
    const [vehicle] = await tx
      .select({
        id: vehicles.id,
        baseOdometerKm: vehicles.baseOdometerKm,
      })
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicleId), eq(vehicles.userId, userId)))
      .limit(1);

    if (!vehicle) {
      throw new Error("Pojazd nie istnieje albo nie należy do Ciebie");
    }

    const { sessionStart, sessionEnd } = sessionTimesFromFilename(
      safeName,
      parsed.aggregates.durationSeconds,
    );

    const [session] = await tx
      .insert(diagnosticSessions)
      .values({
        vehicleId,
        filename: safeName,
        sessionStart,
        sessionEnd,
        durationSeconds: parsed.aggregates.durationSeconds,
        distanceKm: numOrNull(parsed.aggregates.distanceKm) ?? "0.00",
        avgSpeedKmh: numOrNull(parsed.aggregates.avgSpeedKmh),
        maxSpeedKmh: numOrNull(parsed.aggregates.maxSpeedKmh),
        maxRpm: parsed.aggregates.maxRpm,
        maxCoolantTempC: parsed.aggregates.maxCoolantTempC,
        avgStftPct: numOrNull(parsed.aggregates.avgStftPct),
        avgLtftPct: numOrNull(parsed.aggregates.avgLtftPct),
        misfireTotalDetected: 0,
        hasDtc: false,
      })
      .returning({ id: diagnosticSessions.id });

    const sessionId = session.id;
    let pointsInserted = 0;

    for (let i = 0; i < parsed.points.length; i += INSERT_CHUNK) {
      const chunk = parsed.points.slice(i, i + INSERT_CHUNK);
      const rows = chunk.map((p) => ({
        sessionId,
        timestampOffsetMs: p.timestampOffsetMs,
        recordedAt: new Date(sessionStart.getTime() + p.timestampOffsetMs),
        vehicleSpeedKmh: numOrNull(p.vehicleSpeedKmh),
        engineRpm: p.engineRpm ?? null,
        engineLoadPct: numOrNull(p.engineLoadPct),
        throttlePosPct: numOrNull(p.throttlePosPct),
        shortTermFuelTrim: numOrNull(p.shortTermFuelTrim),
        longTermFuelTrim: numOrNull(p.longTermFuelTrim),
        intakeManifoldPressureKpa: numOrNull(p.intakeManifoldPressureKpa),
        massAirFlowGs: numOrNull(p.massAirFlowGs),
        coolantTempC: p.coolantTempC ?? null,
        intakeAirTempC: p.intakeAirTempC ?? null,
        controlModuleVoltage: numOrNull(p.controlModuleVoltage),
      }));

      await tx.insert(telemetryRecords).values(rows);
      pointsInserted += rows.length;
    }

    const addKm = Math.max(0, Math.round(parsed.aggregates.distanceKm));
    if (addKm > 0) {
      await tx
        .update(vehicles)
        .set({
          baseOdometerKm: sql`${vehicles.baseOdometerKm} + ${addKm}`,
          updatedAt: new Date(),
        })
        .where(eq(vehicles.id, vehicleId));
    }

    return { sessionId, pointsInserted, odometerAddedKm: addKm };
  });
}
