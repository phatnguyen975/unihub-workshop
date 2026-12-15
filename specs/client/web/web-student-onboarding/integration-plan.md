# Integration Plan: web-student-onboarding

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 3<br>
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-01 (Web / `MOCK`); see [verification](verification.md#acceptance-record)<br>
> **Contract Source:** [`user-registration-and-identity-verification`](../../../../contracts/http/features/user-registration-and-identity-verification.md) (`APPROVED`, `Last revised: 2026-12-09`)<br>
> **Approval:** Human approved revision 1 on 2026-12-09 for the onboarding adapter implementation. Revision 2 expanded the same branch to the complete IAM scope; following human direction on 2026-12-16, revision 3 records the `web-student-onboarding` scope and links the separate capability plans. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan integrates the onboarding HTTP surface for `web-student-onboarding`:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/activate`
- `POST /api/v1/auth/otp/resend` with explicit `purpose: "ACTIVATION"`

Out of scope:

- `web-access`, `web-account-recovery` and `web-account-settings`; each has its own integration plan. Accessibility of the onboarding journey through real sign-in is verified there, not claimed here.
- Directory eligibility enforcement, workshop booking, email delivery, backend/worker/infrastructure implementation beyond the onboarding contract prerequisite, and any UI redesign.
- Automated browser journeys, real 200% zoom, screen-reader certification and target-environment verification; pending checks remain `NOT RUN`.

Related IAM plans: [web-access](../web-access/integration-plan.md), [web-account-recovery](../web-account-recovery/integration-plan.md), [web-account-settings](../web-account-settings/integration-plan.md).

### Readiness

| Prerequisite                       | State     | Evidence / blocker                                                                                                                               |
| ---------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mock acceptance                    | `PASS`    | `web-student-onboarding` MOCK acceptance revision 1 on 2026-12-01; retained unchanged by integration.                                           |
| Separate integration invocation    | `PASS`    | User requested API integration for `web-student-onboarding` before `web-access`.                                                                 |
| Contract amendment                 | `PASS`    | Shared resend contract amended with explicit purpose, active-account `409` and legacy omitted-purpose behavior; approved 2026-12-09 (`e775c2f`). |
| Backend support for amended resend | `PASS`    | Implemented in Phase B (`0167d62`); targeted IAM unit and architecture tests passed.                                                            |
| Integration plan approval          | `PASS`    | Revision 1 approved 2026-12-09 for onboarding implementation; revision 3 records the capability split directed on 2026-12-16.                    |
| Target environment                 | `PASS`    | Manual registration, activation, resend, duplicate and active-account flows against `http://localhost` passed on 2026-12-16; integrated browser and accessibility checks remain pending. |

`INTEGRATION` acceptance revision 1 is recorded on 2026-12-16 for the manually verified onboarding scope. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending; this plan does not claim platform-wide integration acceptance.

## Cross-Scope Prerequisites

### Phase A - Contract amendment

- [x] A1. Update `contracts/http/features/user-registration-and-identity-verification.md` for optional resend `purpose`: `ACTIVATION | PASSWORD_RESET`; omitted keeps legacy behavior.
- [x] A2. Synchronize the shared-endpoint description in `contracts/http/features/password-reset.md`.
- [x] A3. Human approved the contract revision on 2026-12-09; both contract headers record that date. Evidence: `e775c2f`.

### Phase B - Backend prerequisite

- [x] B1. Update the server registration/verification specification and task plan for explicit purpose and active-account conflict.
- [x] B2. Implement the resend purpose behavior in the IAM backend and matching tests (`0167d62`).
- [x] B3. Run targeted IAM backend tests and architecture checks; passed. The complete backend suite remains outside the checks run for this cleanup.

## Phase C - Web onboarding integration

- [x] C1. Human approved this `integration-plan.md` revision against the approved contract revision on 2026-12-09.
- [x] C2. Implement `SOI-T01` through `SOI-T04`: shared runtime/transport foundation, onboarding DTO/mapper/adapter and runtime composition.
- [ ] C3. Run target-environment onboarding journeys (`SOI-T05`). Manual target-environment journeys passed on 2026-12-16; the automated integrated-browser part remains `NOT RUN` per the agreed unit-only policy.
- [ ] C4. Complete verification, technical review and acceptance preparation (`SOI-T06`). Automated checks, adapter tests, the scoped UI correction and code hygiene pass are recorded in [verification](verification.md); manual target-environment verification passed on 2026-12-16, while integrated browser, visual/zoom and screen-reader checks remain pending.
- [x] C5. Human decides `INTEGRATION` acceptance. Revision 1 recorded on 2026-12-16 in [verification](verification.md#human-integration-verification-and-acceptance-2026-12-16), scoped to the manually verified registration, activation and resend behavior.

Phase C code evidence: onboarding adapter and shared runtime composition implemented on `feat/web-student-onboarding-integration`; sibling capability adapters and their checks are owned by their separate plans and verification records.

## Client Model and Wire Mapping

The UI keeps using `StudentRegistrationService` and `StudentActivationService` as the owned contracts. Wire types and status mapping stay private to `features/identity/data/http/`.

### Register - `POST /api/v1/auth/register`

Request body: `{ email, password, fullName }` (email/full name trimmed by the client before send; password sent as entered).

| Wire outcome                               | Client result / `Fault` | UI behavior                                                                                                                     |
| ------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `201` with optional `data.userId`          | success                 | Move to verification for the submitted email; clear the password.                                                               |
| `409` conflict                             | `duplicate`             | Keep recovery actions.                                                                                                           |
| `422` validation                           | `invalidDetails`        | Keep editable values; show the dedicated validation message.                                                                     |
| `429`                                      | `rate`                  | Show rate-limit guidance and any retry hint.                                                                                     |
| `400`/`415`/`5xx`                          | `unavailable`           | Recoverable service message; explicit retry only.                                                                                |
| Network failure / timeout before response  | `unavailable`           | No success claim; allow explicit retry.                                                                                          |
| `201` received but body unreadable/aborted | `unknownRegistration`   | Offer verification with the submitted email or explicit retry. Never replay automatically.                                       |

### Activate - `POST /api/v1/auth/activate`

Request body: `{ email, otp }` (email and OTP trimmed only where the contract allows it).

| Wire outcome                               | Client result / `Fault` | UI behavior                                                                     |
| ------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------- |
| `200`                                      | success                 | Show activation success and the explicit sign-in action. No session is created. |
| `404`                                      | `missingAccount`        | Offer checking the email or returning to registration.                          |
| `409`                                      | `active`                | Route to sign-in guidance; do not issue a new code.                             |
| `422` (uniform OTP error)                  | `invalidCode`           | Keep recovery controls; do not leak token state beyond the uniform message.     |
| `429`                                      | `rate`                  | Recoverable retry guidance.                                                     |
| `5xx` / timeout / network                  | `unavailable`           | Recoverable; explicit retry only.                                               |
| `200` received but body unreadable/aborted | `unknownActivation`     | Offer sign-in or a new verification attempt.                                    |

### Resend - `POST /api/v1/auth/otp/resend`

Request body: `{ email, purpose: "ACTIVATION" }`. The client always sends the explicit purpose and never relies on legacy state-derived behavior.

| Wire outcome                               | Client result / `Fault` | UI behavior                                                                       |
| ------------------------------------------ | ----------------------- | --------------------------------------------------------------------------------- |
| `200`                                      | success                 | Clear the code field; announce a new activation code and ask for the latest code. |
| `404`                                      | `missingAccount`        | Keep recovery controls.                                                           |
| `409` (active account)                     | `active`                | Route to sign-in; no password-reset code is claimed.                              |
| `422`                                      | `invalidDetails`        | Keep recovery controls.                                                           |
| `429`                                      | `rate`                  | Show retry restriction.                                                           |
| `5xx` / timeout / network                  | `unavailable`           | Recoverable.                                                                      |
| `200` received but body unreadable/aborted | `unknownResend`         | Advise checking email for the latest code and allow a deliberate retry.           |

Directory-match data is not present in the register response and must not be inferred.

## Adapter Boundaries and Target Environment

### Ownership

- `features/identity/model/` owns unchanged onboarding validation and attempt state.
- `features/identity/services/` owns the onboarding operation contracts; no wire type crosses this boundary.
- `features/identity/data/http/` owns `onboardingService.ts`, `onboarding.mapper.ts`, `onboarding.dto.ts`, private wire parsing and shared transport.
- `app/config/` owns validated public runtime configuration.
- `shared/transport/` owns generic HTTP envelope/problem handling and must not import features or app.
- `app/services/AccessServices.tsx` owns adapter selection and composition.

### Adapter files

| File                                                            | Responsibility                                                                                                                                       |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/config/runtime.ts`                            | Read and validate the single public `VITE_API_BASE_URL`; fail fast when missing or invalid.                                                          |
| `apps/web/src/shared/transport/http.ts`                         | Fetch wrapper for GET/POST/PATCH/DELETE/multipart, timeout/abort, success envelope parsing, RFC 7807 mapping, correlation ID and rate-limit hints; no auto-retry. |
| `apps/web/src/features/identity/data/http/wire.ts`              | Private shared wire parsing helpers such as `readString` and problem-type extraction.                                                                |
| `apps/web/src/features/identity/data/http/onboarding.dto.ts`    | Private register, activate and resend request/response wire types.                                                                                  |
| `apps/web/src/features/identity/data/http/onboarding.mapper.ts` | Map transport outcomes and statuses to onboarding faults, including `422` `invalidDetails` and lost-response uncertainty.                           |
| `apps/web/src/features/identity/data/http/onboardingService.ts` | Implement `StudentRegistrationService` and `StudentActivationService` over the transport, including `purpose: "ACTIVATION"`, in-flight guard and stale-attempt guards. |
| `apps/web/src/app/services/composition.ts`                      | Compose real IAM services; keep the deterministic mock factory for tests and `DEV` review tools.                                                     |
| `apps/web/src/app/services/AccessServices.tsx`                  | Select the real composition in runtime and the mock composition only in `test` mode; keep the mock reference for `ReviewTools`.                      |
| `apps/web/.env.example`                                         | Document `VITE_API_BASE_URL=http://localhost`; copied to an ignored `.env` for local runs.                                                          |

### Environment and isolation

- Base URL: `http://localhost` (Nginx in Docker, host port 80; `infra/docker-compose.yml` publishes `80:80`); do not hardcode `8080`.
- `VITE_API_BASE_URL` is the only runtime setting; there is no per-capability adapter flag. Do not commit a real environment file.
- CORS covers `http://localhost:[*]`; confirm the production-preview origin only when that check is run.
- OTP retrieval for local testing uses Mailpit at `http://localhost:8025` when workers run, the backend development OTP log, or a read-only database query; these are test aids only. Never commit secrets, OTPs or tokens.
- Runtime composition is always HTTP. The deterministic mock composition is selected only under Vitest's `test` mode and powers `DEV` review controls; it never reaches the production runtime.
- CI and existing regression suites must not require a backend.

## Ordered Tasks and Dependencies

### SOI-T01 - Runtime Config and Shared Transport Foundation

- **Depends on:** Approved integration plan and contract prerequisite.
- **File scope:** `app/config/runtime.ts`, `shared/transport/http.ts`, matching tests.
- **Acceptance:** Config validation accepts a valid absolute `http(s)` base URL, rejects missing/blank/invalid values and exposes only `VITE_API_BASE_URL`. Transport returns typed results for success, problem details, malformed envelopes, timeout/abort and network failure; it never retries a mutation by itself.
- **Checks:** Runtime and transport Vitest suites; `npm run verify`.
- **Trace:** AC-005, AC-009; WEB-UI-011.

### SOI-T02 - Onboarding DTOs and Failure Mapping

- **Depends on:** SOI-T01.
- **File scope:** `onboarding.dto.ts`, `onboarding.mapper.ts`, `wire.ts`, matching tests.
- **Acceptance:** Each status in the mapping tables maps to the declared fault; success responses parse optional `data.userId`; malformed success bodies map to uncertainty rather than success; lost responses map to `unknownRegistration`/`unknownActivation`/`unknownResend`.
- **Checks:** Table-driven mapper tests covering `200`, `201`, `400`, `404`, `409`, `415`, `422`, `429`, `5xx`, malformed body, network and timeout.
- **Trace:** AC-002 through AC-005.

### SOI-T03 - HTTP Onboarding Adapter

- **Depends on:** SOI-T02.
- **File scope:** `onboardingService.ts`, matching tests.
- **Acceptance:** Implements both onboarding service contracts without changing signatures; sends `purpose: "ACTIVATION"` on resend; keeps the per-email in-flight guard; honors the attempt-generation callback; never persists passwords or OTPs; never retries a mutation.
- **Checks:** Adapter tests for trimmed payloads, explicit purpose, in-flight, cancellation, stale attempts and no retry.
- **Trace:** AC-003, AC-005, AC-007.

### SOI-T04 - Runtime Composition and Mode Isolation

- **Depends on:** SOI-T03.
- **File scope:** `app/services/composition.ts`, `app/services/AccessServices.tsx`, composition tests.
- **Acceptance:** Runtime uses the HTTP onboarding adapter through the shared transport; deterministic mocks remain available for tests and `DEV` review tools; no feature imports the adapter directly; no eager request occurs at composition time.
- **Checks:** Composition and mode-isolation tests; existing onboarding and access regression tests.

### SOI-T05 - Integrated Onboarding Journeys on Target

- **Depends on:** SOI-T04, Phase B merged and a healthy target environment.
- **File scope:** Browser tests/fixtures under `apps/web/tests/` if authorized; no product-code change unless a defect is found.
- **Acceptance:** Against `http://localhost`: register new email -> `201` -> activate with real OTP -> `200` -> success; duplicate registration -> `409` recovery; invalid/expired/reused OTP -> `422` recovery; resend -> new code invalidates old; active-account resend -> `409` sign-in guidance; rate limit -> `429`; offline -> recoverable without false success; no reset OTP requested by activation; no mock/live leakage.
- **Checks:** Target-environment journeys, console/network inspection and screenshot review at 320/390/768/1440 and 650/651.
- **Trace:** AC-001 through AC-009; WSO-01 through WSO-09.

### SOI-T06 - Review, Verification and Acceptance Preparation

- **Depends on:** SOI-T05.
- **File scope:** `specs/client/web/web-student-onboarding/verification.md`, review notes if used.
- **Acceptance:** Formatting and `npm run verify` pass; six-axis review has no unresolved critical/should-fix finding; MOCK regressions remain green; human-only checks are listed; production build contains no review controls or accidental live endpoint.
- **Checks:** Recorded commands, build inspection, target journey evidence and pending human checks.

## Error, Authentication, Retry and State Behavior

- All three onboarding operations are public: no `Authorization` header and no mock bearer token attached.
- Keep at most one registration/verification/resend mutation in flight per email attempt; reuse the existing in-flight guard and controller generation.
- Never automatically replay a mutation. A timeout or lost response is `unavailable`/`unknown*`, never success.
- `429` prefers `X-RateLimit-Retry-After`, then `Retry-After`, then the contract default; repeat actions stay disabled until the hint clears.
- `5xx` and malformed success bodies are recoverable outcomes, not success.
- A stale response after email change, navigation or attempt reset must not mutate state or navigate.
- Passwords and OTPs never enter URLs, analytics, logs or browser persistence. Clear the password after confirmed registration and the code after successful resend, attempt change or exit.
- Correlation ID is a random UUID per request; it contains no PII and is not persisted.
- Reload requires explicit email resume and never sends a code by itself.

## Verification Matrix

| Scenario             | Unit / Component                                                       | Contract                                              | Browser / Target                                                        | Human                    | Pending Dependencies / Status             |
| -------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------ | ----------------------------------------- |
| Runtime + transport  | Base URL validation, envelope/problem parsing, timeout/abort           | Envelope and problem-details standards                | Preview loads with configured base URL                                  | -                        | `PASS`                                    |
| Onboarding adapter   | `onboardingService.test.ts` and `onboarding.mapper.test.ts`            | Payloads, `ACTIVATION` purpose, status mapping        | Adapter-only checks                                                     | -                        | `PASS`                                    |
| Composition/isolation| `composition.test.ts`                                                  | Real composition without eager request; mock factory offline | Mock/dev isolation                                                | -                        | `PASS`                                    |
| Full web checks      | `npm run verify`                                                       | Lint, typecheck, Vitest suite and production build    | `apps/web`                                                              | -                        | `PASS`                                    |
| Target journeys      | Manual registration, activation, resend, duplicate and active flows    | Real OTP retrieval and contract behavior              | Local target environment `http://localhost`                             | User manual test         | `NOT RUN`                                 |
| Browser journeys     | Existing MOCK coverage retained                                        | Onboarding scenarios                                  | Integrated automated browser run                                        | Pending                  | `NOT RUN` per the agreed unit-only policy |
| Visual/accessibility | Responsive, themes, keyboard, 200% zoom, screen reader                 | WEB-UI-001/003/006/007/012                            | Browser and assistive technology                                        | Pending                  | `NOT RUN`                                 |
| Human acceptance     | [Human INTEGRATION Verification and Acceptance](verification.md#human-integration-verification-and-acceptance-2026-12-16) | Onboarding target journeys and visual checks          | Target environment plus human review                                    | User confirmed finalized         | `ACCEPTED` revision 1 on 2026-12-16       |

## Contract Gaps and Approval-Sensitive Changes

### G1 - Resend purpose conflict (resolved)

- **Operations:** `POST /api/v1/auth/otp/resend` in `user-registration-and-identity-verification.md` 3.3 and `password-reset.md` 3.1.
- **Requirement:** [Integration Compatibility](SPEC.md#integration-compatibility) requires onboarding resend to request only an activation OTP and to route active-account attempts to sign-in.
- **Previous wire behavior:** legacy state-derived purpose could issue a password-reset OTP for an active account with `200 OK`.
- **Resolution:** Phases A and B implement explicit `purpose: "ACTIVATION"` and active-account `409`; omitted purpose preserves legacy behavior.
- **Owner:** contract workflow and server workflow; both completed for the approved amendment.

### G2 - Shared sign-in journey (resolved by sibling plans)

- Revision 1 left sign-in on the MOCK adapter. The expanded IAM integration now records login, session restore, recovery and account settings in their own capability plans and verifications.
- Onboarding target verification continues through the integrated sign-in flow only when those capabilities are exercised; this plan does not claim their acceptance.

### G3 - Contract revision identity

- The amended contract is identified by `Last revised: 2026-12-09` in the headers and commit `e775c2f` on `feat/web-student-onboarding-integration`. Record approval dates and link to that revision; do not treat the date or commit as a substitute for human approval.

### G4 - Development OTP logging

- `ResendOtpUseCaseImpl` logs the OTP in development as an existing TODO to remove before production. It is a backend concern, not a client contract change; use it only as a local test aid and do not depend on it in production acceptance.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted mock evidence; integration never replaces MOCK acceptance.
- Automated adapter, composition and full-web checks plus the scoped UI correction and code hygiene pass are recorded in [verification](verification.md); human `INTEGRATION` acceptance revision 1 on 2026-12-16 is scoped to the manually verified registration, activation and resend behavior (see [acceptance record](verification.md#human-integration-verification-and-acceptance-2026-12-16)).
- Integrated browser automation, real 200% zoom, screen-reader certification and production deployment remain pending for this capability.
- Acceptance of a sibling capability does not cover onboarding; each capability records its own decision.
- Remaining verification must be recorded in `verification.md` with mode, revision, command/action, target and result. Required pending checks stay `NOT RUN` or `VERIFICATION_PENDING`; never report an unrun check as passing.
