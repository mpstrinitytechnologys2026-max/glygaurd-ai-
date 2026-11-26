# GlyGuard AI — Technical Audit

**Audit date:** 2026-11-26  
**Scope:** Static source review of the `fix/disable-demo-auth-in-production` branch and comparison with `main`.  
**Status:** Stage 1 audit report only. No application UI, medical logic, or production files were changed as part of this audit.

## Executive summary

The repository contains a substantial React + TypeScript + Vite application, an Express/Gemini backend, PWA configuration, and Capacitor configuration. The main feature areas are present in source code: glucose and activity logging, medication and meal tracking, doctor/caregiver views, wound tracking, hospital discovery, accessibility/voice features, Bluetooth connectivity, and emergency actions.

**The app is not ready for a public production or Google Play medical-use release.** The most important blockers are missing real authentication and server-side authorization, health records stored in browser localStorage, publicly reachable AI endpoints and Live WebSocket, and Bluetooth parsing that can treat heart-rate data as glucose. Several emergency, video, and AI-labelled features are currently local/demo behaviours rather than verified end-to-end services.

## Findings by priority

### P0 — Must fix before any real-patient or public production use

1. **No real identity provider or server-side session validation.**
   - `App.tsx` creates demo users locally and persists them as `glyguard_user`.
   - The current branch blocks mock sign-in when demo auth is disabled, but no real OTP provider/session exchange is implemented.
   - Role selection in the client is not authorization. A user can alter browser storage or client state.
   - **Required:** integrate a real phone identity provider, validate ID tokens on the backend, and derive user identity/role from verified server-side claims.

2. **No server-side authorization or patient-data boundary.**
   - The backend API routes in `server.ts` do not require a verified user session.
   - Doctor/caregiver access is represented in the frontend and local browser state; there is no demonstrated tenant/patient ownership check.
   - **Required:** implement authenticated API middleware, role-based authorization, patient-to-doctor/caregiver consent/assignment checks, and audit logging before introducing real patient records.

3. **Health records are stored in browser localStorage.**
   - `App.tsx`, `DoctorPortal.tsx`, `DoctorHub.tsx`, and other components persist health records, chat and profile details in localStorage.
   - LocalStorage is not an appropriate protected health-record database and is accessible to scripts running in the same origin.
   - **Required:** move real patient data to a secured backend/database with access controls, encryption, retention/deletion controls, and a reviewed privacy design. Keep localStorage only for non-sensitive preferences or clearly isolated demo fixtures.

4. **Bluetooth can mislabel heart rate as glucose.**
   - `services/bluetoothService.ts` attempts to connect to the standard Heart Rate service and, in its binary fallback, can dispatch a heart-rate value (or a substituted value) through the glucose callback.
   - `components/BluetoothManager.tsx` also contains random-number simulation.
   - **Required:** remove all heart-rate-to-glucose conversion. Accept glucose only from a documented, validated glucose measurement characteristic/protocol. Mark simulator values visibly as simulated and never mix them with real readings.

5. **Emergency action is not a confirmed alert-delivery service.**
   - `components/EmergencyPanel.tsx` contains a simulated delay/alert message and opens the device SMS/call handler; it does not confirm that an SMS was sent or received.
   - **Required:** change copy/status to accurately distinguish opening the SMS/call app from server-confirmed delivery. For a real alert service, implement a backend provider, delivery status, retries, consent and fallback behaviour, then test on devices.

### P1 — High priority before a production pilot

6. **Public AI API and arbitrary streaming input.**
   - `server.ts` exposes `/api/insights`, `/api/meal-plan`, `/api/parse-voice`, and `/api/generate-stream` without authentication.
   - The streaming endpoint accepts client-supplied prompt/content, model and system instruction, which can be abused for unexpected model access and cost.
   - The current in-memory IP limiter is process-local and does not protect WebSocket traffic or multi-instance deployments.
   - **Required:** require verified sessions, validate and bound request schemas/lengths, allowlist model names and server-owned system instructions, apply per-user quotas and shared-store/gateway rate limits, and monitor usage.

7. **Live WebSocket has no authentication or abuse controls.**
   - The `/live` and `/api/live` upgrade handler accepts connections without verifying identity, origin policy, quotas, message size or connection limits.
   - **Required:** authenticate the upgrade with short-lived credentials, validate origin where applicable, apply per-user/IP connection and message limits, enforce timeouts, and close sessions reliably.

