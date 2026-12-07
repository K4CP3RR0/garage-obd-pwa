/**
 * Mapa nazw PID z Car Scanner (kolumna PID) → pola w naszym DOM.
 * CSV long-format: SECONDS;PID;VALUE;UNITS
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

export type SessionMetricField =
  | "distanceTravelledKm"
  | "averageSpeedKmh"
  | "vehicleSpeedKmh"
  | "engineRpm"
  | "coolantTempC"
  | "shortTermFuelTrim"
  | "longTermFuelTrim";

export type PidMapping = {
  telemetry?: TelemetryField;
  session?: SessionMetricField;
  asInteger?: boolean;
};

/** Canonical EN + częste aliasy (PL / warianty Car Scanner). */
export const CAR_SCANNER_PID_MAP: Record<string, PidMapping> = {
  // --- speed ---
  "Vehicle speed": {
    telemetry: "vehicleSpeedKmh",
    session: "vehicleSpeedKmh",
  },
  "Speed (OBD)": {
    telemetry: "vehicleSpeedKmh",
    session: "vehicleSpeedKmh",
  },
  /** Realne PL z Car Scanner (PL UI) */
  "Prędkość samochodu": {
    telemetry: "vehicleSpeedKmh",
    session: "vehicleSpeedKmh",
  },
  "Prędkość pojazdu": {
    telemetry: "vehicleSpeedKmh",
    session: "vehicleSpeedKmh",
  },

  // --- rpm ---
  "Engine RPM": {
    telemetry: "engineRpm",
    session: "engineRpm",
    asInteger: true,
  },
  "Obroty silnika": {
    telemetry: "engineRpm",
    session: "engineRpm",
    asInteger: true,
  },

  // --- load / throttle ---
  "Calculated engine load value": {
    telemetry: "engineLoadPct",
  },
  "Engine Load": {
    telemetry: "engineLoadPct",
  },
  "Obliczona wartość obciążenia silnika": {
    telemetry: "engineLoadPct",
  },
  "Obciążenie silnika": {
    telemetry: "engineLoadPct",
  },
  "Throttle position": {
    telemetry: "throttlePosPct",
  },
  "Pozycja przepustnicy": {
    telemetry: "throttlePosPct",
  },

  // --- fuel trims ---
  "Short term fuel % trim - Bank 1": {
    telemetry: "shortTermFuelTrim",
    session: "shortTermFuelTrim",
  },
  "Long term fuel % trim - Bank 1": {
    telemetry: "longTermFuelTrim",
    session: "longTermFuelTrim",
  },

  // --- pressures / maf ---
  "Intake manifold absolute pressure": {
    telemetry: "intakeManifoldPressureKpa",
  },
  "Ciśnienie w kolektorze dolotowym": {
    telemetry: "intakeManifoldPressureKpa",
  },
  "Ciśnienie bezwzględne w kolektorze dolotowym A": {
    telemetry: "intakeManifoldPressureKpa",
  },
  "Mass air flow rate": {
    telemetry: "massAirFlowGs",
  },
  "Masa powietrza wpływającego do silnika samochodu (MAF)": {
    telemetry: "massAirFlowGs",
  },
  "Czujnik masowego przepływomierza powietrza A": {
    telemetry: "massAirFlowGs",
  },

  // --- temps ---
  "Engine coolant temperature": {
    telemetry: "coolantTempC",
    session: "coolantTempC",
    asInteger: true,
  },
  /** Car Scanner PL: „chłodniczego”, nie „chłodzącego” */
  "Temperatura płynu chłodniczego": {
    telemetry: "coolantTempC",
    session: "coolantTempC",
    asInteger: true,
  },
  "Temperatura płynu chłodniczego (A)": {
    telemetry: "coolantTempC",
    session: "coolantTempC",
    asInteger: true,
  },
  "Temperatura płynu chłodzącego": {
    telemetry: "coolantTempC",
    session: "coolantTempC",
    asInteger: true,
  },
  "Intake air temperature": {
    telemetry: "intakeAirTempC",
    asInteger: true,
  },
  "Temperatura powietrza zasysanego": {
    telemetry: "intakeAirTempC",
    asInteger: true,
  },
  "Temperatura powietrza dolotowego": {
    telemetry: "intakeAirTempC",
    asInteger: true,
  },

  // --- voltage ---
  "OBD Module Voltage": {
    telemetry: "controlModuleVoltage",
  },
  "Napięcie modułu OBD": {
    telemetry: "controlModuleVoltage",
  },
  "Napięcie modułu sterującego": {
    telemetry: "controlModuleVoltage",
  },

  // --- distance / avg (session only) ---
  "Distance travelled": {
    session: "distanceTravelledKm",
  },
  "Pokonany dystans": {
    session: "distanceTravelledKm",
  },
  "Przebyta odległość": {
    session: "distanceTravelledKm",
  },
  "Average speed": {
    session: "averageSpeedKmh",
  },
  "Średnia prędkość": {
    session: "averageSpeedKmh",
  },
  "Prędkość średnia": {
    session: "averageSpeedKmh",
  },
};

/** Normalizacja pod lookup: trim, zbędne cudzysłowy, lowercase, spacje. */
export function normalizePidKey(pid: string): string {
  return pid
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

const NORMALIZED_PID_MAP: Map<string, PidMapping> = (() => {
  const m = new Map<string, PidMapping>();
  for (const [name, mapping] of Object.entries(CAR_SCANNER_PID_MAP)) {
    m.set(normalizePidKey(name), mapping);
  }
  return m;
})();

export function resolvePid(pid: string): PidMapping | undefined {
  return NORMALIZED_PID_MAP.get(normalizePidKey(pid));
}
