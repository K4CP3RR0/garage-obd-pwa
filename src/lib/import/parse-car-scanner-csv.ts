import { parse } from "csv-parse";
import { Readable } from "stream";
import { resolvePid, type TelemetryField } from "./pid-map";

export type ParsedTelemetryPoint = {
  timestampOffsetMs: number;
  vehicleSpeedKmh?: number;
  engineRpm?: number;
  engineLoadPct?: number;
  throttlePosPct?: number;
  shortTermFuelTrim?: number;
  longTermFuelTrim?: number;
  intakeManifoldPressureKpa?: number;
  massAirFlowGs?: number;
  coolantTempC?: number;
  intakeAirTempC?: number;
  controlModuleVoltage?: number;
};

export type ParsedSessionAggregates = {
  durationSeconds: number;
  distanceKm: number;
  avgSpeedKmh: number | null;
  maxSpeedKmh: number | null;
  maxRpm: number | null;
  maxCoolantTempC: number | null;
  avgStftPct: number | null;
  avgLtftPct: number | null;
  secondsStart: number;
  secondsEnd: number;
};

export type ParseCarScannerResult = {
  points: ParsedTelemetryPoint[];
  aggregates: ParsedSessionAggregates;
  stats: {
    rowsTotal: number;
    rowsMapped: number;
    rowsSkippedUnknownPid: number;
    rowsSkippedBadValue: number;
    uniqueBuckets: number;
    delimiter: string;
    headers: string[];
    /** Przykładowe nierozpoznane PID-y (debug / komunikat błędu). */
    sampleUnknownPids: string[];
  };
};

const BUCKET_MS = 100;

type MutablePoint = ParsedTelemetryPoint;

