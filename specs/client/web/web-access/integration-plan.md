# Integration Plan: web-access

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-11-16 for implementation `72d1160`; see [verification](verification.md#human-mock-acceptance-2026-11-16)<br>
> **Contract Sources:** [`authentication-and-session-management`](../../../../contracts/http/features/authentication-and-session-management.md) and [`password-reset`](../../../../contracts/http/features/password-reset.md) (temporary-password replacement), both `APPROVED`<br>
> **Approval:** Human approved the complete web IAM integration scope on `feat/web-student-onboarding-integration` on 2026-12-09; this capability plan records the `web-access` portion. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the access and session surface of IAM for `web-access`:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/password/temporary`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- Session storage, restore, expiry and cross-tab boundaries.

Out of scope:

- `web-student-onboarding`, `web-account-recovery` and `web-account-settings`; each has its own integration plan.
- Backend/worker/infrastructure implementation, deployment, OAuth/SSO/MFA, role switching and UI redesign.
- Automated browser journeys, real 200% zoom, screen-reader certification and production deployment; target checks are manual and pending items remain `NOT RUN`.

Related IAM plans: [web-student-onboarding](../web-student-onboarding/integration-plan.md), [web-account-recovery](../web-account-recovery/integration-plan.md), [web-account-settings](../web-account-settings/integration-plan.md).

### Readiness

| Prerequisite                 | State     | Evidence / blocker                                                                                                                   |
| ---------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Mock acceptance              | `PASS`    | `web-access` MOCK acceptance revision 1 on 2026-11-16; see [verification](verification.md#human-mock-acceptance-2026-11-16).          |
| Approved contracts           | `PASS`    | `authentication-and-session-management` and `password-reset` (temporary password) are `APPROVED`.                                    |
| Integration plan approval    | `PASS`    | Full-IAM web integration scope authorized on 2026-12-09; this plan records its `web-access` scope.                                   |
| Target environment           | `PARTIAL` | `http://localhost` login and temporary-password flows passed manual verification on 2026-12-15. Session-lifecycle checks remain pending. |

The login and temporary-password slice is accepted at revision 1 on 2026-12-15. Session-lifecycle, integrated browser, accessibility and deployment checks remain pending; this plan does not claim full `web-access` integration acceptance.

## Client Model and Wire Mapping

| Operation                 | Wire                                                                   | Client result / behavior                                                                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login                     | `POST /api/v1/auth/login` with `{ email, password }`                   | `200` parses the auth payload and stores access/refresh tokens plus the public identity. `403` with `urn:unihub:error:temporary-password` enters the temporary-password state. `401`/`422` map to `invalid`, other `403` to `disabled`, `429` to `rate` with retry hints, and other failures to `unavailable`. |
| Replace temporary password| `POST /api/v1/auth/password/temporary` with `{ email, currentPassword, newPassword }` | `200` parses and stores the real session and clears the temporary state. `400` maps to `notTemporary`, `401`/`422` to `invalid`, `429` to `rate`; timeout, network or an unreadable success body maps to `unknownPassword`. |
| Refresh / restore         | `POST /api/v1/auth/refresh`                                            | A single-flight refresh runs on the first authenticated `401`. A rejected refresh (`401`) clears the local session; an unavailable refresh keeps it and reports `restore-unavailable` instead of silently signing out. |
| Logout                    | `POST /api/v1/auth/logout` with `{ refreshToken }`                     | `200`/`204`/`401` clear the local session. An unreachable or lost response keeps the local lock and reports `logout-unconfirmed`/unavailable rather than claiming success. A rotated refresh token is handled for a `401` logout response. |

The client keeps `IdentityService` as the owned abstraction; wire types remain private to `features/identity/data/http/`.

## Adapter Boundaries and Target Environment

### Ownership

- `features/identity/model/` owns unchanged validation and session state.
- `features/identity/services/` owns operation contracts; no wire type crosses this boundary.
- `features/identity/data/http/` owns the HTTP adapters, private DTO/mappers and `SessionStore`.
- `app/config/` owns validated public runtime configuration.
- `shared/transport/` owns generic HTTP envelope/problem handling and must not import features or app.
- `app/services/AccessServices.tsx` owns adapter selection and composition.

### Adapter files

| File                                                               | Responsibility                                                                                                                                      |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/config/runtime.ts`                               | Read and validate the single public `VITE_API_BASE_URL`; fail fast when missing or invalid.                                                         |
| `apps/web/src/shared/transport/http.ts`                            | Fetch wrapper for GET/POST/PATCH/DELETE/multipart, timeout/abort, envelope/problem parsing, correlation ID and rate-limit hints; never auto-retries. |
| `apps/web/src/features/identity/data/http/sessionStore.ts`         | Persist only access/refresh tokens and the public identity in session storage; hold the logout lock flag.                                           |
| `apps/web/src/features/identity/data/http/api.ts`                  | Attach bearer auth, run single-flight refresh on the first `401`, replay only the triggering request, and support `retryOn401: false` for password change. |
| `apps/web/src/features/identity/data/http/identityService.ts`      | Implement login, temporary-password replacement, restore and logout over the shared transport.                                                      |
| `apps/web/src/app/services/composition.ts`                         | Compose the real IAM services; keep the deterministic mock factory for tests and `DEV` review tools.                                               |
| `apps/web/src/app/services/AccessServices.tsx`                     | Select the real composition in runtime and the mock composition only in `test` mode; keep the mock reference for `ReviewTools`.                     |
| `apps/web/.env.example`                                            | Document `VITE_API_BASE_URL=http://localhost`; copied to an ignored `.env` for local runs.                                                           |

### Environment and isolation

- Target base URL: `http://localhost` (Nginx in Docker, host port 80); do not hardcode `8080`.
- `VITE_API_BASE_URL` is the only runtime setting; no adapter flag exists.
- Copy `apps/web/.env.example` to ignored `apps/web/.env` for local runs. Never commit credentials, tokens or environment files.
- CORS covers `http://localhost:[*]`; confirm the production-preview origin only when that check is run.
- OTP retrieval for local testing uses Mailpit at `http://localhost:8025` when workers run, the backend development OTP log, or a read-only database query; these are test aids only.
- Runtime composition is always HTTP. The deterministic mock composition is selected only under Vitest's `test` mode and powers `DEV` review controls; it never reaches the production runtime.
- CI and existing regression suites must not require a backend.

## Ordered Tasks and Dependencies

### WAI-T01 — Shared Runtime and Transport Foundation

- **Depends on:** Approved integration plan and contracts.
- **File scope:** `app/config/runtime.ts`, `shared/transport/http.ts`, matching tests.
- **Acceptance:** A valid absolute `http(s)` base URL is accepted and normalized; missing, blank, non-http or invalid values fail fast. Transport returns typed results for success, problem details, malformed envelopes, timeout/abort and network failure; it never retries a mutation by itself.
- **Checks:** Vitest unit tests for config and transport; `npm run verify`.
- **Trace:** AC-005, AC-009; WEB-UI-011.

### WAI-T02 — Session Store and Authorized API

- **Depends on:** WAI-T01.
- **File scope:** `data/http/sessionStore.ts`, `data/http/api.ts`, matching tests.
- **Acceptance:** Only access/refresh tokens and the public identity persist, in session storage. Authenticated calls attach `Authorization: Bearer`; the first authenticated `401` triggers one single-flight refresh; only the triggering request is replayed; password change opts out of replay; refresh rejection clears the session while unavailable refresh keeps it.
- **Checks:** Adapter tests for storage, refresh races, one replay, rejection, unavailable refresh and logout-lock semantics.

### WAI-T03 — Access HTTP Adapter

- **Depends on:** WAI-T02.
- **File scope:** `data/http/identityService.ts`, `data/http/wire.ts`, matching tests.
- **Acceptance:** Login, temporary-password replacement, restore and logout preserve the accepted service contracts and map statuses as recorded above. Passwords and tokens never enter URLs, logs or persistent storage.
- **Checks:** `identityService.test.ts`, `api.test.ts` and typecheck.

### WAI-T04 — Composition and Mode Selection

- **Depends on:** WAI-T03.
- **File scope:** `app/services/composition.ts`, `app/services/AccessServices.tsx`, composition tests.
- **Acceptance:** The runtime uses HTTP only; the deterministic mock composition remains for tests and `DEV` review controls and never reaches production. No eager request is made at composition time.
- **Checks:** Composition tests and existing access regression tests.

### WAI-T05 — Verification and Acceptance Preparation

- **Depends on:** WAI-T04 and a healthy target environment.
- **Acceptance:** Automated adapter/API tests and manual target login/temporary-password checks are recorded; remaining session-lifecycle, browser, zoom, screen-reader and deployment checks remain explicitly pending. Human acceptance is recorded only after the human decision.
- **Checks:** `npm run verify`, target-environment manual scenarios and recorded `NOT RUN` items.

## Error, Authentication, Retry and State Behavior

- Never automatically replay a mutation. A timeout or lost response is `unavailable`/`unknown*`, never success.
- `429` prefers `X-RateLimit-Retry-After`, then `Retry-After`, then the contract default; repeat actions stay disabled until the hint clears.
- `5xx` and malformed success bodies are recoverable outcomes, not success.
- Bind asynchronous results to the initiating operation; a stale response must not mutate state or navigate.
- Refresh rejection clears local state; unavailable refresh preserves the pending session and surfaces `restore-unavailable`.
- Logout `200`/`204`/`401` clears local state; unreachable logout keeps the lock and reports `logout-unconfirmed`.
- Passwords and tokens never enter URLs, analytics, logs or persistent storage; only short-lived tokens and the public identity live in session storage.
- Role selection and safe `next` return intent follow the accepted access model; no new role or authorization behavior is introduced.
- The login payload carries only `organizationId`; workspace scoping uses its presence, while the organizer sidebar and mobile navigation display a temporary organization name ("Career Development Center") instead of the UUID until the contract provides a name.

## Verification Matrix

| Scenario                 | Unit / Component                                  | Contract                                            | Browser / Target                                                | Human                                  | Pending Dependencies / Status                         |
| ------------------------ | ------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------- |
| Access HTTP adapter      | `identityService.test.ts` — 12 tests              | Login, temporary password, restore, logout mappings | Adapter-only checks                                             | —                                      | `PASS`                                                |
| Authorized API           | `api.test.ts` — 5 tests                           | Bearer, refresh-once, opt-out, session clear        | Adapter-only checks                                             | —                                      | `PASS`                                                |
| Full web checks          | `npm run verify`                                  | Lint, typecheck, Vitest and production build        | apps/web                                                        | —                                      | `PASS`                                                |
| Login + temporary password | Manual target verification                      | Login, disabled/rate-limit, temporary-password flow | Local target environment `http://localhost`                     | User reported every case passed         | `ACCEPTED` revision 1 on 2026-12-15 for this slice |
| Session lifecycle        | Adapter/API unit coverage                         | Restore, refresh expiry, logout, lock behavior      | Reload/new tab, expired token, unavailable restore/logout, tabs and deep links | Pending                  | `NOT RUN` target checks                               |
| Browser journeys         | Existing MOCK Playwright coverage preserved       | Role login, reload, expiry, logout                  | Integrated automated browser run                                | Pending                                | `NOT RUN` per the agreed unit-only policy             |
| Accessibility/deployment | Existing MOCK accessibility evidence retained     | 200% zoom, screen reader, production deployment     | Real browser and deployment target                              | Pending                                | `NOT RUN`                                             |

## Contract Gaps and Approval-Sensitive Changes

- The earlier full-IAM integration scope resolved the sign-in gap by integrating login, refresh, logout, temporary-password replacement and session restore on the same branch. The `web-access` scope is now recorded in this capability plan; onboarding, recovery and settings have separate plans.
- The selected credential persistence model is session storage for short-lived tokens and public identity; cookies/CSRF, cross-tab synchronization and session-lifecycle verification remain documented boundaries rather than invented contract behavior.
- No blocking contract gap remains in the accepted login/temporary-password scope. Session-lifecycle, accessibility and deployment checks remain pending rather than claimed as accepted.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted mock evidence; integration never replaces mock acceptance.
- The human `INTEGRATION` acceptance revision 1 on 2026-12-15 is scoped to login and temporary-password behavior; see [verification](verification.md#human-integration-verification-and-acceptance-2026-12-15).
- Remaining verification must be recorded in `verification.md` with mode, revision, command/action, target and result. Required pending checks stay `NOT RUN` or `VERIFICATION_PENDING`; never report an unrun check as passing.
