# Integration Plan: web-account-recovery

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** MOCK baseline retained as recorded by the delivery catalog and capability verification; integration does not replace it<br>
> **Contract Sources:** [`password-reset`](../../../../contracts/http/features/password-reset.md) and the shared OTP resend operation in [`user-registration-and-identity-verification`](../../../../contracts/http/features/user-registration-and-identity-verification.md), both `APPROVED`<br>
> **Approval:** Human approved the complete web IAM integration scope on `feat/web-student-onboarding-integration` on 2026-12-09; this capability plan records the `web-account-recovery` portion. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the password-recovery HTTP surface for `web-account-recovery`:

- `POST /api/v1/auth/otp/resend` with `purpose: "PASSWORD_RESET"` for reset-code request and resend.
- `POST /api/v1/auth/password/reset` for code verification and password replacement.
- Adapter-level anti-enumeration handling, local session clearing on reset success and attempt-bound failure recovery.

Out of scope:

- `web-access`, `web-student-onboarding` and `web-account-settings`; each has its own integration plan.
- Backend/worker/infrastructure implementation, email delivery, production deployment and UI redesign.
- Automated browser journeys, real 200% zoom, screen-reader certification and target-environment verification; pending checks remain `NOT RUN`.

Related IAM plans: [web-access](../web-access/integration-plan.md), [web-student-onboarding](../web-student-onboarding/integration-plan.md), [web-account-settings](../web-account-settings/integration-plan.md).

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                               |
| ------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| MOCK baseline             | `PASS`     | Retained from the `web-account-recovery` MOCK bundle; integration verification and accepted behavior are not replaced.                           |
| Approved contracts        | `PASS`     | `password-reset` and the amended shared resend operation in `user-registration-and-identity-verification` are `APPROVED`.                        |
| Integration plan approval | `PASS`     | Full-IAM web integration scope authorized on 2026-12-09; this plan records its `web-account-recovery` scope.                                     |
| Target environment        | `PASS`     | Manual request/resend, expired or reused code, anti-enumeration and reset-then-sign-in checks passed on the local target environment on 2026-12-16; integrated browser and accessibility checks remain pending. |

`INTEGRATION` acceptance revision 1 is recorded on 2026-12-16 for the manually verified password-reset scope. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending; this plan does not claim platform-wide integration acceptance.

## Client Model and Wire Mapping

| Operation          | Wire                                                                    | Client result / behavior                                                                                                                                                                                                                   |
| ------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Request reset code | `POST /api/v1/auth/otp/resend` with `{ email, purpose: "PASSWORD_RESET" }` | `200` reports generic acceptance and advances to code entry. `404` also maps to the same generic acceptance because `BR-002` requires anti-enumeration. `422` maps to `invalid`; `429` maps to `rate` with retry hints; network failure, timeout, other statuses or malformed responses map to `unavailable`. |
| Resend reset code  | `POST /api/v1/auth/otp/resend` with `{ email, purpose: "PASSWORD_RESET" }` | Same mapping as request. Confirmed resend clears the entered code and invalidates prior codes. `404` remains non-enumerating at this step.                                                                                                  |
| Reset password     | `POST /api/v1/auth/password/reset` with `{ email, otp, newPassword }`      | `200` clears any local session and leaves the UI anonymous until explicit sign-in. `404` maps to `missingAccount`; `422` maps to `invalidCode`; `429` maps to `rate`; timeout/network maps to `unknownReset`; other failures map to `unavailable`. |

Email is trimmed before send; OTP is trimmed only where the contract allows it; passwords are sent as entered and never stored or logged. The owned `AccountRecoveryService` contract stays unchanged; wire DTOs remain private to `features/identity/data/http/`.

## Adapter Boundaries and Target Environment

### Ownership

- `features/identity/model/` owns unchanged recovery validation and attempt state.
- `features/identity/services/` owns the operation contract; no wire type crosses this boundary.
- `features/identity/data/http/` owns `recoveryService.ts`, private DTO/mapping and shared transport/auth adapters.
- `app/config/` owns validated public runtime configuration.
- `shared/transport/` owns generic HTTP envelope/problem handling and must not import features or app.
- `app/services/AccessServices.tsx` owns adapter selection and composition.