function toNumber(raw: string): number | null {
  const n = Number.parseFloat(raw.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function bucketOffsetMs(seconds: number, t0: number): number {
  const offsetMs = (seconds - t0) * 1000;
  return Math.round(offsetMs / BUCKET_MS) * BUCKET_MS;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function stripKey(key: string): string {
  return key
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^["']+|["']+$/g, "");
}

/** csv-parse czasem zostawia cudzysłowy / BOM w kluczach — czytamy luźno. */
function cell(row: Record<string, string>, ...names: string[]): string {
  const wanted = new Set(names.map((n) => n.toLowerCase()));
  for (const [k, v] of Object.entries(row)) {
    if (wanted.has(stripKey(k).toLowerCase())) {
      return v ?? "";
    }
  }
  return "";
}

function detectDelimiter(sample: string): ";" | "," {
  const first = sample.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  const semis = (first.match(/;/g) ?? []).length;
  const commas = (first.match(/,/g) ?? []).length;
  return semis >= commas ? ";" : ",";
}

/**
 * Parsuje CSV Car Scanner (SECONDS;PID;VALUE;UNITS) do punktów + KPI.
 */
export async function parseCarScannerCsv(
  input: string | Buffer | Readable,
): Promise<ParseCarScannerResult> {
  let buffer: Buffer;
  if (Buffer.isBuffer(input)) {
    buffer = input;
  } else if (typeof input === "string") {
    buffer = Buffer.from(input);
  } else {
    const chunks: Buffer[] = [];
    for await (const chunk of input) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    buffer = Buffer.concat(chunks);
  }

  const sample = buffer.subarray(0, Math.min(buffer.length, 4096)).toString("utf8");
  const delimiter = detectDelimiter(sample);

  const parser = Readable.from([buffer]).pipe(
    parse({
      columns: true,
      delimiter,
      relax_column_count: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_quotes: true,
    }),
  );

  const buckets = new Map<number, MutablePoint>();
  const speeds: number[] = [];
  const rpms: number[] = [];
  const coolants: number[] = [];
  const stfts: number[] = [];
  const ltfts: number[] = [];
  const unknownPidCounts = new Map<string, number>();
  let headers: string[] = [];

  let rowsTotal = 0;
  let rowsMapped = 0;
  let rowsSkippedUnknownPid = 0;
  let rowsSkippedBadValue = 0;

  let t0: number | null = null;
  let secondsEnd = 0;
  let lastDistanceKm = 0;
  let lastAverageSpeed: number | null = null;

  for await (const row of parser as AsyncIterable<Record<string, string>>) {
    rowsTotal += 1;
    if (headers.length === 0) {
      headers = Object.keys(row).map(stripKey).filter(Boolean);
    }

    const seconds = toNumber(cell(row, "SECONDS", "seconds", "Time", "Czas"));
    const pid = cell(row, "PID", "pid", "Name", "Nazwa").trim();
    const value = toNumber(cell(row, "VALUE", "value", "Wartość", "Wartosc"));

    if (seconds === null || !pid || value === null) {
      rowsSkippedBadValue += 1;
      continue;
    }

    if (t0 === null) t0 = seconds;
    if (seconds > secondsEnd) secondsEnd = seconds;

    const mapping = resolvePid(pid);
    if (!mapping) {
      rowsSkippedUnknownPid += 1;
      unknownPidCounts.set(pid, (unknownPidCounts.get(pid) ?? 0) + 1);
      continue;
    }

    rowsMapped += 1;
    const numeric = mapping.asInteger ? Math.round(value) : value;

    if (mapping.session === "distanceTravelledKm") {
      lastDistanceKm = value;
    }
    if (mapping.session === "averageSpeedKmh") {
      lastAverageSpeed = value;
    }
    if (mapping.session === "vehicleSpeedKmh") {
      speeds.push(value);
    }
    if (mapping.session === "engineRpm") {
      rpms.push(Math.round(value));
    }
    if (mapping.session === "coolantTempC") {
      coolants.push(Math.round(value));
    }
    if (mapping.session === "shortTermFuelTrim") {
      stfts.push(value);
    }
    if (mapping.session === "longTermFuelTrim") {
      ltfts.push(value);
    }

    if (!mapping.telemetry) {
      continue;
    }

    const offsetMs = bucketOffsetMs(seconds, t0);
    let point = buckets.get(offsetMs);
    if (!point) {
      point = { timestampOffsetMs: offsetMs };
      buckets.set(offsetMs, point);
    }

    const field = mapping.telemetry as TelemetryField;
    point[field] = numeric as never;
  }

  if (t0 === null) {
    throw new Error(
      `Pusty/niepoprawny CSV (delimiter='${delimiter}', nagłówki: ${headers.join(" | ") || "brak"})`,
    );
  }

  const durationSeconds = Math.max(0, Math.round(secondsEnd - t0));
  const points = [...buckets.values()].sort(
    (a, b) => a.timestampOffsetMs - b.timestampOffsetMs,
  );

  const sampleUnknownPids = [...unknownPidCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name]) => name);

  const avgFromSamples = mean(speeds);
  const aggregates: ParsedSessionAggregates = {
    durationSeconds,
    distanceKm: round2(Math.max(0, lastDistanceKm)),
    avgSpeedKmh:
      lastAverageSpeed !== null
        ? round2(lastAverageSpeed)
        : avgFromSamples !== null
          ? round2(avgFromSamples)
          : null,
    maxSpeedKmh: speeds.length ? round2(Math.max(...speeds)) : null,
    maxRpm: rpms.length ? Math.max(...rpms) : null,
    maxCoolantTempC: coolants.length ? Math.max(...coolants) : null,
    avgStftPct: mean(stfts) !== null ? round2(mean(stfts)!) : null,
    avgLtftPct: mean(ltfts) !== null ? round2(mean(ltfts)!) : null,
    secondsStart: t0,
    secondsEnd,
  };

  return {
    points,
    aggregates,
    stats: {
      rowsTotal,
      rowsMapped,
      rowsSkippedUnknownPid,
      rowsSkippedBadValue,
      uniqueBuckets: points.length,
      delimiter,
      headers,
      sampleUnknownPids,
    },
  };
}
