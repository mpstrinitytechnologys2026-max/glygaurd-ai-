# GlyGuard AI — Commercial CGM Integration Specification

**Status:** Foundation only; no commercial sensor is connected.  
**Implementation branch:** `cgm-integration-foundation`  
**Scope:** ESP32 simulated BLE demonstrator plus a future manufacturer-authorized commercial CGM pathway.

## 1. Non-negotiable data separation

GlyGuard has two distinct input classes:

- **ESP32 demo patch:** sends explicitly labelled simulated values for Bluetooth and app-flow demonstrations.
- **Commercial CGM:** supplies real sensor measurements only through a manufacturer-supported and authorized interface for the exact device model and region.

The ESP32 demo adapter accepts only a documented payload containing `device: "GlyGuard_Patch"`, `mode: "DEMO"`, and `simulated: true`. It assigns source `ESP32_DEMO` and mode `SIMULATED`. Demo values must not enter real glucose history, real alerts, clinical reports, AI health recommendations, or insulin-related workflows.

No generic BLE characteristic, heart-rate service, arbitrary binary packet, or unknown device is a glucose source. Do not infer a glucose value from bytes. A commercial CGM decoder must be based on a published manufacturer specification or an approved SDK/API and must pass device-specific tests.

## 2. Target architecture

```text
ESP32 BLE demo ──> Demo adapter ───────────────┐
                                               │
Dexcom approved API/SDK ──> Dexcom adapter ────┤
                                               ├─> Normalizer ─> Source-aware repository
Abbott approved pathway ──> Abbott adapter ────┤                  │
                                               │                  ├─> Reading history
Approved report import ──> Import adapter ─────┘                  ├─> Trend graph
                                                                  └─> Sync status
```

Adapters normalize into `NormalizedCgmReading`, retaining source, mode, original unit/value, canonical mg/dL value, sensor/source record identifiers, recorded timestamp and received timestamp.

The new contracts under `services/cgm/` are deliberately not wired into the existing UI or legacy glucose storage yet. This avoids changing existing screens or silently mixing the new data with old manual/Bluetooth records.

## 3. Reading contract and validation

- `source`: `ESP32_DEMO`, `DEXCOM`, `ABBOTT`, or `MANUAL_IMPORT`.
- `mode`: `SIMULATED` only for ESP32 demo; `REAL` for approved external providers.
- `value` and `unit`: preserve the provider's original reading.
- `valueMgDl`: normalized value; conversion uses 1 mmol/L = 18.018 mg/dL.
- `recordedAt`: timestamp reported by the source; never replace it with receive time.
- `receivedAt`: timestamp when GlyGuard received the record.
- `sourceReadingId` and `sensorId`: use for deduplication and traceability.
- `qualityStatus`: values outside the broad 20–600 mg/dL plausibility band are retained as QUESTIONABLE, not silently treated as normal.

Deduplication prefers `source + sourceReadingId`; when a provider does not supply an ID, use source, sensor, recorded timestamp and normalized value. Sort history by recorded time. A delayed cloud sync may fill missing historical records but must not make an older record appear to be the latest reading.

## 4. Synchronization model

### Near-real-time path
Use only the provider's documented supported connection method. Actual latency and background behaviour depend on the manufacturer, device, phone OS and approved SDK/API. Do not promise that GlyGuard receives every sensor sample in real time.

For the ESP32 demonstrator, use BLE GATT notifications from the documented demo characteristic and mark every packet as simulated. Android Web Bluetooth support and background behaviour must be tested on the target device; a production native BLE implementation may require a Capacitor plugin/native Android service.

### Delayed cloud path
Use a manufacturer-authorized API or approved export/import. Store OAuth tokens server-side in encrypted storage; never put client secrets or refresh tokens in the Android app, browser storage, or GitHub. Refresh tokens must be revocable and scoped to the minimum access required.

Cloud sync should:
1. Fetch from the last successful cursor/time window with a small overlap.
2. Validate provider identity, user authorization, units and timestamps.
3. Normalize and deduplicate.
4. Persist idempotently.
5. Update sync status and cursor only after a successful write.
6. Retry transient failures with bounded exponential backoff.
7. Preserve source timestamps and audit metadata.

Near-real-time and cloud sync must write to the same source-aware repository. Cloud sync is allowed to fill gaps, not overwrite a newer source reading with an older one.

## 5. Manufacturer access decision gates

### Dexcom
Before implementation, confirm the selected sensor/product is supported in the user's country and that the developer program/API access covers the intended region and account type. Register the application, implement the documented OAuth flow, and use the official sandbox first. Real-user access requires the provider's approval. Do not store manufacturer passwords or reverse engineer private endpoints.

