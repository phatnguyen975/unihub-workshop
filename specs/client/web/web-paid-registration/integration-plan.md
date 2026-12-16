# Integration Plan: web-paid-registration

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `NOT RECORDED` — no human MOCK acceptance line exists in the delivery catalog and no capability `verification.md` was authored at delivery; the historical catalog entry records `DONE / VERIFIED` and tasks `WPR-T01`–`WPR-T05` are checked. Readiness for integration remains blocked on human confirmation of MOCK verification/acceptance. See [verification](verification.md).<br>
> **Contract Sources:** [`paid-workshop-registration`](../../../../contracts/http/features/paid-workshop-registration.md) (`APPROVED`, last revised 2026-10-15) and [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED` 2026-10-13) for the shared `POST /api/v1/registrations` endpoint<br>
> **Approval:** Human approved this integration plan revision 1 on 2026-12-16 on branch `feat/web-registration-payments-integration`, including the mapping approaches recorded below. The payment-capture/pending-resume product decision and MOCK acceptance confirmation remain open as recorded in the readiness table. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the paid-registration HTTP path for `web-paid-registration`:

- `POST /api/v1/registrations` with mandatory `Idempotency-Key` and `{ workshopId }` for paid (`price > 0`) workshops, returning `201 PENDING` with `{ id, workshopId, studentId, status, priceAtRegistration, currency, paymentClientSecret, createdAt }`.
- Client-side payment completion using the returned `paymentClientSecret` (Stripe.js/SDK) followed by canonical status reads via `GET /api/v1/registrations/{id}` (`PENDING` → `CONFIRMED` with QR after the provider webhook, or `FAILED`), plus `GET /api/v1/registrations/me` for active-registration detection/resume.
- `POST /api/v1/payments/webhook` is provider-owned server-to-server; the web client never calls it and never confirms a payment locally.
- Mapping to `WalletService.reservePaidWorkshop`, `payReservation` (integrated payment action), `getRegistration` and `findActiveRegistrationForWorkshop`, and to `PaidReservationResult` / `PaymentAttemptResult`.

Out of scope:

- `web-free-registration` (07), wallet read UI (06), cancellation/refund (09) and payment history (10); each has its own plan on the same branch.
- Backend/webhook/Stripe account provisioning and secrets; only the public web publishable configuration and approved client capture surface are in web scope if authorized.
- Automated integrated browser journeys, real payments with live charges, real 200% zoom, screen-reader certification and deployment; pending checks remain `NOT_RUN`. Live payment/irreversible external effects require explicit environment/scenario authorization.

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                                                                                                                              |
| ------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mock verification/accept. | `PENDING`  | Catalog has no MOCK acceptance entry and no `verification.md` was recorded; checked tasks and implementation commits exist. Human must confirm MOCK verification/acceptance or the gap remains `WAITING_MOCK_ACCEPTANCE`.                    |
| Approved contracts        | `PASS`     | Paid-registration contract (and shared free contract) are `APPROVED`; backend paid paths, webhook controller and payment DTOs exist.                                                                                                           |
| Integration plan approval | `PASS`     | Human approved integration plan revision 1 on 2026-12-16, including the mapping approaches below; the payment-capture/pending-resume product decision remains open.                                                                           |
| Product/UI decision       | `OPEN`     | The approved MOCK UI has no card fields (D-02). Real payment completion requires an approved Stripe payment surface/redirect and public publishable key configuration; this is an approval-sensitive UI/config change. See [Contract Gaps](#contract-gaps-and-approval-sensitive-changes). |
| Mapping gaps              | `OPEN`     | No endpoint returns `paymentClientSecret` when resuming a pending reservation after losing the in-memory handle; registration detail lacks price snapshot/currency and workshop metadata; advisory seats absent. See below.                         |
| Target environment        | `NOT_RUN`  | No integrated adapter has been implemented or verified against `http://localhost`.                                                                                                                                                            |

Readiness is `WAITING_MOCK_ACCEPTANCE`; the integration plan is approved, while the payment-capture and pending-resume decisions still block dependent adapter/UI implementation.

## Client Model and Wire Mapping

| Operation                  | Wire                                                                                              | Client result / behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reserve paid seat          | `POST /api/v1/registrations` with `Idempotency-Key: <uuid>` and `{ workshopId }`                  | `201` paid branch returns `PENDING` `{id, workshopId, studentId, status, priceAtRegistration, currency, paymentClientSecret, createdAt}`. Map to `{kind:"reserved", reservation: PaidReservation}` with `paymentHandle` carrying the client secret in memory only (never persisted/logged/URL); derive `workshopSlug` from the loaded workshop snapshot. Keep the idempotency key for transient retries; never auto-retry the POST.                                                                                 |
| Pay reservation            | Stripe.js/SDK confirmation with `paymentClientSecret` (not a REST endpoint in this contract)      | The MOCK `payReservation` simulation is replaced by an approved Stripe capture surface. A successful client confirmation is **not** a ticket: poll/read `GET /api/v1/registrations/{id}` until canonical `status` is `CONFIRMED` (map to `{kind:"confirmed", registration, advisorySeatsRemaining}` with QR) or `FAILED` (map to `{kind:"failed"}`). A still-`PENDING` result maps to `{kind:"pending"}`; provider/client timeout maps to `{kind:"timed-out"}`; decline/provider failure maps to `{kind:"failed"}` only when confirmed by provider error or canonical status. |
| Check canonical status     | `GET /api/v1/registrations/{id}`                                                                  | User-initiated **Check status** reads the canonical registration: `CONFIRMED` opens the success/ticket view with QR mapping; `PENDING` stays waiting; `FAILED` maps to failure/expiry with Try again. Never create a ticket from local or client-provided confirmation. `401` after refresh failure maps to `session-expired`; other failures map to `unavailable`/`offline`. |
| Active registration lookup | `GET /api/v1/registrations/me` (match by `workshopId`)                                            | Find the student's active `PENDING`/`CONFIRMED` registration for the workshop using the approved identifier. `CONFIRMED` links to `/tickets/:id`; `PENDING` resumes payment/status. Existing `findActiveRegistrationForWorkshop(studentId, workshopSlug)` needs the same approved key adjustment as feature 06.                                                                                                                               |
| Advisory seats             | Public workshop detail (`GET /api/v1/workshops/{workshopId}`) or approved snapshot update         | `POST` returns no seat count. Approved mapping: refresh advisory seats from public workshop detail after success/failure/expiry, or use the approved client snapshot behavior; never claim a server count that was not returned.                                                                                                                                            |

Reservation failure mapping (using `detail`/validation errors and headers):

| Wire outcome                                                        | Client result                                                                                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `409` idempotency key in progress                                   | `{kind:"in-flight", retryAfterSeconds}` from `Retry-After` (or approved fallback).                              |
| `409` already registered                                            | `{kind:"already-registered", registrationStatus, existingRegistrationId}`; resolve existing registration via approved active lookup. |
| `409` no seats remaining                                            | `{kind:"capacity-full"}`.                                                                                       |
| `422` schedule overlap (confirmed overlapping workshop)             | `{kind:"schedule-overlap"}` (conflicting title only if provided).                                               |
| `422` workshop not published or already started                     | `{kind:"not-eligible", reason:"not-published" | "already-started"}`.                                             |
| `403` non-student/unlinked                                          | `{kind:"not-eligible", reason:"forbidden"}`.                                                                    |
| `404` no published workshop                                         | Mapped to an approved not-eligible/unavailable outcome; never fabricate reservation.                            |
| `429` with retry-after header                                       | `{kind:"rate-limited", retryAfterSeconds}`.                                                                     |
| `401` after refresh failure                                         | `{kind:"session-expired"}` and sign-in return to `/workshops/<slug>`.                                           |
| `503`/`500`/timeout/network                                         | `{kind:"unavailable"}`; network-offline maps to `{kind:"offline"}` when observable.                             |
| Malformed success body / missing required fields                    | `{kind:"unavailable"}`; never fabricate reservation, ticket or payment confirmation.                            |

## Adapter Boundaries and Target Environment

### Ownership

- `features/registrations/model/paidRegistration.ts` owns reservation/payment input/result unions; integration may refine types only under approved plan scope.
- `features/registrations/services/contract.ts` owns `WalletService`; no wire type crosses it. `payReservation` behavior is backed by the approved payment-capture implementation, not a direct HTTP call to a nonexistent endpoint.
- `features/registrations/data/http/` owns private paid-branch DTO parsing, error mapping, active lookup and canonical detail reads; `paymentClientSecret` stays in memory only.
- Payment capture adapter (if approved) is isolated behind a private boundary in `features/registrations/` or `features/payments/` as approved; it must not leak Stripe types into UI/model contracts.
- `app/config/runtime.ts` owns validated public runtime configuration; if payment capture is approved, add only the public publishable key (`VITE_STRIPE_PUBLISHABLE_KEY` or equivalent) and never a secret key. `.env.example` documents placeholder values only.
- `app/review/scenarioWiring.ts` selects HTTP in runtime and mock only in `test` mode; DEV review controls apply to mock only.

### Environment and isolation

- Target base URL: `http://localhost` via `VITE_API_BASE_URL`; never hardcode `8080`.
- Bearer JWT via shared authorized API/session store; `401` refresh is single-flight and mutations never auto-retry. Timeout/lost response is never success.
- `paymentClientSecret` is sensitive and in-memory only; never logged, placed in URLs, analytics or persistent storage. No Stripe secret key or webhook secret in web config or artifacts.
- CI and existing regression suites must not require a backend or live Stripe calls; use deterministic fakes/test mocks for unit/component tests and explicit authorization for any live payment scenario on the target environment.

## Ordered Tasks and Dependencies

### WPRI-T01 - Shared Registration HTTP Foundation and Test Seam

- **Depends on:** Approved integration plan and contracts; shared foundation `WTI-T01` from [web-ticket-wallet](../web-ticket-wallet/integration-plan.md) and IAM authorized API/session store.
- **File scope:** shared registration HTTP composition, `app/review/scenarioWiring.ts`, private wire/error helpers and tests.
- **Acceptance:** Paid adapter uses the shared transport/authorized API/session store and base URL; mock stays selected only in `test` mode; no secret beyond session tokens is persisted.
- **Checks:** Adapter composition tests, typecheck and mock regressions.

### WPRI-T02 - Paid Reservation HTTP Adapter

- **Depends on:** WPRI-T01 and approved mapping/identifier decisions.
- **File scope:** `features/registrations/data/http/` paid reservation mapping, `walletService`/adapter tests.
- **Acceptance:** `reservePaidWorkshop` sends `workshopId` and stable idempotency key; maps `201 PENDING` to `PaidReservation` with in-memory-only `paymentHandle` from `paymentClientSecret` and locked price/currency; implements the `409`/`422`/`403`/`404`/`429`/`401`/`503`/malformed failure mapping; resolves already-registered existing id through approved active lookup; never auto-retries a mutation.
- **Checks:** HTTP adapter tests covering success mapping, sensitive-handle handling, error sub-conditions, session expiry, offline and malformed responses.

### WPRI-T03 - Approved Payment Capture and Canonical Status Reconciliation

- **Depends on:** WPRI-T02 and explicit human approval of the payment-capture UI/config decision, pending-resume resolution and Stripe environment.
- **File scope:** approved payment capture adapter/surface and dialog integration, `app/config/runtime.ts` + `.env.example` (public publishable key only if approved), related i18n/tests.
- **Acceptance:** Client completes payment only through the approved provider flow using the in-memory secret; provider success does not issue a ticket; canonical `GET /api/v1/registrations/{id}` resolves `CONFIRMED` (QR/ticket) vs `PENDING`/`FAILED`; decline/timeout/uncertain outcomes map to the approved `failed`/`pending`/`timed-out` states; session expiry returns to sign-in without auto-submitting a stale flow; no card fields or secrets are invented or logged.
- **Checks:** Component/service tests with mocked provider boundary and canonical read; no live charge required for unit checks.

### WPRI-T04 - Active Lookup, Resolution UX and Runtime Composition

- **Depends on:** WPRI-T02 and WPRI-T03 (as approved).
- **File scope:** `features/registrations/ui/PaidRegistrationAction.tsx`, `PaidRegistrationDialog.tsx`, `app/routes/AppRoutes.tsx`, `services/contract.ts` if approved, composition/tests.
- **Acceptance:** Runtime uses HTTP paid flow while `test` mode keeps mock; active pending/confirmed states resume/check per approved resolution; workshop identity and advisory seats flow as approved; DEV scenario listeners no-op for HTTP; sign-out/identity-change clears pending state/handles.
- **Checks:** Component tests for paid action/dialog/status/resume, composition tests, production build.

### WPRI-T05 - Verification and Acceptance Preparation

- **Depends on:** WPRI-T04 and a healthy target environment with a paid workshop in an authorized test payment scenario.
- **File scope:** `specs/client/web/web-paid-registration/verification.md`, review notes as needed.
- **Acceptance:** Automated adapter/component checks and `npm run verify` recorded; existing MOCK Playwright regressions recorded; target-environment manual checks and any authorized controlled test-provider verification recorded; unrun browser/accessibility/real-payment checks stay `NOT_RUN`; MOCK acceptance gap resolved by human before final integration acceptance.
- **Checks:** `npm run verify`, `npm run test:e2e` where feasible, target manual scenarios with explicit authorization.

## Error, Authentication, Retry and State Behavior

- Only authenticated `STUDENT` users may reserve/pay; `401` after refresh failure produces `session-expired` and returns to `/login?next=/workshops/<slug>`. `403` maps to not-eligible forbidden.
- One UUIDv4 idempotency key per logical reservation attempt from the existing model; transient retry reuses the key, terminal failure starts a fresh attempt. The transport never retries the POST automatically; timeout/lost response maps to non-success and user retry guidance.
- `409` in-flight uses retry-after guidance and blocks duplicate submission; `429` respects retry-after headers. `409` already-registered and `422` sub-conditions are classified defensively from problem detail; ambiguous wording must not fabricate a specific success/state.
- `paymentClientSecret` stays in memory only; closing the dialog discards it. The current contract has no way to re-obtain a secret for an existing `PENDING` reservation — resume behavior waits on the approved contract/backend decision recorded below.
- Only canonical `GET /api/v1/registrations/{id}` `CONFIRMED` with QR fields produces a ticket; `PENDING` remains a waiting state and `FAILED`/expired does not show QR/download. No local confirmation or unbounded automatic polling; status checks are user-initiated or offered as recovery per accepted spec.
- Accepted MOCK scenarios and evidence remain unchanged; integration never replaces mock acceptance.

## Verification Matrix

| Scenario                     | Unit / Component                                                          | Contract                                                              | Browser / Target                                         | Human                   | Pending Dependencies / Status                                                  |
| ---------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------ |
| Paid reservation adapter     | `walletService.test.ts` / HTTP adapter tests (success, handle, errors)    | `POST /registrations` paid branch, `Idempotency-Key`                  | Adapter-only checks                                      | -                       | `NOT_RUN` until plan approval and decisions resolved                          |
| Payment capture boundary     | Adapter/component tests with mocked provider + canonical read             | Approved Stripe flow, no client-created confirmation                  | Target controlled test-payment scenario if authorized    | Pending human decision  | `NOT_RUN`; blocked by payment-capture/pending-resume decision                 |
| Canonical status/ticket      | Adapter + dialog tests for PENDING/CONFIRMED/FAILED/timeout               | `GET /registrations/{id}` QR only on CONFIRMED                        | Component states + target manual check                   | -                       | `NOT_RUN`                                                                      |
| Session/offline/retry        | Authorized API/session tests + adapter tests                              | Refresh once, `SESSION_EXPIRED`, stable key retry, no auto-retry      | Existing MOCK sign-in-return journeys retained           | -                       | `NOT_RUN`                                                                      |
| Mock regressions             | Existing paid model/service/component suites                              | MOCK behavior unchanged                                               | Vitest `test` mode composition                           | -                       | `NOT_RUN`                                                                      |
| Full web checks              | `npm run verify`                                                          | Lint, typecheck, Vitest suite and production build                    | `apps/web`                                               | -                       | `NOT_RUN`                                                                      |
| Browser regressions          | Existing paid-registration Playwright suite (`2fa46f7`)                   | MOCK journeys unchanged                                               | Playwright test server                                   | -                       | `NOT_RUN`                                                                      |
| Target paid journey          | Manual/controlled verification                                            | Real paid reservation/status against `http://localhost`               | Local target environment                                 | User manual test        | `NOT_RUN`; live payment authorization required                                 |
| Human acceptance             | [Verification](verification.md)                                           | Integration scope                                                     | Target environment plus visual/copy review               | Pending human decision  | `NOT_RUN`                                                                      |

## Contract Gaps and Approval-Sensitive Changes

- **Payment capture UI/config (blocking product decision):** accepted MOCK D-02 explicitly shows no card fields and simulates provider outcomes. The approved contract expects the client to use `paymentClientSecret` with Stripe.js/SDK to complete payment. Implementing real payment requires an approved payment surface (Stripe Payment Element/card form or redirect/hosted flow), new copy/layout and a public publishable key config, i.e. an approval-sensitive design/config change. Without it, the paid flow cannot complete real payment and must not fake confirmation.
- **Pending reservation resume (blocking contract gap):** `paymentClientSecret` is returned only from `POST /api/v1/registrations`; `GET /api/v1/registrations/{id}` does not return it, `GET /me` does not return it, and the contract defines no resume-payment endpoint. The accepted client requires leaving a `PENDING` reservation and resuming payment later without persisting the handle. Resolve by an approved additive provider contract/backend change (e.g., safe resume-intent endpoint or returning a handle under controlled conditions) or an approved UX decision to treat an expired/lost handle as requiring a new reservation/status check; do not persist the secret or invent an endpoint.
- **Price snapshot/currency missing on detail:** `GET /api/v1/registrations/{id}` does not return `priceAtRegistration`/`currency`; the paid resume dialog needs the locked amount. The dialog currently falls back to the live workshop price, which violates the snapshot if the organizer changed the price. Resolve with an additive provider field or an approved fallback.
- **Workshop metadata:** registration detail/list lack `slug`, `timezone`, location-on-list and title resolution gaps shared with wallet; see [web-ticket-wallet](../web-ticket-wallet/integration-plan.md#contract-gaps-and-approval-sensitive-changes). Paid flow can compose from the loaded workshop snapshot for the current page, but direct detail/resume needs the approved enrichment/fallback.
- **Active lookup and `workshopId`:** same approval-sensitive identifier adjustment as features 06/07; `workshopId` is already available in the paid action from discovery, but service/UI contract alignment is required.
- **Advisory seats absent from POST:** no seat count in paid `201`; refresh from public workshop detail or approved snapshot update.
- **Error sub-condition classification:** `409`/`422` distinctions rely on free-text problem `detail`; classify defensively and never invent a confirmed ticket or payment.
- **Contract change boundary:** additive provider fields/endpoints require the owning the contract workflow and explicit backend scope approval; this plan does not edit contracts or backend. The accepted MOCK baseline remains unchanged.

## Acceptance and Evidence

- Preserve every MOCK regression check and the historical MOCK evidence from [verification](verification.md); integration never replaces mock acceptance. MOCK acceptance itself is not recorded and requires human confirmation.
- This integration plan revision 1 was approved by human on 2026-12-16; no adapter code, payment UI or integration checks have been run yet.
- After implementation, adapter/component checks and `npm run verify` results must be recorded in the `INTEGRATION` section of [verification](verification.md) with command, target and actual result.
- Target-environment verification and human `INTEGRATION` acceptance are separate explicit decisions. Live payment/live charge scenarios require explicit authorization; integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending until supplied.
- Acceptance of a sibling capability does not cover this capability.