8. **AI output is not clinically validated.**
   - AI-generated insights and meal plans are returned to the app; fallback text is also presented.
   - No clinical validation, evidence traceability, clinician review workflow, or safety evaluation was identified in this source review.
   - **Required:** label outputs as informational, avoid diagnosis/treatment/dosing recommendations, validate input/output schemas, add clinical safety review and test cases, and provide clear escalation to qualified clinicians.

9. **Wound AI status appears ahead of implementation.**
   - `components/WoundMonitor.tsx` displays “Stage 2 AI Ready” labels and stores analysis-like fields in observations, but this review did not identify a live wound-image AI inference call in that component.
   - **Required:** either connect and validate a real service or clearly label this as manual/demo tracking; do not imply image-based clinical assessment is active.

10. **Video call is a local camera preview, not a complete remote consultation.**
    - `components/DoctorHub.tsx` requests camera/microphone access and displays a local media stream. No peer-to-peer signalling or remote media transport was identified in this flow.
    - **Required:** label as camera preview/demo until a secure real-time communication service and remote participant flow exist.

11. **Origin policy is broad and is not authentication.**
    - CORS permits a broad `*.run.app` origin pattern. CORS does not prevent non-browser clients from calling public endpoints.
    - **Required:** use an explicit production origin allowlist and enforce authentication/authorization independently.

### P2 — Build, release and maintainability

12. **No automated test suite or CI workflow was present in the inspected repository tree.**
    - No `.github/workflows` files or test scripts were found.
    - **Required:** add type-check/build/lint automation and unit/integration tests for authentication, API validation, Bluetooth decoding and safety-critical flows.

13. **Android project is not checked into this repository snapshot.**
    - Capacitor configuration and Android build scripts exist, but no `android/` project directory was found in the inspected tree.
    - **Required:** generate/sync the native project in a controlled local build environment, verify manifest permissions and signing configuration, and test on physical Android devices.

14. **Google Play release prerequisites remain incomplete.**
    - `ANDROID_PLAYSTORE_GUIDE.md` is a guide, not evidence of a signed/release-tested AAB.
    - `public/.well-known/assetlinks.json` still contains a placeholder signing fingerprint.
    - A public privacy-policy URL and completed Play Console declarations were not verified in this repository.
    - **Required:** complete policy hosting, accurate Data Safety/Health Apps declarations, signing, asset links (if used), screenshots, store listing and closed testing.

15. **Build/lint could not be executed through the connected GitHub read/write interface.**
    - This was a static source audit; no local checkout or CI run was available in this audit step.
    - **Required:** run `npm ci`, `npm run build`, and `npm run lint` in the project environment and resolve reported issues before merging.

## Current mode assessment

- **Demo:** sample users, fixed demo OTP, seeded sample readings and simulator behaviours exist. Demo data must be clearly marked and must never be mixed with real patient records.
- **Production:** the current branch intentionally prevents mock sign-in when the production auth mode is selected, but production login is not yet implemented. Production mode is therefore a safe sign-in-disabled placeholder, not a release-ready production authentication system.
- **Lab:** experimental functions should be separated behind explicit feature flags/build configuration in a later architecture stage. Do not rely on hidden UI alone to protect backend services.

## Recommended next stages

1. **Stage 2 — Architecture and environment separation:** define Demo, Production and Lab configuration; isolate sample fixtures and simulated telemetry; preserve the current UI.
2. **Stage 3 — Authentication:** select and configure a real phone-auth provider; verify tokens on the backend; implement secure sessions and account recovery.
3. **Stage 4 — Roles and data access:** enforce Patient, Doctor and Caregiver permissions on the server, including explicit patient assignment/consent.
4. **Stage 5 — Feature verification:** test each existing module; correct misleading simulation labels and remove unsafe sensor data mappings.
5. **Stage 6 — AI integration:** secure Gemini routes, validate inputs/outputs, control model selection and document clinical limitations.
6. **Stage 7 — Secure data layer:** design database, encryption, backup, retention, export and deletion.
7. **Stage 8 — Device integration:** validate supported BLE devices and protocols against real hardware; do not infer glucose from unrelated sensors.
8. **Stage 9 — Security and privacy testing:** threat model, dependency review, penetration testing and privacy/legal review.
9. **Stage 10 — Android build and QA:** native permissions, physical-device testing, crash/upgrade/offline tests and signed AAB.
10. **Stage 11 — Play Store readiness:** policy pages, declarations, store assets and closed-track testing.

## Scope protection

This report is documentation only. Existing visual designs, components and medical logic have not been modified by the audit. The existing draft pull request remains unmerged; do not merge it until its code changes and the P0/P1 issues are reviewed and addressed.
