# Integration Plan: web-account-settings

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-06 (Web / `MOCK`); see [specification](SPEC.md) and [verification](verification.md)<br>
> **Contract Sources:** [`user-profile-management`](../../../../contracts/http/features/user-profile-management.md), [`active-session-management`](../../../../contracts/http/features/active-session-management.md) and [`authentication-and-session-management`](../../../../contracts/http/features/authentication-and-session-management.md), all `APPROVED`<br>
> **Approval:** Human approved the complete web IAM integration scope on `feat/web-student-onboarding-integration` on 2026-12-09; this capability plan records the `web-account-settings` portion. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the authenticated account-security HTTP surface for `web-account-settings`:

- `GET` and `PATCH /api/v1/users/me` for profile load and partial update.
- `POST /api/v1/users/me/avatar` for multipart avatar upload and replacement.
- `POST /api/v1/users/me/password` for authenticated password change without automatic replay.
- `GET /api/v1/auth/sessions` cursor-paginated active-session listing.
- `DELETE /api/v1/auth/sessions/{id}` and `DELETE /api/v1/auth/sessions` for single and bulk-other revocation.
- Session-expiry handoff from a failed authenticated request back to `/login?next=/account/settings`.

Out of scope:

- `web-access`, `web-student-onboarding` and `web-account-recovery`; each has its own integration plan.
- Backend/worker/infrastructure implementation, email delivery, production deployment and UI redesign.
- Automated browser journeys, real 200% zoom, screen-reader certification and target-environment verification; pending checks remain `NOT RUN`.

Related IAM plans: [web-access](../web-access/integration-plan.md), [web-student-onboarding](../web-student-onboarding/integration-plan.md), [web-account-recovery](../web-account-recovery/integration-plan.md).

### Readiness

| Prerequisite              | State     | Evidence / blocker                                                                                                                               |
| ------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mock acceptance           | `PASS`    | `web-account-settings` MOCK acceptance revision 1 on 2026-12-06; integration evidence does not replace it.                                       |
| Approved contracts        | `PASS`    | `user-profile-management`, `active-session-management` and `authentication-and-session-management` are `APPROVED`.                               |
| Integration plan approval | `PASS`    | Full-IAM web integration scope authorized on 2026-12-09; this plan records its `web-account-settings` scope.                                     |
| Target environment        | `PASS`     | Manual profile, avatar, password, session revocation and expiry-handoff checks passed on the local target environment on 2026-12-16; integrated browser and accessibility checks remain pending. |

`INTEGRATION` acceptance revision 1 is recorded on 2026-12-16 for the manually verified account-settings scope. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending; this plan does not claim platform-wide integration acceptance.

## Client Model and Wire Mapping

| Operation                 | Wire                                                                 | Client result / behavior                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Load profile              | `GET /api/v1/users/me`                                                | `200` parses required `email`, `fullName` and `role` in `{STUDENT, ORGANIZER, STAFF}` plus optional `phoneNumber` and `avatarUrl`. `401` maps to `SESSION_EXPIRED`; `422` maps to `VALIDATION`; other statuses, non-responses or malformed payloads map to `UNAVAILABLE`.                                                                              |
| Update profile            | `PATCH /api/v1/users/me` with `{ fullName, phoneNumber }`             | Sends only mutable profile fields. Response and failure mapping match profile load, including `SESSION_EXPIRED` on `401` and `VALIDATION` on `422`.                                                                                                                                                                                                       |
| Upload/replace avatar     | `POST /api/v1/users/me/avatar` with multipart field `file`            | Sends the selected `File` as `multipart/form-data`; response and failure mapping match profile load. The previous blob-URL runtime mock is no longer used in the HTTP path.                                                                                                                                                                              |
| Change password           | `POST /api/v1/users/me/password` with `{ currentPassword, newPassword }` | Uses the authorized API with refresh/replay opt-out for this mutation. `200` succeeds and clears password drafts. `422` maps to `WRONG_CURRENT_PASSWORD`; `401` maps to `SESSION_EXPIRED`; other statuses or non-responses map to `UNAVAILABLE`.                                                                                                      |
| List active sessions      | `GET /api/v1/auth/sessions?size=N[&cursor=C]`                         | `size` defaults to 20 and is capped at 100. `200` parses `data.items` and `data.cursor`; `id` and `createdAt` are required, while missing `deviceInfo`/`ipAddress` fall back to `Unknown device`/`Unknown IP`, and `isCurrentSession === true` marks the current session. `401` maps to `SESSION_EXPIRED`; other statuses or non-responses map to `UNAVAILABLE`. |
| Revoke one session        | `DELETE /api/v1/auth/sessions/{encodedId}`                            | `204` returns `{ revokedCurrent: sessionId === currentSessionId }`; `currentSessionId` is read from the access token `sid` claim. `404` returns `{ revokedCurrent: false }` for already-revoked/not-found sessions; `401` maps to `SESSION_EXPIRED`; other failures map to `UNAVAILABLE`.                                                              |
| Revoke all other sessions | `DELETE /api/v1/auth/sessions`                                        | `204` succeeds while preserving the caller's current session; `401` maps to `SESSION_EXPIRED`; other statuses or non-responses map to `UNAVAILABLE`.                                                                                                                                                                                                    |

