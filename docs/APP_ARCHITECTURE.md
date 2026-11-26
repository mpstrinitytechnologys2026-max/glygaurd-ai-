# GlyGuard AI — Application Mode Architecture

**Status:** Stage 2 baseline implemented in feature branch; validation still pending  
**Date:** 2026-11-26

## Product decision

GlyGuard AI should retain the same core product experience across Demo and Production. Do not remove or arbitrarily restrict normal app modules in Production. Usage limits, subscriptions, plan tiers and feature restrictions are future product decisions and are explicitly out of scope for the current build stages.

## Modes

### 1. Demo

Purpose: demonstrations, classroom presentations, usability testing and internal review.

- All current app modules are available for demonstration.
- Uses clearly labelled sample users, sample readings, sample records and simulated device data.
- Fixed demo passcode and sample role accounts may be used only in this mode.
- No real patient data may be entered or stored.
- Simulator readings must be visibly marked as simulated and must never be represented as live CGM data.
- Camera preview/video-call UI may be demonstrated, but it must not be described as identity proof or a connected remote doctor consultation unless that service is actually implemented.

### 2. Production

Purpose: real user accounts and real data after the security and clinical readiness gates are passed.

- The same approved core modules remain available; no subscription or usage restrictions are introduced at this stage.
- Requires real phone authentication and backend verification of identity.
- Real patient records must be stored and accessed through a secured backend, not browser localStorage.
- Demo accounts, fixed OTP, random sensor values and sample clinical records must not be loaded into production.
- Patient, Doctor and Caregiver permissions are enforced by the backend, including patient assignment and consent.
- Features that are not yet connected to a real service must be labelled accurately or kept unavailable until implemented.

### 3. Lab / Experimental

Purpose: internal engineering and research validation.

- Experimental modules and unfinished integrations are separated from the normal user experience.
- Access is controlled by an explicit build/deployment flag and, where appropriate, an internal tester allowlist.
- Lab mode must use synthetic data unless an approved research protocol and data controls are in place.
- A feature does not become production-ready merely because it works in Lab mode.

## Configuration principles

1. Keep environment configuration centralized; avoid scattered mode checks throughout UI components.
2. Separate **app experience mode** (Demo / Production / Lab) from **authentication provider configuration**.
3. Fail safely: an unknown mode defaults to Production-safe behaviour; production must never silently fall back to mock authentication.
4. Do not use a client-side flag as a security boundary. Backend authentication, authorization and data separation are mandatory.
5. Do not add subscription gates, 2–3-use trial limits, or feature quotas during these stages.
6. Keep visual design and current approved layouts unchanged unless a specific defect requires a minimal fix.

## Proposed environment variables

| Variable | Values | Purpose |
|---|---|---|
| `VITE_APP_MODE` | `demo`, `production`, `lab` | Selects the client experience/build mode. |
| `VITE_AUTH_MODE` | `demo`, `provider` | Selects demo-only mock auth or the configured real identity provider. |
| `VITE_API_BASE_URL` | HTTPS URL | Backend API endpoint for deployed builds. |
| `ALLOWED_ORIGINS` | Explicit comma-separated origins | Backend CORS allowlist; not a replacement for authentication. |
| `GEMINI_API_KEY` | Server secret | Backend-only Gemini credential; never expose through a Vite `VITE_*` variable. |

The app now centralizes `VITE_APP_MODE` and authentication-mode decisions in `src/config/appMode.ts`. When no app mode is supplied, local Vite development defaults to Demo and deployed builds default to Production. Production forcibly selects provider authentication and cannot fall back to the fixed demo passcode. The real provider is not integrated yet, so Production sign-in remains intentionally unavailable.

## Feature classification baseline

| Feature | Demo | Production | Lab |
|---|---|---|---|
| Dashboard, logs, meals, medication UI | Sample data | Real account data after backend integration | Synthetic/test data |
| Patient / Doctor / Caregiver | Sample role accounts | Verified backend roles and assigned access | Internal test roles |
| AI insights and meal plans | Demo-safe sample/AI output | Secured AI service with safety controls | Model and prompt experiments |
| Bluetooth | Simulator and experimental device protocols | Disabled until the glucose device protocol is validated | Protocol and hardware experiments |
| Wound tracking | Synthetic example photos/records | User-entered tracking with clinician disclaimer; no unvalidated diagnosis | Image/model experiments |
| Emergency | Clearly labelled device handoff simulation | Verified alert integration and delivery status | Provider integration tests |
| Video | Camera preview/demo only | Secure remote consultation service if implemented | WebRTC/provider experiments |
| Video/face identity verification | Simulated UI only, labelled as demo | Only through a verified compliant identity provider if required | Provider evaluation |

## Stage 2 implementation notes

- Added `src/config/appMode.ts` to centralize app mode and demo-auth decisions.
- Updated `.env.example` to select Production/provider mode by default.
- Updated the app to pass an explicit simulation permission into BluetoothManager.
- The Bluetooth simulator is now hidden and blocked in Production; the Bluetooth connect action is also blocked there until a real glucose-device protocol is validated.
- Removed the heart-rate service discovery and the fallback that converted heart-rate values into glucose readings. Unknown binary BLE payloads are ignored.
- Existing layouts and visual styling were preserved; no subscription or usage limits were added.
- These are client-side safety gates, not backend security controls.

## Stage 2 validation status

- Source changes are committed to the feature branch.
- GitHub connector review confirms the new configuration import and mode gates are present.
- A local `npm run build` and `npm run lint` have **not** been executed in this environment. Do not treat this stage as build-verified.
- Production still lacks real authentication, backend authorization, secure patient-data storage and a validated glucose-device integration.