### Adapter files

| File                                                          | Responsibility                                                                                                                                  |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/config/runtime.ts`                          | Read and validate the single public `VITE_API_BASE_URL`; fail fast when missing or invalid.                                                     |
| `apps/web/src/shared/transport/http.ts`                       | Fetch wrapper for GET/POST/PATCH/DELETE/multipart, timeout/abort, envelope/problem parsing, correlation ID and rate-limit hints; no auto-retry. |
| `apps/web/src/features/identity/data/http/api.ts`             | Shared authorized API wrapper and session-store access used by the adapters.                                                                    |
| `apps/web/src/features/identity/data/http/sessionStore.ts`    | Session-only token/identity persistence; recovery reset success clears any local session.                                                       |
| `apps/web/src/features/identity/data/http/recoveryService.ts` | Implements limit-safe request, resend and reset over the shared transport, including the anti-enumeration and lost-response decisions.          |
| `apps/web/src/app/services/composition.ts`                    | Compose the real IAM services; keep the deterministic mock factory for tests and `DEV` review tools.                                            |
| `apps/web/src/app/services/AccessServices.tsx`                | Select the real composition in runtime and the mock composition only in `test` mode; keep the mock reference for `ReviewTools`.                 |
| `apps/web/.env.example`                                       | Document `VITE_API_BASE_URL=http://localhost`; copied to an ignored `.env` for local runs.                                                     |

### Environment and isolation

- Target base URL: `http://localhost` (Nginx in Docker, host port 80); do not hardcode `8080`.
- `VITE_API_BASE_URL` is the only runtime setting; no adapter flag exists.
- Copy `apps/web/.env.example` to ignored `apps/web/.env` for local runs. Never commit credentials, tokens, OTPs or environment files.
- OTP retrieval for local testing uses Mailpit at `http://localhost:8025` when workers run, the backend development OTP log, or a read-only database query; these are test aids only.
- Runtime composition is always HTTP. The deterministic mock composition is selected only under Vitest's `test` mode and powers `DEV` review controls; it never reaches the production runtime.
- CI and existing regression suites must not require a backend.

## Ordered Tasks and Dependencies

### WARI-T01 - Shared Runtime, Transport and Session Prerequisites

- **Depends on:** Approved integration plan and contracts.
- **File scope:** Shared runtime config, transport, authorized API and session store foundation already recorded by the [web-access plan](../web-access/integration-plan.md).
- **Acceptance:** The recovery adapter uses the single base-URL runtime, non-retrying transport, envelope/problem parsing and session store without adding a recovery-specific runtime flag.
- **Checks:** Existing runtime, transport, API and session-store adapter tests; `npm run verify`.
- **Trace:** WAR-01 through WAR-07; AC-001 through AC-008.

### WARI-T02 - Recovery HTTP Adapter and Anti-Enumeration Boundary

- **Depends on:** WARI-T01.
- **File scope:** `features/identity/data/http/recoveryService.ts`, matching tests.
- **Acceptance:** Request and resend send explicit `purpose: "PASSWORD_RESET"`; reset sends `{ email, otp, newPassword }`; `404` at request/resend maps to the same generic acceptance outcome while reset `404` maps to `missingAccount`; reset success clears any local session; no mutation retries automatically and secrets never enter storage, URLs or logs.
- **Checks:** `recoveryService.test.ts` and typecheck.
- **Trace:** WAR-01 through WAR-07; AC-001 through AC-007.

### WARI-T03 - Composition and Mode Isolation

- **Depends on:** WARI-T02.
- **File scope:** `app/services/composition.ts`, `app/services/AccessServices.tsx`, related composition tests.
- **Acceptance:** Runtime composition injects the HTTP recovery adapter; tests keep deterministic fakes; `DEV` review controls stay outside production runtime; no eager recovery request occurs at composition time.
- **Checks:** Composition tests and existing recovery model/component regressions.

