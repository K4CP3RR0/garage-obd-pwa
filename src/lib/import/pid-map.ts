/**
 * Mapa nazw PID z Car Scanner (kolumna PID, EN) → pola w naszym DOM.
 * CSV jest long-format: SECONDS;PID;VALUE;UNITS — tu tylko „co znaczy ten PID”.
 */


export type TelemetryField =
  | "vehicleSpeedKmh"
  | "engineRpm"
  | "engineLoadPct"
  | "throttlePosPct"
  | "shortTermFuelTrim"
  | "longTermFuelTrim"
  | "intakeManifoldPressureKpa"
  | "massAirFlowGs"
  | "coolantTempC"
  | "intakeAirTempC"
  | "controlModuleVoltage";

/** Wartości używane do KPI sesji / przebiegu, niekoniecznie kolumna telemetrii. */
export type SessionMetricField =
  | "distanceTravelledKm"
  | "averageSpeedKmh"
  | "vehicleSpeedKmh"
  | "engineRpm"
  | "coolantTempC"
  | "shortTermFuelTrim"
  | "longTermFuelTrim";

export type PidMapping = {
  /** Docelowe pole wiersza telemetrii (jeśli zapisujemy punkt). */
  telemetry?: TelemetryField;
  /** Udział w agregatach sesji. */
  session?: SessionMetricField;
  /** Zaokrąglenie: int vs float. */
  asInteger?: boolean;
};

/**
 * Tylko PID-y, które realnie mapujemy.
 * Reszta z CSV (spalanie, fuel used, Engine RPM x1000…) jest celowo pomijana.
 */
export const CAR_SCANNER_PID_MAP: Record<string, PidMapping> = {
  "Vehicle speed": {
    telemetry: "vehicleSpeedKmh",
    session: "vehicleSpeedKmh",
  },
  "Engine RPM": {
    telemetry: "engineRpm",
    session: "engineRpm",
    asInteger: true,
  },
  "Calculated engine load value": {
    telemetry: "engineLoadPct",
  },
  "Throttle position": {
    telemetry: "throttlePosPct",
  },
  "Short term fuel % trim - Bank 1": {
    telemetry: "shortTermFuelTrim",
    session: "shortTermFuelTrim",
  },
  "Long term fuel % trim - Bank 1": {
    telemetry: "longTermFuelTrim",
    session: "longTermFuelTrim",
  },
  "Intake manifold absolute pressure": {
    telemetry: "intakeManifoldPressureKpa",
  },
  "Mass air flow rate": {
    telemetry: "massAirFlowGs",
  },
  "Engine coolant temperature": {
    telemetry: "coolantTempC",
    session: "coolantTempC",
    asInteger: true,
  },
  "Intake air temperature": {
    telemetry: "intakeAirTempC",
    asInteger: true,
  },
  "OBD Module Voltage": {
    telemetry: "controlModuleVoltage",
  },
  /** Dystans trasy w tej sesji (od 0) — KPI + update przebiegu. */
  "Distance travelled": {
    session: "distanceTravelledKm",
  },
  "Average speed": {
    session: "averageSpeedKmh",
  },
};

export function resolvePid(pid: string): PidMapping | undefined {
  return CAR_SCANNER_PID_MAP[pid.trim()];
}
