# Integration Plan: Web Student Onboarding

> **Platform:** Web  
> **Mode:** `INTEGRATION`  
> **Status:** `APPROVED`  
> **Revision:** 2  
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-01 (Web / `MOCK`); see [verification](verification.md#acceptance-record)  
> **Contract Sources:** [`user-registration-and-identity-verification`](../../../../contracts/http/features/user-registration-and-identity-verification.md) (`APPROVED` 2026-12-09, `e775c2f`), [`authentication-and-session-management`](../../../../contracts/http/features/authentication-and-session-management.md), [`password-reset`](../../../../contracts/http/features/password-reset.md), [`user-profile-management`](../../../../contracts/http/features/user-profile-management.md), [`active-session-management`](../../../../contracts/http/features/active-session-management.md), all `APPROVED`.  
> **Approval:** Human approved revision 1 on 2026-12-09 for the Phase C web adapter implementation. Revision 2 expands the same branch, at the user's explicit request of 2026-12-09, to integrate the complete IAM module and all completed web IAM features; target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan integrates the complete web IAM surface on one branch:

- Onboarding mutations: `POST /api/v1/auth/register`, `POST /api/v1/auth/activate`, `POST /api/v1/auth/otp/resend` with the explicit `ACTIVATION` purpose.
- Access and session: `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/password/temporary`, plus session storage/restore.
- Account recovery: `POST /api/v1/auth/otp/resend` with `PASSWORD_RESET`, `POST /api/v1/auth/password/reset`.
- Account settings: `GET/PATCH /api/v1/users/me`, `POST /api/v1/users/me/avatar`, `POST /api/v1/users/me/password`, `GET/DELETE /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/{id}`.

Out of scope:

- Directory eligibility enforcement, workshop booking, email delivery, backend/worker/infra implementation, and any UI redesign.
- Changing the accepted web UI, route structure or copy beyond what the wire mapping requires.
- Automated browser/E2E, real OTP delivery and database checks; the agreed policy is unit/component checks on web, with manual target-environment testing by the user.

### Readiness

| Prerequisite                       | State     | Evidence / blocker                                                                                                                             |
| ---------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Mock acceptance                    | `PASS`    | `web-student-onboarding` MOCK accepted 2026-12-01; mock implementation merged on `main` (`8b51f26`).                                           |
| Separate integration invocation    | `PASS`    | User requested API integration for `web-student-onboarding` before `web-access`.                                                               |
| Contract amendment drafted         | `PASS`    | Phase A committed as `e775c2f` (2 contract files, +57/−22). Resend purpose, active-account `409` and legacy default defined.                    |
| Approved contract revision         | `PASS`    | A3 approved 2026-12-09; both contract headers are `APPROVED` and record `Last revised: 2026-12-09`.                                             |
| Backend support for amended resend | `PASS`    | Implemented in T4 as `0167d62`: explicit purpose, active-account `409`, inactive-account reset no-op, legacy default. Unit suite passed 2026-12-09. |
| Integration plan approval          | `PASS`    | Human approved revision 1 on 2026-12-09 for Phase C implementation.                                                                            |
| Target environment                 | `PARTIAL` | `http://localhost` (Nginx in Docker, host port 80) passed on 2026-12-15 for the `web-access` login and temporary-password flows. Verification of `web-student-onboarding`, `web-account-recovery`, `web-account-settings` and session lifecycle remains pending. |

Readiness is `READY_FOR_INTEGRATED_ACCEPTANCE_PREP` for the remaining web adapter surface: the code adapter and automated checks pass, and the `web-access` login/temporary-password slice is accepted; target-environment, browser and human verification for the remaining IAM flows remain pending.

## Cross-Scope Execution Checklist

Use this order. Each phase has its own owning workflow and human gate; completing one phase does not authorize the next.

### Phase A — Contract amendment

- [x] A1. Update `contracts/http/features/user-registration-and-identity-verification.md` to a new `DRAFT` revision.
  - Add optional request field `purpose` to `POST /api/v1/auth/otp/resend`: enum `ACTIVATION | PASSWORD_RESET`, omitted means legacy state-derived behavior.
  - `purpose=ACTIVATION` + inactive account: invalidate prior `ACTIVATION_OTP`, issue a new one, `200 OK`.
  - `purpose=ACTIVATION` + active account: `409 Conflict` (`urn:unihub:error:conflict`, `"Account is already active."`), no OTP issued.
  - `purpose=PASSWORD_RESET` + active account: preserve the password-reset behavior.
  - `purpose=PASSWORD_RESET` + inactive account: generic `200 OK` with no OTP or event, so the response never mislabels an activation code as a reset code. Confirmed and recorded in §3.3.
  - Omitted `purpose`: preserve the current state-derived behavior for backward compatibility.
  - Keep `404` missing account, `422` validation, `429` rate limit and public auth unchanged.
- [x] A2. Synchronize the shared-endpoint description in `contracts/http/features/password-reset.md` so both contracts describe the same operation. That contract is also marked `DRAFT` because it documents the amended shared operation.
- [x] A3. Human approved the contract revision on 2026-12-09 and both contract headers record that date. Dependent work may proceed.

Phase A drafting evidence: branch `feat/web-student-onboarding-integration`, commit `e775c2f` (`docs(contracts): add explicit purpose to OTP resend`). Contract-only; no backend, web or infrastructure edit. A3 approved on 2026-12-09.

### Phase B — Backend change (only after A3)

- [x] B1. Update `specs/server/user-registration-and-identity-verification/SPEC.md` FR-16..FR-20, business rules and Gherkin scenarios for the explicit purpose and active-account conflict.
- [x] B2. Update `specs/server/user-registration-and-identity-verification/tasks.md` with a new task for the resend-purpose change. Human approves spec and plan revisions.
- [x] B3. Implement the approved task with TDD:
  - `apps/backend/src/main/java/com/unihub/workshop/iam/presentation/dto/ResendOtpRequest.java`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/application/ports/in/ResendOtpUseCase.java`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/application/usecases/ResendOtpUseCaseImpl.java`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/presentation/controllers/AuthController.java`
  - Matching tests under `apps/backend/src/test/java/...`
- [x] B4. Run the targeted backend tests and the full backend unit suite, including `ModulithArchitectureTest`; both passed 2026-12-09. The server review/fix cycle is deferred at the user's direction until manual API and database verification feedback.
- [x] B5. Merge the backend change before integrated browser acceptance. The backend change is committed on `feat/web-student-onboarding-integration`, the same branch used for integrated acceptance; merging to `main` stays part of final delivery (D1). Human approved B5 on 2026-12-09.

Phase B evidence: branch `feat/web-student-onboarding-integration`, commits `902586a` (spec and task plan), `0167d62` (implementation and unit tests) and `f933c73` (dead-branch cleanup, unit suite re-run).

Cleanup check (2026-12-09): no unused overload or call site remains from the old single-argument `resendOtp`; the duplicated activation/password-reset branches and the redundant `tokenType` parameter in `issueOtp` were removed. `./gradlew test` passes after the cleanup.

### Phase C — Web integration

- [x] C1. Human approves this `integration-plan.md` revision against the approved contract revision. Approved 2026-12-09.
- [x] C2. Implement `SOI-T01` through `SOI-T04`.
  - `app/config/runtime.ts` validates the public base URL; `VITE_API_BASE_URL` is the only runtime setting (no per-feature adapter flag).
  - `shared/transport/http.ts` provides the non-retrying transport (GET/POST/PATCH/DELETE/multipart), envelope/problem parsing and retry hints.
  - `features/identity/data/http/` provides the private DTOs, mappers, adapters and factory.
  - `app/services/composition.ts` composes the real IAM services; `AccessServices.tsx` uses the deterministic mock only under the `test` mode and `DEV` review tools.
  - Automated checks: `npm run lint`, `npm run typecheck`, `npm test` (246 tests), `npm run build` and `npm run format:check` pass on 2026-12-09.
- [x] C2b. Extend the same adapter to the complete IAM module (revision 2):
  - `data/http/sessionStore.ts` persists only access/refresh tokens and the public identity in session storage.
  - `data/http/api.ts` adds bearer auth with single-flight refresh-once-on-401; mutations opt out of replay.
  - `data/http/identityService.ts`, `recoveryService.ts` and `settingsService.ts` implement access, password recovery and account settings.
  - `composition.ts` wires one transport/store across all IAM capabilities; the mock is now test/dev scaffolding only.
  - Added `apps/web/.env.example` (`VITE_API_BASE_URL=http://localhost`); no real environment file is committed.
  - Automated checks: `npm run verify` passes with 282 tests and a production build on 2026-12-09.
- [ ] C3. Run component and browser journeys against the target environment (`SOI-T05`). The 2026-12-15 target-environment check covered only the `web-access` login and temporary-password flows; the remaining target journeys for `web-student-onboarding`, `web-account-recovery`, `web-account-settings` and the session lifecycle remain pending.
- [ ] C4. Complete verification, technical review and acceptance preparation (`SOI-T06`). Unit evidence is recorded and the `web-access` login and temporary-password slice is accepted; browser, target, visual and human checks for the remaining IAM surface remain pending.
  - 2026-12-12 scoped UI correction (`5ab642b`): the `web-student-onboarding` presentation adjustments were applied without behavior or contract changes. `npm run format`, `npm run verify` (289 tests), targeted responsive/back-link Playwright cases and the 2026-12-15 spacing follow-up (`b5a3328`) pass; [verification](verification.md#scoped-ui-correction) records the evidence. C4 stays open because target-environment, integrated browser and human checks have not run.
  - 2026-12-15 code hygiene: dead code and duplicate helpers were removed, `422` registration/resend responses map to dedicated `invalidDetails` copy, the rendered already-active activation test was added, and backend password validation now shares the documented special-character set through `PasswordPolicy`; [hygiene record](verification.md#code-hygiene-pass).
- [ ] C5. Human decides `INTEGRATION` acceptance; record the separate delivery row.
  - 2026-12-15 `web-access` acceptance: after manual target-environment verification of login and temporary-password behavior, `web-access` `INTEGRATION` acceptance revision 1 is recorded in [web-access verification](../web-access/verification.md#human-integration-verification-and-acceptance-2026-12-15) and the [delivery catalog](../../../../docs/client/web/feature-delivery.md#access-and-role-navigation). C3, C4 and C5 remain open for `web-student-onboarding`, `web-account-recovery`, `web-account-settings` and the session-lifecycle checks, plus integrated browser and accessibility verification.

Phase C code evidence: adapter slices implemented on `feat/web-student-onboarding-integration`; revision 2 replaces the mock runtime composition with HTTP for the full IAM module and keeps the mock only for tests and development review controls.

### Phase D — Git delivery

- [x] D1. Commit the approved web slices on `feat/web-student-onboarding-integration`.
- [ ] D2. Push or open a PR only if requested.

## Client Model and Wire Mapping

The UI keeps using `StudentRegistrationService` and `StudentActivationService` from `features/identity/services/contract.ts`. Wire types stay private to `features/identity/data/http/`.

### Register — `POST /api/v1/auth/register`

Request body: `{ email, password, fullName }` (trimmed by the client before send).

| Wire outcome                               | Client result / `Fault` | UI behavior                                                                                                                     |
| ------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `201` with `data.userId`                   | success                 | Move to verification for the submitted email; clear the password.                                                               |
| `400` malformed JSON                       | `unavailable`           | Recoverable service message.                                                                                                    |
| `409` conflict                             | `duplicate`             | Keep recovery actions from FR-004.                                                                                              |
| `415`                                      | `unavailable`           | Internal mapping defect; log once without PII.                                                                                  |
| `422` validation                           | `invalidDetails`        | Keep editable values; show the dedicated validation message.                                                                        |
| `429`                                      | `rate`                  | Show rate-limit guidance and any retry hint.                                                                                    |
| `500`/`502`/`503`/`504`                    | `unavailable`           | Recoverable; explicit retry only.                                                                                               |
| Network failure / timeout before response  | `unavailable`           | No success claim; allow explicit retry.                                                                                         |
| `201` received but body unreadable/aborted | `unknownRegistration`   | Offer verification with the submitted email or explicit retry. Never replay automatically.                                      |

### Activate — `POST /api/v1/auth/activate`

Request body: `{ email, otp }`.

| Wire outcome                               | Client result / `Fault` | UI behavior                                                                     |
| ------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------- |
| `200`                                      | success                 | Show activation success and the explicit sign-in action. No session is created. |
| `404`                                      | `missingAccount`        | Offer checking the email or returning to registration.                          |
| `409`                                      | `active`                | Route to sign-in guidance; do not issue a new code.                             |
| `422` (uniform OTP error)                  | `invalidCode`           | Keep recovery controls; do not leak token state beyond the uniform message.     |
| `429`                                      | `rate`                  | Recoverable retry guidance.                                                     |
| `5xx` / timeout / network                  | `unavailable`           | Recoverable; explicit retry only.                                               |
| `200` received but body unreadable/aborted | `unknownActivation`     | Offer sign-in or a new verification attempt.                                    |

### Resend — `POST /api/v1/auth/otp/resend`

Request body after the amendment: `{ email, purpose: "ACTIVATION" }`. The client must always send the explicit purpose; it must not rely on legacy state-derived behavior.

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

- `features/identity/model/` owns unchanged form validation.
- `features/identity/services/` owns the operation contracts. No wire type crosses this boundary.
- `features/identity/data/http/` owns the new adapter and private DTO/mappers.
- `app/config/` owns validated public runtime configuration.
- `shared/transport/` owns generic HTTP envelope/problem handling; it must not import features or app.
- `app/services/AccessServices.tsx` owns adapter selection and composition.

### Planned files

| File                                                              | Responsibility                                                                                                                                       |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/config/runtime.ts`                              | Read and validate the single public `VITE_API_BASE_URL`. Fail fast when missing or invalid.                                                          |
| `apps/web/src/shared/transport/http.ts`                           | Fetch wrapper: GET/POST/PATCH/DELETE/multipart, timeout/abort, success envelope parsing, RFC 7807 mapping, correlation ID, rate-limit hints.          |
| `apps/web/src/features/identity/data/http/wire.ts`                | Private IAM wire parsing (auth payload, identity, problem type).                                                                                     |
| `apps/web/src/features/identity/data/http/sessionStore.ts`        | Session-only token/identity persistence and the logout lock flag.                                                                                    |
| `apps/web/src/features/identity/data/http/api.ts`                 | Bearer auth and single-flight refresh-once-on-401; explicit opt-out for non-replayable mutations.                                                    |
| `apps/web/src/features/identity/data/http/onboardingService.ts`   | Implements `StudentRegistrationService` and `StudentActivationService` over the transport.                                                           |
| `apps/web/src/features/identity/data/http/identityService.ts`     | Login, temporary-password replacement, restore and logout.                                                                                           |
| `apps/web/src/features/identity/data/http/recoveryService.ts`     | Password-reset OTP request/resend and reset.                                                                                                         |
| `apps/web/src/features/identity/data/http/settingsService.ts`     | Profile, avatar upload, password change, active sessions.                                                                                            |
| `apps/web/src/features/identity/data/http/index.ts`               | Adapter factory entrypoint consumed by app composition.                                                                                              |
| `apps/web/src/app/services/composition.ts`                        | Compose the real IAM services; keep the deterministic mock factory for tests and `DEV` review tools.                                                |
| `apps/web/src/app/services/AccessServices.tsx`                    | Use the real composition in runtime, the mock composition only in `test` mode; keep the mock reference for `ReviewTools`.                            |
| `apps/web/.env.example`                                           | Document `VITE_API_BASE_URL=http://localhost`; copied to an ignored `.env` for local runs.                                                          |

### Environment

- Base URL: `http://localhost` (Nginx in Docker, host port 80). The checked-in `infra/docker-compose.yml` publishes `80:80`; do not hardcode `8080`.
- Copy `apps/web/.env.example` to `apps/web/.env` and set `VITE_API_BASE_URL`; there is no adapter flag. Do not commit a real environment file.
- CORS: backend allows `http://localhost:[*]`, so the Vite dev origin is covered. Confirm the same for the production-preview origin used in acceptance.
- OTP retrieval for local testing: Mailpit at `http://localhost:8025` when workers run, the backend dev OTP log, or a read-only database query. These are test aids only; never add secrets, OTPs or tokens to the repository.
- No credentials, tokens or environment files are committed. `VITE_*` values are public configuration, not secret storage.

### Mock/live isolation

- Runtime composition is always HTTP; only the `test` mode and the `DEV` review controls use the deterministic mock fixture.
- CI and existing regression suites must not require a backend; Vitest runs under `test` mode with the mock fixture.
- The production build must not silently fall back to a live endpoint when configuration is missing; it fails fast instead.
- Development review controls remain `DEV`-only and never reach the production bundle.

## Ordered Tasks and Dependencies

### SOI-T01 — Runtime Config and Transport Foundation

- **Depends on:** Approved integration plan and approved amended contract.
- **File scope:** `app/config/runtime.ts`, `shared/transport/http.ts`, matching tests.
- **Acceptance:** Config validation accepts a valid absolute `http(s)` base URL, rejects an invalid one, and defaults the onboarding adapter to `mock`. Transport returns typed results for success, problem details, malformed envelopes, timeout/abort and network failure; it never retries a mutation by itself.
- **Checks:** Vitest unit tests for config and transport; `npm run verify`.
- **Trace:** AC-005, AC-009; WEB-UI-011.

### SOI-T02 — Wire DTOs and Failure Mapping

- **Depends on:** SOI-T01.
- **File scope:** `features/identity/data/http/onboarding.dto.ts`, `onboarding.mapper.ts`, matching tests.
- **Acceptance:** Every status in the mapping tables maps to the declared `Fault`; success responses parse `data.userId` when present; invalid/unknown bodies do not report success; response-lost cases map to `unknownRegistration`/`unknownActivation`/`unknownResend`.
- **Checks:** Table-driven mapper tests covering `201`, `200`, `400`, `404`, `409`, `415`, `422`, `429`, `5xx`, malformed body and abort.
- **Trace:** AC-002, AC-003, AC-004, AC-005.

### SOI-T03 — HTTP Onboarding Adapter

- **Depends on:** SOI-T02.
- **File scope:** `onboardingService.ts`, `data/http/index.ts`, matching tests.
- **Acceptance:** Implements the two service interfaces without changing their signatures; sends `purpose: "ACTIVATION"` on resend; keeps the per-email in-flight guard; honors the attempt-generation callback; never persists passwords or OTPs; sends a correlation ID.
- **Checks:** Adapter tests with a fake transport; in-flight, cancellation and stale-attempt cases; no retry on mutation failure.
- **Trace:** AC-003, AC-005, AC-007.

### SOI-T04 — App Composition and Mode Selection

- **Depends on:** SOI-T03.
- **File scope:** `app/services/AccessServices.tsx`, composition tests, any needed public export.
- **Acceptance:** `mock` mode behaves exactly as the accepted MOCK baseline; `http` mode uses the HTTP onboarding adapter while login/session remains the accepted mock; `ReviewTools` keeps access to the mock service; no feature imports the adapter directly.
- **Checks:** Composition/provider tests in both modes; existing Access/onboarding regression tests still pass.
- **Trace:** AC-001, AC-004, AC-009.

### SOI-T05 — Integrated Journeys on Target

- **Depends on:** SOI-T04, Phase B merged, target environment healthy.
- **File scope:** Browser tests/fixtures under `apps/web/tests/`, any needed test configuration; no product-code change unless a defect is found.
- **Acceptance:** Against `http://localhost`:
  - new email → `201` → activation with the real OTP → `200` → success state;
  - duplicate registration → `409` and recovery;
  - wrong/expired/used OTP → `422` recovery;
  - resend → new OTP invalidates the old one;
  - active-account resend (after concurrent activation) → `409` and sign-in guidance;
  - rate limit → `429` guidance (bounded test, no destructive side effects);
  - network/offline → recoverable, no false success;
  - no `PASSWORD_RESET_OTP` is requested by the activation screen;
  - no mock-only network leakage in `http` mode and no live requests in `mock` mode.
- **Checks:** Playwright against the configured build; console/network inspection; screenshot review at 320/390/768/1440 and 650/651.
- **Trace:** AC-001..AC-009; WSO-01..WSO-09.

### SOI-T06 — Review, Verification and Acceptance Preparation

- **Depends on:** SOI-T05.
- **File scope:** `specs/client/web/web-student-onboarding/verification.md`, `review-notes.md` if used, `docs/client/web/feature-delivery.md` integration row only after acceptance.
- **Acceptance:** `npm run format:check`, `npm run verify:all` pass; six-axis review has no unresolved critical/should-fix finding; the mock regression matrix still passes; human-only checks are listed; the production build contains no review controls and no accidental live endpoint.
- **Checks:** Commands above, built-output inspection, target-environment journey evidence, recorded pending human checks.
- **Trace:** AC-008, AC-009; WSO-09.

## Error, Authentication, Retry and State Behavior

- All three operations are public: no `Authorization` header. Do not attach the mock session or any bearer token.
- Keep at most one registration/verification/resend mutation in flight per attempt; reuse the existing in-flight guard and controller generation.
- Never automatically replay a mutation. A timeout or lost response is `unavailable`/`unknown*`, never success.
- `429`: prefer `X-RateLimit-Retry-After`, then `Retry-After`, then the contract default; disable repeat action until the hint clears.
- `5xx` and malformed success bodies are recoverable service outcomes, not success.
- A stale response after email change, navigation or attempt reset must not mutate state or navigate.
- Passwords and OTPs never enter URLs, analytics, logs or browser persistence. Clear the password after confirmed creation and the code after successful resend/attempt change/exit.
- Correlation ID is a random UUID per request; it contains no PII and is not persisted.
- Reload requires explicit email resume and never sends a code by itself.

## Verification Matrix

| Scenario             | Unit / Component                                             | Contract                                            | Browser                                                            | Human                    | Pending Dependencies         |
| -------------------- | ------------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------ | ------------------------ | ---------------------------- |
| Config + transport   | Base URL validation, envelope/problem parsing, timeout/abort | Envelope and problem-details shapes match standards | Preview loads with configured base URL                             | —                        | Approved plan                |
| Register outcomes    | Mapper + adapter: 201/409/422/429/5xx/lost                   | Field names, statuses, `data.userId`                | New/duplicate/rate/offline journeys                                | Copy review              | Amended contract; target env |
| Activate outcomes    | Mapper + adapter: 200/404/409/422/429/lost                   | Uniform 422 and 409 active                          | Valid/invalid/expired/active journeys                              | Recovery copy            | Amended contract; target env |
| Resend outcomes      | Adapter sends `purpose=ACTIVATION`; 200/404/409/429/lost     | Purpose field and 409 active                        | Resend, replacement, active race                                   | —                        | Contract + backend merged    |
| Attempt safety       | In-flight, stale result, cancellation, no replay             | Retry semantics                                     | Change email/reload/stale response                                 | —                        | —                            |
| Mode isolation       | Composition tests                                            | —                                                   | `mock` makes no live requests; `http` does not use mock onboarding | —                        | —                            |
| Visual/accessibility | Labels, errors, announcements                                | —                                                   | EN/VI, themes, 320/390/650/651/768/1440                            | 200% zoom, screen reader | Browser runtime; human       |
| Production build     | Build includes no review controls                            | —                                                   | Production-preview smoke                                           | —                        | —                            |

## Contract Gaps and Approval-Sensitive Changes

### G1 — Resend purpose conflict (blocking)

- **Operations:** `POST /api/v1/auth/otp/resend` in `user-registration-and-identity-verification.md` §3.3 and `password-reset.md` §3.1.
- **Requirement:** spec BR-005 and the [Integration Compatibility section](SPEC.md#integration-compatibility) require onboarding resend never to request or issue a password-reset OTP, and to route to sign-in when the account is already active.
- **Current wire behavior:** the previous `APPROVED` contract derived purpose from `is_active`; an active account silently received a `PASSWORD_RESET_OTP` with `200 OK`. Phase B now honors the explicit purpose, while an omitted purpose keeps that legacy behavior.
- **Impact:** without the amendment, the activation screen can claim "a new activation code was sent" while the email contains a reset code that cannot activate the account.
- **Resolution:** Phase A above; the amended contract is `APPROVED` (2026-12-09, `e775c2f`). Phase B implements it on the same branch.
- **Owner:** contract workflow, then server workflow for implementation.

### G2 — Sign-in integration (resolved by revision 2)

- Revision 1 left `POST /api/v1/auth/login` on the accepted MOCK adapter. Revision 2 integrates login, refresh, logout, temporary-password replacement, session restore and account settings on the same branch at the user's request.
- Consequence: the integrated journey now continues through real sign-in and the authenticated IAM screens. This is still not acceptance of the full plan; target-environment verification for the remaining flows and human acceptance remain pending.

### G3 — Contract revision identity

- The amended revision is identified by `Last revised: 2026-12-09` in both contract headers and by commit `e775c2f` on `feat/web-student-onboarding-integration`; the headers still carry no numeric revision. Record the human approval date and link this plan to that revision. Do not treat the date or commit as a substitute for the human approval decision.

### G4 — Development OTP logging

- `ResendOtpUseCaseImpl` logs the OTP in development (existing TODO to remove before production). It is a backend concern, not a client contract change. Use it only as a local test aid and flag it for the server owner; do not depend on it in production acceptance.

## Revision 2 — Full IAM Integration

Revision 2 supersedes the revision-1 mode-selection acceptance in `SOI-T04` and the revision-1 out-of-scope list. The runtime no longer has a per-feature adapter flag.

### Integrated endpoints

| Capability        | Endpoints                                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Onboarding        | `POST /api/v1/auth/register`, `POST /api/v1/auth/activate`, `POST /api/v1/auth/otp/resend` (`purpose: ACTIVATION`)          |
| Access and session| `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/password/temporary`  |
| Account recovery  | `POST /api/v1/auth/otp/resend` (`purpose: PASSWORD_RESET`), `POST /api/v1/auth/password/reset`                              |
| Account settings  | `GET/PATCH /api/v1/users/me`, `POST /api/v1/users/me/avatar`, `POST /api/v1/users/me/password`                              |
| Active sessions   | `GET/DELETE /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/{id}`                                                      |

### Client behavior

- One shared transport and one `SessionStore` serve every IAM capability. Tokens and the public identity live in session storage; passwords and OTPs are never persisted.
- Authenticated calls attach `Authorization: Bearer`; a single-flight refresh runs on the first `401`. Only the request that triggered it is replayed, and password change opts out of replay.
- A `403` login with `urn:unihub:error:temporary-password` enters the temporary-password state; `POST /api/v1/auth/password/temporary` issues the real session.
- Refresh `401` clears the session and returns to anonymous; an unavailable refresh keeps the pending session and reports `restore-unavailable` instead of silently signing out.
- Logout failure keeps the local session locked and reports `logout-unconfirmed`.
- Password reset with `PASSWORD_RESET` uses the shared resend endpoint; reset success clears any local session.
- Avatar upload sends `multipart/form-data`; the previous blob-URL mock was removed from the runtime path.
- `429` uses `X-RateLimit-Retry-After`, then `Retry-After`, else the contract fallback. Mutations are never replayed automatically.
- `apps/web/.env.example` contains only `VITE_API_BASE_URL=http://localhost`. No real `.env` is committed.

### Revision 2 checks

| Check              | Command                                               | Actual result                                                   |
| ------------------ | ----------------------------------------------------- | --------------------------------------------------------------- |
| Transport + config | `npx vitest run src/shared/transport/http.test.ts src/app/config/runtime.test.ts` | PASS; GET/PATCH/DELETE/multipart, no retry, base-URL validation |
| Access HTTP        | `npx vitest run src/features/identity/data/http/identityService.test.ts` | PASS; login, temporary password, restore, refresh failure, logout |
| Recovery HTTP      | `npx vitest run src/features/identity/data/http/recoveryService.test.ts` | PASS; purpose, reset body, status mapping, lost response          |
| Settings HTTP      | `npx vitest run src/features/identity/data/http/settingsService.test.ts` | PASS; profile, avatar, password, sessions, revoke                |
| Composition        | `npx vitest run src/app/services/composition.test.ts` | PASS; real composition, no eager request, mock only via factory   |
| Full web checks    | `npm run verify`                                      | PASS; lint, typecheck, 282 tests, production build                |

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted mock evidence; integration never replaces mock acceptance.
- Add a separate `INTEGRATION` section in `verification.md` and a separate delivery row; do not overwrite the MOCK records.
- Required integrated scenarios: register, activate, resend, duplicate, invalid/expired code, active-account race, rate limit, offline/lost response, mock/live isolation, responsive/theme/keyboard/axe, and production-build inspection.
- Human integrated acceptance remains a separate decision after `client-accept` preparation. This plan and any passing command do not grant acceptance.
- Record `VERIFICATION_PENDING` for any check that cannot run (for example a missing target environment or human accessibility check). Never report an unrun check as passing.
