# Integration Plan: web-free-registration

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-07 (Web / `MOCK`) on `feat/web-free-registration` (`f0b9ce7`); see [specification](SPEC.md) and [verification](verification.md)<br>
> **Contract Source:** [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED` 2026-10-13) together with the additive paid branch and `POST /api/v1/payments/webhook` in [`paid-workshop-registration`](../../../../contracts/http/features/paid-workshop-registration.md) (`APPROVED`, last revised 2026-10-15)<br>
> **Approval:** Human approved this integration plan revision 1 on 2026-12-16 on branch `feat/web-registration-payments-integration`, including the mapping approaches recorded below. Open decisions explicitly marked in the plan are to be confirmed during implementation. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the free-registration HTTP path for `web-free-registration`:

- `POST /api/v1/registrations` with mandatory `Idempotency-Key` and body `{ workshopId }` for free (`price === 0`) workshops, returning `201 CONFIRMED` with QR fields.
- `GET /api/v1/registrations/me` and `GET /api/v1/registrations/{id}` as read-through support for active-registration detection, confirmed detail/ticket, and the shared wallet adapter from [web-ticket-wallet](../web-ticket-wallet/integration-plan.md).
- Mapping to `WalletService.registerFreeWorkshop`, `findActiveRegistrationForWorkshop`, `getRegistration` and the accepted `FreeRegistrationResult` / `RegistrationDetail` types.
- Shared registration HTTP composition and error/idempotency behavior implemented with feature 06 on the same branch.

Out of scope:

- Paid reservation/payment flow (08), cancellation (09), payment history (10) and the wallet read UI (06); each has its own plan.
- Stripe webhook processing (provider-owned) and any backend/infrastructure implementation unless separately approved through the contract/server workflow.
- Automated integrated browser journeys, real 200% zoom, screen-reader certification and deployment; pending checks remain `NOT_RUN`.

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                                                                       |
| ------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approved bundle           | `PASS`     | Spec 1, prototype 1 and task plan 1 approved 2026-12-07; MOCK acceptance revision 1 recorded 2026-12-07.                                                                                |
| Approved contract         | `PASS`     | `free-workshop-registration` is `APPROVED` and includes `POST /api/v1/registrations` with idempotency and error tables.                                                                  |
| Backend endpoint          | `PASS`     | `RegistrationController.register` exposes `POST /api/v1/registrations` in `apps/backend`.                                                                                               |
| Integration plan approval | `PASS`     | Human approved integration plan revision 1 on 2026-12-16, including the mapping approaches below.                                                                                       |
| Mapping gaps              | `OPEN`     | Client free input/dialog exposes `workshopSlug` but not `workshopId`; success result needs `advisorySeatsRemaining` and full detail fields not returned by the wire; active lookup is slug-keyed. See [Contract Gaps](#contract-gaps-and-approval-sensitive-changes). |
| Target environment        | `NOT_RUN`  | No integrated adapter has been implemented or verified against `http://localhost`.                                                                                                      |

The integration plan is approved; open mapping gaps recorded below remain to be confirmed during implementation before dependent adapter work. No adapter code has run.

## Client Model and Wire Mapping

| Operation                     | Wire                                                                                       | Client result / behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Register free workshop        | `POST /api/v1/registrations` with `Idempotency-Key: <uuid>` and `{ workshopId }`            | `201` with `{id, workshopId, studentId, status:"CONFIRMED", createdAt, qrPayload, qrSignature, qrIssuedAt}` maps to `{kind:"confirmed", registration: RegistrationDetail, advisorySeatsRemaining}`. Compose `RegistrationDetail` from the response plus the loaded workshop snapshot (slug/title/schedule/timezone/location) and `priceAtRegistration: 0`. Approved advisory-seat mapping: refresh/recompute from public workshop detail (or use the approved client snapshot decrement); never fabricate a server count. |
| Idempotency and retry         | Same `Idempotency-Key` on retry of the same logical attempt                                | `Idempotency-Key` comes from the existing stable key in `FreeRegistrationInput`; the adapter sends it verbatim and never generates a new key on retry. A repeated key receives the cached `201`; an in-flight key maps to `409` with `Retry-After` handling.                                                                                                                                                                                                                |
| Active registration detection | `GET /api/v1/registrations/me` (proposed match by `workshopId`)                            | The current client call is `findActiveRegistrationForWorkshop(studentId, workshopSlug)`; the wire only identifies workshops by `workshopId`. Approved resolution: pass `workshopId` from discovery through `FreeRegistrationWorkshopInfo`/dialog input, filter active `PENDING`/`CONFIRMED` records by `workshopId`, and return the matching `RegistrationDetail` or `null`.                                                                        |
| Detail / ticket after success | `GET /api/v1/registrations/{id}`                                                           | Supports reload/direct `/tickets/:id` using the wallet mapping; no QR data for non-confirmed states. Missing `slug`/`timezone` and price snapshot need the wallet-level resolution recorded in [web-ticket-wallet](../web-ticket-wallet/integration-plan.md#contract-gaps-and-approval-sensitive-changes).                                                                                                                                                                          |

Free-branch failure mapping (using RFC 7807 `detail`/`validationErrors` and headers):

| Wire outcome                                                       | Client result                                                                                                  |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `409` `detail` indicates idempotency request in progress           | `{kind:"unavailable"}` with retry-after guidance or approved in-flight handling; must not report success.      |
| `409` `detail` indicates already registered                        | `{kind:"already-registered", existingRegistrationId}`; resolve existing id via approved active lookup.        |
| `409` `detail` indicates no seats remaining                        | `{kind:"capacity-full"}`.                                                                                     |
| `422` indicates schedule overlap                                   | `{kind:"schedule-overlap"}` (include conflicting title only if wire provides it).                              |
| `422` indicates workshop not published / already started           | `{kind:"not-eligible", reason:"not-published" | "already-started"}`.                                          |
| `422` for paid-workshop-not-free (provider may retain it)          | `{kind:"not-eligible", reason:"paid-workshop"}`.                                                              |
| `404` no published workshop                                        | `{kind:"not-eligible", reason:"not-published"}` or an approved equivalent; do not invent a registration.       |
| `403` non-student / unlinked student                               | `{kind:"not-eligible", reason:"forbidden"}`.                                                                  |
| `429` with `X-RateLimit-Retry-After` / `Retry-After`               | `{kind:"rate-limited", retryAfterSeconds}`.                                                                    |
| `422` validation/idempotency/workshopId errors                     | `{kind:"unavailable"}` or mapped `not-eligible`/`schedule-overlap` when the condition is unambiguous.          |
| `401` after refresh failure                                        | `{kind:"session-expired"}` and sign-in return to `/workshops/<slug>`.                                          |
| `503`/`500`/timeout/network                                        | `{kind:"unavailable"}`; network-offline maps to `{kind:"offline"}` when observable.                            |
| Malformed success body / missing required fields                   | `{kind:"unavailable"}`; never fabricate confirmed/ticket data.                                                 |

## Adapter Boundaries and Target Environment

### Ownership

- `features/registrations/model/freeRegistration.ts` owns input/result unions and stable idempotency key; unchanged except approved input additions such as `workshopId`.
- `features/registrations/services/contract.ts` owns `WalletService`; no wire type crosses it.
- `features/registrations/data/http/` owns private DTO parsing, error classification and mapping for `registerFreeWorkshop` and active lookup.
- `features/registrations/ui/FreeRegistrationAction.tsx` / `FreeRegistrationDialog.tsx` and `app/routes/AppRoutes.tsx` pass workshop identity (`workshopId`, slug, snapshot) to the service; only approved interface adjustments are allowed.
- `app/review/scenarioWiring.ts` selects HTTP in runtime and mock only in `test` mode; DEV review listeners apply to mock only.
- Shared transport/authorized API/session store come from the accepted IAM foundation; no feature imports another feature's internals.

### Environment and isolation

- Target base URL: `http://localhost` via validated `VITE_API_BASE_URL`; never hardcode `8080`.
- Bearer JWT via the shared authorized API; `401` refresh is single-flight and only the triggering read/request may replay. Mutations never auto-retry; retry is user-initiated and reuses the stable key where allowed.
- Tokens live only in the session store; no secrets, QR payload/signature or idempotency keys in URLs/logs/durable storage beyond approved memory scope.
- CI and existing regression suites must not require a backend; deterministic mock scenarios remain for tests and review.

## Ordered Tasks and Dependencies

### WFRI-T01 - Shared Registration HTTP Foundation and Test Seam

- **Depends on:** Approved integration plans, contracts and the shared foundation task `WTI-T01` from [web-ticket-wallet](../web-ticket-wallet/integration-plan.md).
- **File scope:** Shared registration HTTP composition, `app/review/scenarioWiring.ts`, private wire/error helpers and tests.
- **Acceptance:** Free-registration adapter uses the shared transport/authorized API/session store and base URL; mock remains selected only in `test` mode; no duplicate auth/session implementation.
- **Checks:** Adapter composition tests, typecheck and mock regressions.

### WFRI-T02 - Free Registration Mutation Adapter

- **Depends on:** WFRI-T01 and approved mapping decisions.
- **File scope:** `features/registrations/data/http/` free-registration mapping/service, `features/registrations/data/http/*.test.ts`.
- **Acceptance:** `registerFreeWorkshop` sends `workshopId` and verbatim `Idempotency-Key`; maps `201` to complete `RegistrationDetail` with QR ticket and approved advisory-seat handling; implements the documented `409`/`422`/`403`/`404`/`429`/`401`/`503`/malformed failure mapping; never turns failure into success or auto-retries a mutation.
- **Checks:** `walletService.test.ts` or dedicated HTTP test covering success mapping, all error sub-conditions, idempotency replay, session expiry, offline and malformed responses.

### WFRI-T03 - Workshop Identity and Active Lookup Integration

- **Depends on:** WFRI-T02 and the approved active-lookup/key decision shared with feature 06.
- **File scope:** `features/registrations/ui/FreeRegistrationAction.tsx`, `FreeRegistrationDialog.tsx`, `app/routes/AppRoutes.tsx` (pass `workshopId`), `services/contract.ts` if approved, tests.
- **Acceptance:** The free action/dialog passes the real `workshopId` to registration while retaining slug/snapshot for display; active-registration detection uses the approved wire identifier and shows the existing pending/confirmed states; the confirmed callback updates the wallet/workshop state from canonical server data.
- **Checks:** Component tests for free action/dialog and active lookup; runtime composition tests; production build.

### WFRI-T04 - Verification and Acceptance Preparation

- **Depends on:** WFRI-T03 and a healthy target environment with a published free workshop.
- **File scope:** `specs/client/web/web-free-registration/verification.md`, review notes as needed.
- **Acceptance:** Automated adapter/component checks and `npm run verify` recorded; existing MOCK Playwright regression status recorded (port conflict remains pending unless resolved); target-environment manual checks and human acceptance recorded separately; unrun checks stay `NOT_RUN`.
- **Checks:** `npm run verify`, `npm run test:e2e` where feasible, target manual scenarios.

## Error, Authentication, Retry and State Behavior

- Only authenticated `STUDENT` users may register; `401` after failed refresh produces `session-expired` and returns to `/login?next=/workshops/<slug>`. `403` maps to not-eligible forbidden.
- One UUIDv4 `idempotencyKey` per logical dialog attempt is generated by the existing model and reused on transient retries; closing/reopening starts a fresh key. The transport never retries the POST itself; a timeout/lost response is not success.
- `429` respects retry-after hints; duplicate confirmation remains blocked while in flight. `409` sub-conditions are separated by problem `detail` (in-flight vs already registered vs capacity full); if the provider wording cannot be safely classified, default to a non-success retryable outcome rather than fabricate a specific state.
- Success/QR data stays only in the active view/detail; no ticket material is persisted or logged. Late responses remain ignored by existing request/sequence guards.
- Accepted MOCK scenarios and evidence remain unchanged; integration never replaces mock acceptance.

## Verification Matrix

| Scenario                  | Unit / Component                                                       | Contract                                                              | Browser / Target                                       | Human                   | Pending Dependencies / Status                          |
| ------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------- | ------------------------------------------------------ |
| Free registration adapter | `walletService.test.ts` / HTTP adapter tests (success, QR, idempotency)| `POST /registrations`, `Idempotency-Key`, `201 CONFIRMED`             | Adapter-only checks                                    | -                       | `NOT_RUN` until plan approval                          |
| Error classification      | Adapter tests for `409` sub-conditions, `422`, `403`, `404`, `429`     | Problem `detail`, retry-after headers                                 | Component error states                                 | -                       | `NOT_RUN`                                              |
| Session/offline/retry     | Authorized API/session tests + adapter tests                           | Refresh once, `SESSION_EXPIRED`, stable key retry, no auto-retry      | Existing MOCK sign-in-return journeys retained         | -                       | `NOT_RUN`                                              |
| Active lookup/workshop id | Component/action tests and composition tests                           | `workshopId` carried from discovery; approved lookup identifier       | Vitest `test` mode composition                         | -                       | `NOT_RUN`                                              |
| Mock regressions          | Existing registrations model/service/component suites                  | MOCK behavior unchanged                                               | Vitest `test` mode                                     | -                       | `NOT_RUN`                                              |
| Full web checks           | `npm run verify`                                                       | Lint, typecheck, Vitest suite and production build                    | `apps/web`                                             | -                       | `NOT_RUN`                                              |
| Browser regressions       | Existing free-registration Playwright suite                            | MOCK journeys unchanged                                               | Playwright test server                                 | -                       | `NOT_RUN` (MOCK E2E previously pending port conflict)  |
| Target free journey       | Manual verification                                                    | Real free registration against `http://localhost`                      | Local target environment                               | User manual test        | `NOT_RUN`                                              |
| Human acceptance          | [Verification](verification.md)                                        | Integration scope                                                     | Target environment plus visual/copy review             | Pending human decision  | `NOT_RUN`                                              |

## Contract Gaps and Approval-Sensitive Changes

- **`workshopId` not in free client input:** the dialog/action currently receive `slug`, title, schedule, timezone, location, price and seats but not `workshopId`; the contract requires `{ workshopId }`. Approve passing discovery's `workshopId` through the action/dialog and updating `FreeRegistrationInput`/`FreeRegistrationWorkshopInfo` as needed.
- **`advisorySeatsRemaining` absent from `POST` response:** the accepted client result and UI expect an updated advisory seat count. This plan uses refreshing public workshop detail or the approved client snapshot update; no server count is fabricated. The preferred behavior is to be confirmed during implementation.
- **Full `RegistrationDetail` fields absent from `201`:** response lacks workshop title/schedule/timezone/location/slug and price fields. Compose from the loaded workshop snapshot, and reconcile with the wallet mapping gaps (`slug`, `timezone`, price snapshot) recorded in [web-ticket-wallet](../web-ticket-wallet/integration-plan.md#contract-gaps-and-approval-sensitive-changes).
- **Active lookup keyed by slug:** `findActiveRegistrationForWorkshop(studentId, workshopSlug)` versus wire `workshopId`; approve the same resolution as feature 06.
- **409/422 sub-condition classification:** contract distinguishes sub-conditions via free-text `detail`/`validationErrors`; the adapter must classify defensively and treat ambiguous responses as non-success.
- **Contract change boundary:** if additive provider fields (e.g., workshop metadata on registration responses or advisory seats) are preferred, they require the owning the contract workflow and explicit backend scope approval; this plan does not edit contracts or backend.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted MOCK evidence from [verification](verification.md); integration never replaces mock acceptance.
- This integration plan revision 1 was approved by human on 2026-12-16; no adapter code or integration checks have been run yet.
- After implementation, automated adapter/component checks and `npm run verify` results must be recorded in the `INTEGRATION` section of [verification](verification.md) with command, target and actual result.
- Target-environment verification and human `INTEGRATION` acceptance are separate explicit decisions; integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending until supplied.
- Acceptance of a sibling capability does not cover this capability.