### Abbott
Before implementation, obtain written confirmation from Abbott for the selected India sensor model, supported app/reader combination, developer/partner API or approved export pathway, and permitted third-party use. LibreLinkUp or caregiver sharing must not be assumed to be a public developer API.

### Device selection gate
Do not choose or hard-code a commercial adapter until the exact model, country availability, phone compatibility, official app requirements and authorized data pathway are confirmed.

## 6. Backend API proposal

These are GlyGuard-owned endpoints, not manufacturer endpoints:

- `GET /api/cgm/providers` — provider capability and configuration status.
- `GET /api/cgm/connect/:provider` — start server-managed authorization where supported.
- `GET /api/cgm/callback/:provider` — validate OAuth state and exchange authorization code server-side.
- `GET /api/cgm/readings` — return authorized, source-filtered readings.
- `POST /api/cgm/sync` — request a bounded sync for the authenticated user.
- `GET /api/cgm/status` — return connection and sync status.
- `POST /api/cgm/disconnect` — revoke/discard provider tokens where supported.

**Do not expose these routes to real patient data until authentication, server-side authorization, user isolation, rate limiting, encrypted persistence, consent and audit logging are implemented.** The current app's demo/local profile model is not sufficient for production patient-data access.

## 7. Android and app integration tasks

1. Keep the current UI and legacy reading model unchanged while building the adapter layer.
2. Add a provider selection and connection screen only after the chosen provider and UX are approved.
3. Display a persistent source label: Demo / Dexcom / Abbott / Manual Import.
4. Display reading time and reading age; show stale/disconnected states.
5. Keep simulated readings out of real history, alerts, reports and AI context.
6. Use BLE GATT notifications for the ESP32 demo; evaluate a native Android foreground service for reliable background operation.
7. Use WorkManager for deferred cloud sync where appropriate; do not rely on a WebView timer for background delivery.
8. Encrypt sensitive local caches and server-side provider tokens; support disconnect, consent withdrawal and data deletion.
9. Add tests for duplicate records, delayed/out-of-order sync, timezone boundaries, unit conversion, revoked tokens, offline retry and account isolation.

## 8. Developer task list and acceptance criteria

| Area | Task | Acceptance criteria |
|---|---|---|
| Data contracts | Use `services/cgm/types.ts` | Every reading has source, mode, unit and both timestamps |
| Normalization | Use `normalize.ts` | mmol/L conversion is applied once; original value/unit retained |
| Safety boundary | Use `demoAdapter.ts` | Unlabelled or arbitrary BLE payloads are rejected; demo mode is always SIMULATED |
| Provider status | Use `providerRegistry.ts` | Dexcom/Abbott remain NOT_CONFIGURED until approved credentials and model support exist |
| BLE demo | Implement the documented ESP32 characteristic | Only demo envelope accepted; disconnect and reconnect states visible |
| Dexcom | Implement after provider approval | OAuth, sandbox, token refresh/revocation and user authorization verified |
| Abbott | Implement after written provider confirmation | Selected India model and approved data path verified |
| Repository | Implement idempotent persistence | Duplicate source records do not duplicate; old cloud data does not replace latest |
| Sync | Add cursor, retry and status tracking | Offline recovery and partial failure do not lose cursor or records |
| Android | Validate foreground/background behaviour | Permission, battery and process-death behaviour tested on target phone |
| Security | Complete auth and privacy work first | No tokens in client or repository; user isolation and audit trail tested |
| Clinical safety | Keep demo-only scope | No dosing, diagnosis or medical alerts from simulated readings |

## 9. Release blockers

This foundation is not a medical-device integration and is not clinically validated. Do not use it for treatment decisions. Before any real-patient rollout, complete identity/authentication and authorization, secure persistence, provider approval, privacy/consent review, threat modelling, clinical safety review, device compatibility testing and applicable regulatory assessment.

## 10. Current implementation status

- [x] Add provider-independent CGM data contracts.
- [x] Add unit normalization, source validation and idempotent merge helpers.
- [x] Add strict parser for the documented simulated ESP32 payload.
- [x] Mark commercial providers as not configured.
- [ ] Connect the demo adapter to a specific BLE GATT characteristic.
- [ ] Add authenticated backend persistence and sync endpoints.
- [ ] Select a commercial CGM model and confirm manufacturer-authorized access.
- [ ] Implement provider OAuth/SDK adapter after approval.
- [ ] Add Android background sync and integration tests.
- [ ] Add approved UI source badges and separate real/demo history views.