### WARI-T04 - Verification and Acceptance Preparation

- **Depends on:** WARI-T03 and a healthy target environment.
- **Acceptance:** Automated adapter/model/component checks and `npm run verify` are recorded; manual target request/resend, expired or reused code, anti-enumeration and reset-then-sign-in checks remain explicitly pending until supplied by the human.
- **Checks:** `npm run verify`, target-environment manual scenarios and recorded `NOT RUN` items.

## Error, Authentication, Retry and State Behavior

- Request and resend are public endpoints; reset is public and does not create a session.
- The shared reset operation never automatically replays a mutation. A timeout or lost response maps to `unknownReset`, never success.
- `429` prefers `X-RateLimit-Retry-After`, then `Retry-After`, then the contract default; repeat actions stay disabled until the hint clears.
- `5xx` and malformed success bodies are recoverable outcomes, not success.
- Bind asynchronous results to the initiating attempt; a stale response after email change, reload, navigation or attempt reset must not mutate state or navigate.
- Passwords, OTPs and reset codes never enter URLs, analytics, logs or browser persistence; sensitive drafts clear on reset success, email change or exit.
- Treat any `404` at request/resend as non-enumerating acceptance; reset `404` remains `missingAccount` because a code must already be held.
- Reset success clears any existing local session and leaves sign-in explicit; safe `next` return intent follows the accepted access behavior.

## Verification Matrix

| Scenario                  | Unit / Component                                                             | Contract                                              | Browser / Target                                                        | Human                                  | Pending Dependencies / Status             |
| ------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------- |
| Recovery HTTP adapter     | `recoveryService.test.ts` - 11 tests                                         | Purpose, reset payload, status mapping, anti-enumeration, lost response | Adapter-only checks                                                     | -                                      | `PASS`                                    |
| Controller/form wiring    | `recovery.test.ts` model and mock suites                                     | Schema, request/reset/resend and expiry boundaries    | Service/model boundary                                                  | -                                      | `PASS`                                    |
| Full web checks           | `npm run verify`                                                             | Lint, typecheck, Vitest suite and production build    | `apps/web`                                                              | -                                      | `PASS`                                    |
| Target recovery journey   | Manual verification                                                          | Real reset OTP retrieval and password reset            | Local target environment `http://localhost`                             | User manual test                       | `PASS` (manual, 2026-12-16)               |
| Browser journeys          | Existing MOCK coverage retained                                              | WAR-01 through WAR-07                                 | Integrated automated browser run                                        | Pending                                | `NOT RUN` per the agreed unit-only policy |
| Human acceptance          | [Human INTEGRATION Verification and Acceptance](verification.md#human-integration-verification-and-acceptance-2026-12-16) | Request/resend/reset, failure recovery and anti-enumeration | Target environment plus visual/copy review                         | User confirmed finalized         | `ACCEPTED` revision 1 on 2026-12-16       |

## Contract Gaps and Approval-Sensitive Changes

- The shared resend endpoint returns `404` for unknown emails, while `BR-002` requires non-enumerating recovery guidance. This is resolved at the adapter boundary and recorded in the [anti-enumeration decision](verification.md#anti-enumeration-decision) and [spec compatibility note](SPEC.md#integration-compatibility).
- No blocking contract gap remains in the implemented adapter scope. Manual target-environment verification and human acceptance completed on 2026-12-16; integrated browser, accessibility and deployment checks remain pending rather than implied by unit checks.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted mock evidence; integration never replaces mock acceptance.
- Automated adapter and component checks are recorded in [verification](verification.md); human `INTEGRATION` acceptance revision 1 on 2026-12-16 is scoped to the manually verified password-reset behavior (see [acceptance record](verification.md#human-integration-verification-and-acceptance-2026-12-16)).
- Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending for this capability.
- Acceptance of a sibling capability does not cover this one; each capability records its own decision.
- Remaining verification must be recorded in `verification.md` with mode, revision, command/action, target and result. Required pending checks stay `NOT RUN` or `VERIFICATION_PENDING`; never report an unrun check as passing.
