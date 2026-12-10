import type { CgmProvider, CgmProviderStatus } from "./types";

/**
 * Manufacturer adapters remain unavailable until the device model, region,
 * developer access and approved data pathway have been confirmed.
 */
const PROVIDER_STATUS: Record<CgmProvider, CgmProviderStatus> = {
  ESP32_DEMO: {
    provider: "ESP32_DEMO",
    status: "DISCONNECTED",
    message: "Demo-only BLE adapter. Readings are simulated and are not medical measurements.",
  },
  DEXCOM: {
    provider: "DEXCOM",
    status: "NOT_CONFIGURED",
    message: "Requires an approved Dexcom developer application, regional eligibility and user authorization.",
  },
  ABBOTT: {
    provider: "ABBOTT",
    status: "NOT_CONFIGURED",
    message: "Requires written confirmation of an approved Abbott data-access pathway for the selected India sensor model.",
  },
  MANUAL_IMPORT: {
    provider: "MANUAL_IMPORT",
    status: "NOT_CONFIGURED",
    message: "Enable only for a manufacturer-approved export format with source and timestamp validation.",
  },
};

export function getCgmProviderStatuses(): CgmProviderStatus[] {
  return Object.values(PROVIDER_STATUS).map((status) => ({ ...status }));
}

export function getCgmProviderStatus(
  provider: CgmProvider,
): CgmProviderStatus {
  return { ...PROVIDER_STATUS[provider] };
}
