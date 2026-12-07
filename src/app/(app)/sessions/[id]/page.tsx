import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  diagnosticSessions,
  telemetryRecords,
  vehicleBrands,
  vehicleModels,
  vehicles,
} from "@/db/schema";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
};

function fmtNum(v: string | number | null | undefined, suffix = ""): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return "—";
  return `${n.toLocaleString("pl-PL")}${suffix}`;
}

function fmtDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return `${h} h ${rm} min`;
  }
  return `${m} min ${s} s`;
}

export default async function SessionDetailPage({ params }: Props) {
  const { id } = await params;

  const authSession = await auth.api.getSession({
    headers: await headers(),
  });

  if (!authSession) {
    redirect("/login");
  }

  const [row] = await db
    .select({
      id: diagnosticSessions.id,
      filename: diagnosticSessions.filename,
      sessionStart: diagnosticSessions.sessionStart,
      sessionEnd: diagnosticSessions.sessionEnd,
      durationSeconds: diagnosticSessions.durationSeconds,
      distanceKm: diagnosticSessions.distanceKm,
      avgSpeedKmh: diagnosticSessions.avgSpeedKmh,
      maxSpeedKmh: diagnosticSessions.maxSpeedKmh,
      maxRpm: diagnosticSessions.maxRpm,
      maxCoolantTempC: diagnosticSessions.maxCoolantTempC,
      avgStftPct: diagnosticSessions.avgStftPct,
      avgLtftPct: diagnosticSessions.avgLtftPct,
      vehicleId: vehicles.id,
      brandName: vehicleBrands.name,
      modelName: vehicleModels.name,
    })
    .from(diagnosticSessions)
    .innerJoin(vehicles, eq(diagnosticSessions.vehicleId, vehicles.id))
    .innerJoin(vehicleModels, eq(vehicles.modelId, vehicleModels.id))
    .innerJoin(vehicleBrands, eq(vehicleModels.brandId, vehicleBrands.id))
    .where(
      and(
        eq(diagnosticSessions.id, id),
        eq(vehicles.userId, authSession.user.id),
      ),
    )
    .limit(1);

  if (!row) {
    notFound();
  }

  const [countRow] = await db
    .select({
      n: sql<number>`count(*)::int`,
    })
    .from(telemetryRecords)
    .where(eq(telemetryRecords.sessionId, id));

  const pointsCount = countRow?.n ?? 0;

  const tiles = [
    { label: "Dystans", value: fmtNum(row.distanceKm, " km") },
    { label: "Czas", value: fmtDuration(row.durationSeconds) },
    { label: "Śr. prędkość", value: fmtNum(row.avgSpeedKmh, " km/h") },
    { label: "Max prędkość", value: fmtNum(row.maxSpeedKmh, " km/h") },
    { label: "Max RPM", value: fmtNum(row.maxRpm) },
    { label: "Max coolant", value: fmtNum(row.maxCoolantTempC, " °C") },
    { label: "Śr. STFT", value: fmtNum(row.avgStftPct, " %") },
    { label: "Śr. LTFT", value: fmtNum(row.avgLtftPct, " %") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">
          {row.brandName} {row.modelName}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Trasa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {row.filename} ·{" "}
          {row.sessionStart.toLocaleString("pl-PL")} –{" "}
          {row.sessionEnd.toLocaleString("pl-PL")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Punktów telemetrii: {pointsCount.toLocaleString("pl-PL")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl border bg-card p-4 text-card-foreground shadow-xs"
          >
            <p className="text-xs font-medium text-muted-foreground">
              {tile.label}
            </p>
            <p className="mt-1 text-sm font-semibold sm:text-base">
              {tile.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/vehicles/${row.vehicleId}`}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          ← Pojazd
        </Link>
        <Link
          href="/sessions"
          className={cn(buttonVariants({ variant: "ghost" }))}
        >
          Wszystkie trasy
        </Link>
        <Link
          href={`/sessions/${id}/dtc`}
          className={cn(buttonVariants({ variant: "ghost" }))}
        >
          DTC
        </Link>
        <Link
          href={`/sessions/${id}/alerts`}
          className={cn(buttonVariants({ variant: "ghost" }))}
        >
          Alerty
        </Link>
      </div>
    </div>
  );
}
