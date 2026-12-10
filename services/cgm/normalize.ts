import type {
  CgmReadingInput,
  NormalizedCgmReading,
} from "./types";

const MG_DL_PER_MMOL_L = 18.018;

function parseTimestamp(value: string, fieldName: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error(`Invalid ${fieldName} timestamp`);
  }
  return date.toISOString();
}

/**
 * Converts an incoming provider reading to a canonical mg/dL value while
 * retaining the original value and unit for traceability.
 */
export function normalizeCgmReading(
  input: CgmReadingInput,
): NormalizedCgmReading {
  if (!Number.isFinite(input.value) || input.value <= 0) {
    throw new Error("Glucose value must be a positive finite number");
  }

  // Demo data must never be represented as a real manufacturer reading.
  if (input.source === "ESP32_DEMO" && input.mode !== "SIMULATED") {
    throw new Error("ESP32 demo readings must be labelled SIMULATED");
  }
  if (input.source !== "ESP32_DEMO" && input.mode !== "REAL") {
    throw new Error("Only the ESP32 demo provider may create SIMULATED readings");
  }

  const recordedAt = parseTimestamp(input.recordedAt, "recordedAt");
  const receivedAt = parseTimestamp(
    input.receivedAt ?? new Date().toISOString(),
    "receivedAt",
  );
  const valueMgDl =
    input.unit === "mmol/L" ? input.value * MG_DL_PER_MMOL_L : input.value;

  return {
    ...input,
    id: createReadingKey(input, recordedAt, valueMgDl),
    recordedAt,
    receivedAt,
    valueMgDl: Math.round(valueMgDl * 10) / 10,
    qualityStatus:
      valueMgDl >= 20 && valueMgDl <= 600 ? "VALID" : "QUESTIONABLE",
  };
}

function createReadingKey(
  input: CgmReadingInput,
  recordedAt: string,
  valueMgDl: number,
): string {
  if (input.sourceReadingId) {
    return `${input.source}:${input.sourceReadingId}`;
  }
  return [
    input.source,
    input.sensorId ?? "unknown-sensor",
    recordedAt,
    valueMgDl.toFixed(1),
  ].join(":");
}

/**
 * Merges provider batches without duplicating source records. The original
 * reading timestamp is authoritative; a late cloud response cannot replace
 * a newer reading as the latest value.
 */
export function mergeCgmReadings(
  existing: NormalizedCgmReading[],
  incoming: NormalizedCgmReading[],
): NormalizedCgmReading[] {
  const byId = new Map<string, NormalizedCgmReading>();
  for (const reading of [...existing, ...incoming]) {
    const current = byId.get(reading.id);
    if (
      !current ||
      new Date(reading.receivedAt).getTime() >
        new Date(current.receivedAt).getTime()
    ) {
      byId.set(reading.id, reading);
    }
  }

  return [...byId.values()].sort(
    (a, b) =>
      new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
  );
}

export function getLatestCgmReading(
  readings: NormalizedCgmReading[],
): NormalizedCgmReading | null {
  if (readings.length === 0) return null;
  return readings.reduce((latest, current) =>
    new Date(current.recordedAt).getTime() >
    new Date(latest.recordedAt).getTime()
      ? current
      : latest,
  );
}
