/**
 * Provider-independent CGM contracts.
 *
 * These contracts are intentionally separate from the legacy GlucoseReading
 * shape in types.ts so the existing UI and storage behaviour remain unchanged
 * until a provider is selected and an integration is explicitly wired in.
 */

export type CgmProvider = "ESP32_DEMO" | "DEXCOM" | "ABBOTT" | "MANUAL_IMPORT";
export type CgmReadingMode = "REAL" | "SIMULATED";
export type CgmUnit = "mg/dL" | "mmol/L";
export type CgmQualityStatus = "VALID" | "QUESTIONABLE";

export interface CgmReadingInput {
  source: CgmProvider;
  mode: CgmReadingMode;
  value: number;
  unit: CgmUnit;
  recordedAt: string;
  receivedAt?: string;
  sourceReadingId?: string;
  sensorId?: string;
  trend?: string;
}

export interface NormalizedCgmReading extends CgmReadingInput {
  id: string;
  valueMgDl: number;
  receivedAt: string;
  qualityStatus: CgmQualityStatus;
}

export type CgmConnectionStatus =
  | "NOT_CONFIGURED"
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "ERROR";

export interface CgmProviderStatus {
  provider: CgmProvider;
  status: CgmConnectionStatus;
  message: string;
  lastSuccessfulSyncAt?: string;
  lastError?: string;
}

export interface CgmSyncStatus {
  nearRealTime: "AVAILABLE" | "UNAVAILABLE" | "NOT_CONFIGURED";
  cloudSync: "AVAILABLE" | "PENDING" | "NOT_CONFIGURED";
  lastAttemptAt?: string;
  lastSuccessAt?: string;
  lastError?: string;
}

export interface CgmAdapter {
  readonly provider: CgmProvider;
  getStatus(): CgmProviderStatus;
  disconnect(): Promise<void>;
}