The owned `AccountSettingsService` contract stays unchanged; wire types and response parsing remain private to `features/identity/data/http/`.

## Adapter Boundaries and Target Environment

### Ownership

- `features/identity/model/` owns unchanged profile, password and session validation/state.
- `features/identity/services/` owns the operation contract; no wire type crosses this boundary.
- `features/identity/data/http/` owns `settingsService.ts`, private parsing/mappers and shared transport/session adapters.
- `app/config/` owns validated public runtime configuration.
- `shared/transport/` owns generic HTTP envelope/problem handling and must not import features or app.
- `app/services/AccessServices.tsx` and `app/routes/` own adapter selection, composition and session-expiry navigation.

### Adapter files

| File                                                          | Responsibility                                                                                                                                  |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/config/runtime.ts`                          | Read and validate the single public `VITE_API_BASE_URL`; fail fast when missing or invalid.                                                     |
| `apps/web/src/shared/transport/http.ts`                       | Fetch wrapper for GET/POST/PATCH/DELETE/multipart, timeout/abort, envelope/problem parsing, correlation ID and rate-limit hints; no auto-retry. |
| `apps/web/src/features/identity/data/http/api.ts`             | Bearer auth, single-flight refresh on the first `401`, replay of only the triggering request, and `retryOn401: false` for password change.       |
| `apps/web/src/features/identity/data/http/sessionStore.ts`    | Session-only token/identity persistence and logout lock.                                                                                        |
| `apps/web/src/features/identity/data/http/settingsService.ts` | Implements profile, avatar, password change, session listing and revocation, including `sid`-based current-session detection and error mapping. |
| `apps/web/src/app/services/composition.ts`                    | Compose the real IAM services; keep the deterministic mock factory for tests and `DEV` review tools.                                            |
| `apps/web/src/app/services/AccessServices.tsx`                | Select the real composition in runtime and the mock composition only in `test` mode; keep the mock reference for `ReviewTools`.                 |
| `apps/web/.env.example`                                       | Document `VITE_API_BASE_URL=http://localhost`; copied to an ignored `.env` for local runs.                                                     |

### Environment and isolation

- Target base URL: `http://localhost` (Nginx in Docker, host port 80); do not hardcode `8080`.
- `VITE_API_BASE_URL` is the only runtime setting; no adapter flag exists.
- Copy `apps/web/.env.example` to ignored `apps/web/.env` for local runs. Never commit credentials, tokens or environment files.
- Runtime composition is always HTTP. The deterministic mock composition is selected only under Vitest's `test` mode and powers `DEV` review controls; it never reaches the production runtime.
- CI and existing regression suites must not require a backend.
- The account-settings panel consumes the injected settings service from the controller rather than a module-level mock singleton.

## Ordered Tasks and Dependencies

### WASI-T01 - Shared Runtime, Transport and Authorized API Prerequisites

- **Depends on:** Approved integration plan and contracts.
- **File scope:** Shared runtime config, transport, authorized API and session-store foundation already recorded by the [web-access plan](../web-access/integration-plan.md).
- **Acceptance:** Settings calls use the single base-URL runtime, non-retrying transport, bearer/refresh-once authorized API and session store without adding a settings-specific runtime flag.
- **Checks:** Existing runtime, transport, API and session-store adapter tests; `npm run verify`.
- **Trace:** WAS-01 through WAS-07; AC-001 through AC-007.

### WASI-T02 - Profile, Avatar, Password and Session HTTP Adapter

- **Depends on:** WASI-T01.
- **File scope:** `features/identity/data/http/settingsService.ts`, matching tests.
- **Acceptance:** Profile load/update, multipart avatar upload, password change, cursor session listing and single/bulk revocation follow the mappings above; password change opts out of automatic replay; secrets and tokens never enter URLs, logs or persistent storage beyond the session store; mutations are never replayed automatically.
- **Checks:** `settingsService.test.ts` and typecheck.
- **Trace:** WAS-01 through WAS-07; AC-001 through AC-007.

### WASI-T03 - Composition and Session-Expiry Handoff

