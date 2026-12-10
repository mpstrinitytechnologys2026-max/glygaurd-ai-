import { normalizeCgmReading } from "./normalize";
import type { NormalizedCgmReading } from "./types";

export interface GlyGuardDemoPayload {
  device: "GlyGuard_Patch";
  mode: "DEMO";
  glucose: number;
  unit: "mg/dL" | "mmol/L";
  simulated: true;
  recordedAt?: string;
  sensorId?: string;
}

/**
 * Accepts only the documented GlyGuard demo envelope. This adapter is not a
 * commercial CGM decoder and must not be used for manufacturer sensor data.
 */
export function parseGlyGuardDemoPayload(
  payload: unknown,
  receivedAt = new Date().toISOString(),
): NormalizedCgmReading {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid ESP32 demo payload");
  }

  const value = payload as Partial<GlyGuardDemoPayload>;
  if (
    value.device !== "GlyGuard_Patch" ||
    value.mode !== "DEMO" ||
    value.simulated !== true ||
    typeof value.glucose !== "number" ||
    (value.unit !== "mg/dL" && value.unit !== "mmol/L")
  ) {
    throw new Error("Payload is not a recognised simulated GlyGuard patch reading");
  }

  return normalizeCgmReading({
    source: "ESP32_DEMO",
    mode: "SIMULATED",
    value: value.glucose,
    unit: value.unit,
    recordedAt: value.recordedAt ?? receivedAt,
    receivedAt,
    sensorId: value.sensorId,
  });
}