- **Depends on:** WASI-T02.
- **File scope:** `app/services/composition.ts`, `app/services/AccessServices.tsx`, settings controller/route wiring and related tests.
- **Acceptance:** Runtime composition injects the HTTP settings adapter; `401` after a failed refresh produces `SESSION_EXPIRED`, clears local state and returns to `/login?next=/account/settings`; `DEV` review controls stay outside the production runtime.
- **Checks:** Composition tests, session-expiry handoff tests and existing settings regressions.

### WASI-T04 - Verification and Acceptance Preparation

- **Depends on:** WASI-T03 and a healthy target environment.
- **Acceptance:** Automated adapter/model/component checks and `npm run verify` are recorded; manual target-profile updates, avatar upload, password change, single/bulk revocation and session-expiry handoff passed on 2026-12-16 and human acceptance revision 1 is recorded in [verification](verification.md#human-integration-verification-and-acceptance-2026-12-16).
- **Checks:** `npm run verify`, target-environment manual scenarios and recorded `NOT RUN` items.

## Error, Authentication, Retry and State Behavior

- All settings operations require the authenticated session. A `401` that cannot be refreshed produces `SESSION_EXPIRED`, clears local state and redirects to `/login?next=/account/settings`.
- Only the request that triggered a single-flight refresh is replayed; password change opts out of automatic replay.
- Mutations are never automatically retried. A timeout or lost response maps to `UNAVAILABLE`, never success.
- `429`/retry restrictions respect contract hints; repeat actions stay disabled while blocked.
- `5xx` and malformed success bodies are recoverable outcomes, not success.
- Bind asynchronous results to the active authenticated session; discard stale responses after sign-out or session expiry.
- Passwords, avatar blobs and tokens never enter URLs, analytics, logs or persistent storage beyond the approved session store; sensitive drafts clear on success or navigation away.
- A confirmed avatar upload updates the controller identity (`avatarUrl`), so the header account control, settings sidebar and form all show the new avatar; profile restore merges the stored avatar the same way. Read-only fields and disabled danger actions show a not-allowed cursor.
- Revoking a remote or bulk-other session preserves the current session; revoking the current session signs out and returns to `/login`.
- Remove at most one session per page as returned by the cursor contract; do not invent an endpoint or pagination behavior.

## Verification Matrix

| Scenario                  | Unit / Component                                                             | Contract                                              | Browser / Target                                                        | Human                                  | Pending Dependencies / Status             |
| ------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------- |
| Settings HTTP adapter     | `settingsService.test.ts` - 7 tests                                          | Profile, PATCH, multipart avatar, password, sessions, single/bulk revoke | Adapter-only checks                                                     | -                                      | `PASS`                                    |
| Session-expiry handoff    | `invariants.test.ts`                                                         | `expireSession` clears service/session and reports expiry | Service/model boundary                                                  | -                                      | `PASS`                                    |
| Full web checks           | `npm run verify`                                                             | Lint, typecheck, Vitest suite and production build    | `apps/web`                                                              | -                                      | `PASS`                                    |
| Target settings journeys  | Manual verification                                                          | Real profile/avatar/password/session calls            | Local target environment `http://localhost`                             | User manual test                       | `PASS` (manual, 2026-12-16)               |
| Browser journeys          | Existing MOCK coverage retained                                              | WAS-01 through WAS-07                                 | Integrated automated browser run                                        | Pending                                | `NOT RUN` per the agreed unit-only policy |
| Human acceptance          | [Human INTEGRATION Verification and Acceptance](verification.md#human-integration-verification-and-acceptance-2026-12-16) | Profile/avatar/password/session revocation and expiry | Target environment plus visual/copy review                              | User confirmed finalized         | `ACCEPTED` revision 1 on 2026-12-16       |

## Contract Gaps and Approval-Sensitive Changes

- Current-session revocation compares the deleted session id with the access-token `sid` claim because the revoke response does not include a current-session flag; listed sessions still consume `isCurrentSession`. No blocking contract gap remains in the adapter scope.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.
- Manual target-environment verification and human acceptance completed on 2026-12-16; integrated browser, accessibility and deployment checks remain pending rather than implied by unit checks.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted mock evidence; integration never replaces mock acceptance.
- Automated adapter and component checks are recorded in [verification](verification.md); human `INTEGRATION` acceptance revision 1 on 2026-12-16 is scoped to the manually verified profile, avatar, password-change and active-session behavior (see [acceptance record](verification.md#human-integration-verification-and-acceptance-2026-12-16)).
- Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending for this capability.
- Acceptance of a sibling capability does not cover this one; each capability records its own decision.
- Remaining verification must be recorded in `verification.md` with mode, revision, command/action, target and result. Required pending checks stay `NOT RUN` or `VERIFICATION_PENDING`; never report an unrun check as passing.
