# Integration Plan: web-registration-cancellation

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `NOT RECORDED` — the delivery catalog has no MOCK acceptance line for this capability and no capability `verification.md` was authored at delivery; `SPEC.md` records bundle approval as pending while the catalog row records `DONE / VERIFIED` and tasks `T-01`–`T-06` are checked. Human confirmation of MOCK verification/acceptance and bundle approval is required. See [verification](verification.md).<br>
> **Contract Source:** [`registration-reconciliation-and-cancellation`](../../../../contracts/http/features/registration-reconciliation-and-cancellation.md) (`APPROVED`, last revised 2026-10-18) and the read/detail contract in [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED` 2026-10-13)<br>
> **Approval:** Human approved this integration plan revision 1 on 2026-12-16 on branch `feat/web-registration-payments-integration`, including the mapping approaches recorded below. MOCK acceptance reconciliation and decisions explicitly marked in the plan remain open to confirm during implementation. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the student cancellation HTTP surface for `web-registration-cancellation`:

- `POST /api/v1/registrations/{id}/cancel` with mandatory `Idempotency-Key`, optional `{ reason }`, returning `200 CANCELED` with optional `refund {amount, currency}`.
- `GET /api/v1/registrations/{id}` and `GET /api/v1/registrations/me` as read-through support for canonical status reconciliation, merged `RegistrationDetail` state and wallet/list consistency.
- Mapping to `WalletService.cancelRegistration` and `CancelRegistrationResult`, including the existing client eligibility (`CONFIRMED` and now < start) and optional reason normalization.
- Shared registrations HTTP composition and error/idempotency behavior implemented with feature 06 on the same branch.

Out of scope:

- Wallet read UI (06), free registration (07), paid payment capture (08) and payment history (10); each has its own plan.
- Organizer-initiated cancellation, workshop-wide cancellation, refund UI beyond the 100% paid summary, notifications/email delivery and backend/infrastructure changes unless separately approved.
- Automated integrated browser journeys, real 200% zoom, screen-reader certification and deployment; pending checks remain `NOT_RUN`.

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                                                                                                                                                     |
| ------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mock verification/accept. | `PENDING`  | No `verification.md` or catalog MOCK acceptance line exists; `SPEC.md` says bundle approval pending while catalog row records `DONE / VERIFIED` and tasks are checked. Human must reconcile MOCK verification, bundle approval and acceptance or readiness remains `WAITING_MOCK_ACCEPTANCE`. |
| Approved contract         | `PASS`     | `registration-reconciliation-and-cancellation` is `APPROVED`; backend `RegistrationController.cancel` exists.                                                                                                                                                         |
| Integration plan approval | `PASS`     | Human approved integration plan revision 1 on 2026-12-16, including the mapping approaches below; MOCK acceptance reconciliation remains open.                                                                                                                     |
| Mapping gaps              | `OPEN`     | Cancel `200` omits workshop title/schedule/location/slug/timezone; detail read lacks price snapshot/currency and slug/timezone; `403`/`404` has no direct client result variant; `409` in-flight has no dedicated retry-after result variant. See [Contract Gaps](#contract-gaps-and-approval-sensitive-changes). |
| Target environment        | `NOT_RUN`  | No integrated adapter has been implemented or verified against `http://localhost`.                                                                                                                                                                                     |

Readiness is `WAITING_MOCK_ACCEPTANCE`; the integration plan is approved, while MOCK acceptance reconciliation and open mapping decisions must be resolved before dependent adapter work.

## Client Model and Wire Mapping

| Operation                 | Wire                                                                                         | Client result / behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cancel registration       | `POST /api/v1/registrations/{id}/cancel` with `Idempotency-Key` and optional `{ reason }`     | Send the normalized optional reason only when non-blank (trimmed, ≤1000 chars from existing client validation) and the stable UUIDv4 `idempotencyKey` verbatim. `200` returns `{id, workshopId, studentId, status:"CANCELED", priceAtRegistration, currency, createdAt, updatedAt, refund?}`. Map to `{kind:"ok", detail: RegistrationDetail, refund: CancelRegistrationRefund | null}`: merge the cancel response with the canonical `GET /api/v1/registrations/{id}` detail and/or the last-known in-memory registration detail so title/schedule/location/slug/timezone and `ticket:null` are present; `refund` is present only for paid registrations. Never retain QR fields after cancellation. |
| Canonical reconciliation  | `GET /api/v1/registrations/{id}`                                                             | On `422` state-transition rejection, re-read the registration to supply the reconciled `RegistrationDetail` to `onReconciled`; map `403`/`404`/unavailable refresh to `detail: null` (subject to the `403`/`404` mapping decision below). The accepted UI then shows the rejected-transition notice and updated state without exposing ownership.                                                                                                                                                                     |
| Wallet/list consistency   | Existing in-memory wallet cache + `GET /api/v1/registrations/me`                              | After successful cancellation, the updated `CANCELED` detail is returned to `TicketDetail`; returning to `/tickets` must not show stale `CONFIRMED`/QR data. Existing cache invalidation/refetch behavior must be verified against the HTTP read path; no client-side mutation of another student's state.                                                                                                                                                                                                           |
| Idempotency               | Same `Idempotency-Key` on retry of the same attempt                                          | One key per logical attempt from `createCancellationIdempotencyKey()`; retry of transient failures reuses the same key; terminal success/rejection or a fresh attempt uses a fresh key per existing dialog behavior. Adapter sends the key verbatim and never auto-retries; completed replay returns the original `200`.                                                                                                                                                                                             |

Cancellation failure mapping:

| Wire outcome                                                                                 | Client result                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `422` reason > 1000 chars (or validation of reason)                                          | `{kind:"validation-error"}`; dialog shows the reason error and clears the attempt key.                                                                                         |
| `422` already canceled / failed / pending / workshop not published / workshop started or ended | `{kind:"rejected-transition", detail}` using a canonical detail refresh (or `null` when the refresh yields no readable detail); dialog closes into the reconciled/info state. |
| `409` idempotency request in flight (+ `Retry-After`)                                        | Existing client union has no in-flight variant: proposed mapping is `{kind:"error"}` (generic retry guidance) while **keeping** the attempt key so retry reuses it. Confirm UI copy/mapping. |
| `429` rate limited (+ retry-after)                                                           | Proposed mapping is `{kind:"unavailable"}`/`error` with retry guidance and retained key; confirm preferred variant/copy.                                                       |
| `401` after refresh failure                                                                  | `{kind:"session-expired"}` → close dialog and sign-in return to `/tickets/:id`; no stale auto-submit.                                                                          |
| `403` ownership/role violation and `404` missing/not found                                   | Accepted BR-007 requires indistinguishable unavailable outcome, but `CancelRegistrationResult` has no not-found variant. Proposed decision: map both to an approved unavailable-equivalent mapping (see gaps), not a data-leaking error. |
| `503`/`500`/timeout/network                                                                  | `{kind:"unavailable"}` / `{kind:"error"}` / `{kind:"offline"}` as applicable; dialog keeps entered reason and retry reuses the same key. Never report cancellation success.    |
| Malformed success body / missing required fields                                             | `{kind:"unavailable"}` (or non-success error); never fabricate `CANCELED` state or refund.                                                                                    |

## Adapter Boundaries and Target Environment

### Ownership

- `features/registrations/model/cancellation.ts` owns eligibility, reason normalization, key generation and result union; integration may refine types only under approved plan scope.
- `features/registrations/services/contract.ts` owns `WalletService.cancelRegistration`; no wire type crosses it.
- `features/registrations/data/http/` owns private cancellation DTO parsing, error classification, canonical reconciliation reads and last-known detail merge/caching (memory only, keyed per authenticated student).
- `features/registrations/ui/CancelRegistrationDialog.tsx` / `TicketDetail.tsx` consume the existing result union; changes only if approved mapping requires a new result variant/copy.
- `app/review/scenarioWiring.ts` selects HTTP in runtime and mock only in `test` mode; DEV scenario listeners apply to mock only.
- Shared transport/authorized API/session store come from the accepted IAM foundation; no feature imports another feature's internals.

### Environment and isolation

- Target base URL: `http://localhost` via validated `VITE_API_BASE_URL`; never hardcode `8080`.
- Bearer JWT via shared authorized API; `401` refresh is single-flight and only the triggering request may replay. Mutations never auto-retry; timeout/lost response is never success. Retry is user-initiated with the stable key.
- Tokens live only in session store; QR payload/signature, reason text and idempotency keys stay in memory/approved request scope and never appear in URLs, logs or durable storage. Refund/payment gateway identifiers are never invented or displayed.
- CI and existing regression suites must not require a backend; deterministic mock scenarios remain for tests and review.

## Ordered Tasks and Dependencies

### WCI-T01 - Shared Registration HTTP Foundation and Test Seam

- **Depends on:** Approved integration plan and contract; shared foundation `WTI-T01` from [web-ticket-wallet](../web-ticket-wallet/integration-plan.md) and IAM authorized API/session store.
- **File scope:** shared registration HTTP composition, `app/review/scenarioWiring.ts`, private wire/error helpers and tests.
- **Acceptance:** Cancellation adapter uses the shared transport/authorized API/session store and base URL; mock stays selected only in `test` mode; no duplicate auth/session implementation.
- **Checks:** Adapter composition tests, typecheck and mock regressions.

### WCI-T02 - Cancellation Mutation and Reconciliation Adapter

- **Depends on:** WCI-T01 and approved mapping decisions.
- **File scope:** `features/registrations/data/http/` cancellation mapping/service, last-known detail merge helper and adapter tests.
- **Acceptance:** `cancelRegistration` sends the normalized optional reason and verbatim `Idempotency-Key`; maps `200` to complete `CANCELED` `RegistrationDetail` (no QR) plus optional refund; performs canonical reconciliation on `422` transition rejections; implements the documented `422`/`409`/`429`/`403`/`404`/`401`/`503`/malformed mapping; never auto-retries or fabricates cancellation/refund state.
- **Checks:** HTTP adapter tests covering success paid/free, refund mapping, QR removal, merged detail, transition rejection reconciliation, ownership/missing indistinguishability, in-flight/rate-limit retry behavior, session expiry, offline and malformed responses.

### WCI-T03 - Runtime Composition and Wallet Reconciliation

- **Depends on:** WCI-T02 and the wallet HTTP read adapter `WTI-T02`.
- **File scope:** `app/review/scenarioWiring.ts`, `features/registrations/ui/` only as needed for approved result mapping, tests.
- **Acceptance:** Runtime uses HTTP cancellation service while `test` mode keeps mock; successful cancellation updates detail and returning to `/tickets` reflects canonical `CANCELED` state without stale QR; sign-out/identity-change clears cached detail snapshots so another student cannot observe them; DEV listeners no-op for HTTP.
- **Checks:** Component tests for cancellation dialog/detail/wallet return, composition tests, production build.

### WCI-T04 - Verification and Acceptance Preparation

- **Depends on:** WCI-T03 and a healthy target environment with an eligible registration (use synthetic/controlled data; do not trigger real paid refunds without explicit authorization).
- **File scope:** `specs/client/web/web-registration-cancellation/verification.md`, review notes as needed.
- **Acceptance:** Automated adapter/component checks and `npm run verify` recorded; MOCK verification/acceptance gap resolved by human before final integration acceptance; target-environment manual checks recorded separately; unrun browser/accessibility/real-refund checks stay `NOT_RUN`.
- **Checks:** `npm run verify`, `npm run verify:all` where feasible, target manual scenarios with explicit authorization.

## Error, Authentication, Retry and State Behavior

- Only authenticated `STUDENT` owners may cancel through this capability; `401` after refresh failure produces `session-expired` and returns to `/login?next=/tickets/:id` without auto-submitting. Organizer callers exist in the contract but are out of web scope; the student client must not rely on organizer capabilities.
- One UUIDv4 idempotency key per logical attempt from the existing dialog/model; transient retry reuses the key, terminal success/rejection clears it. The transport never retries the POST automatically; timeout/lost response maps to a non-success retryable state with reason preserved.
- `409` in-flight retains the key for retry and gives retry guidance; `429` honors retry-after hints. `422` validation (reason length) shows inline validation; `422` state-transition rejections reconcile via canonical detail and show the accepted info banner. Ambiguous problem details must not be treated as success.
- On success, status becomes `CANCELED`, QR fields disappear immediately, refund summary shows only when response includes `refund`; refund identifiers are not displayed. No local fake refund or cancellation.
- Accepted MOCK scenarios and evidence remain unchanged; integration never replaces mock acceptance.

## Verification Matrix

| Scenario                     | Unit / Component                                                           | Contract                                                              | Browser / Target                                         | Human                   | Pending Dependencies / Status                                                  |
| ---------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------ |
| Cancellation adapter         | Adapter tests (paid/free success, refund, QR removal, merged detail)       | `POST /registrations/{id}/cancel`, `Idempotency-Key`, `200 CANCELED`  | Adapter-only checks                                      | -                       | `NOT_RUN` until plan approval and decisions resolved                          |
| Transition reconciliation    | Adapter tests for `422` rejection + canonical detail refresh               | Problem `detail`, `GET /registrations/{id}`                           | Component rejected-transition state                      | -                       | `NOT_RUN`                                                                      |
| Ownership/missing            | Adapter tests for `403`/`404` mapping                                      | Indistinguishable unavailable outcome                                 | Component state                                          | -                       | `NOT_RUN`; mapping decision pending                                            |
| Retry/idempotency            | Adapter + dialog tests for `409`/`429`/`503` key reuse and session expiry  | Required key, Retry-After headers, no auto-retry                      | Existing MOCK dialog journeys retained                   | -                       | `NOT_RUN`                                                                      |
| Wallet reconciliation        | Component tests for detail/wallet after cancel and identity switch         | No stale QR/CONFIRMED; per-student memory isolation                   | Vitest `test` mode composition                           | -                       | `NOT_RUN`                                                                      |
| Mock regressions             | Existing cancellation model/service/component suites                       | MOCK behavior unchanged                                               | Vitest `test` mode                                       | -                       | `NOT_RUN`                                                                      |
| Full web checks              | `npm run verify`                                                           | Lint, typecheck, Vitest suite and production build                    | `apps/web`                                               | -                       | `NOT_RUN`                                                                      |
| Browser regressions          | Existing cancellation/ticket Playwright coverage                           | MOCK journeys unchanged                                               | Playwright test server                                   | -                       | `NOT_RUN`                                                                      |
| Target cancellation journey  | Manual/controlled verification                                             | Real cancellation/reconciliation against `http://localhost`            | Local target environment                                 | User manual test        | `NOT_RUN`; paid refund requires explicit authorization                         |
| Human acceptance             | [Verification](verification.md)                                            | Integration scope                                                     | Target environment plus visual/copy review               | Pending human decision  | `NOT_RUN`                                                                      |

## Contract Gaps and Approval-Sensitive Changes

- **Incomplete `200` cancellation response:** the cancel response omits workshop title/schedule/location/slug/timezone present in `RegistrationDetail`. This plan merges with the canonical `GET /api/v1/registrations/{id}` detail and/or a per-student in-memory last-known detail snapshot, plus the approved workshop metadata enrichment from feature 06; confirm the merge/fallback behavior during implementation, especially when a follow-up detail read fails after a successful cancellation.
- **Price snapshot/currency absent from detail:** cancel response provides `priceAtRegistration`/`currency`, but ordinary `GET /api/v1/registrations/{id}` does not. For resumption/detail views before cancellation, the gap from [web-ticket-wallet](../web-ticket-wallet/integration-plan.md#contract-gaps-and-approval-sensitive-changes) applies; the cancel response can patch the returned detail after cancellation.
- **Ownership/missing mapping lacks a client variant:** contract returns `403` for foreign ownership and `404` for missing; accepted BR-007 requires one indistinguishable unavailable outcome. The current `CancelRegistrationResult` has no not-found/unavailable-detail variant matching the wallet unavailable view. Approve adding/using an appropriate result variant or mapping to `rejected-transition` with `detail:null` and confirm the resulting copy.
- **In-flight/rate-limit variants:** current client result union has no `in-flight`/`rate-limited` variants with retry-after; this plan maps them to `error`/`unavailable` while preserving the idempotency key for retry and generic retry guidance. Confirm copy/retry behavior; any new variant is an approval-sensitive client contract/UI change.
- **`403`/`404` vs `422` classification:** adapter must classify `422` sub-conditions from problem `detail`/validation errors; ambiguous responses must not fabricate success or a specific rejection without evidence.
- **Contract change boundary:** if additive provider fields are preferred over client merge/enrichment, they require the owning the contract workflow and explicit backend scope approval; this plan does not edit contracts or backend. The accepted MOCK baseline remains unchanged.

## Acceptance and Evidence

- Preserve every MOCK regression check and the historical MOCK evidence from [verification](verification.md); integration never replaces mock acceptance. MOCK verification/bundle approval/acceptance are not fully recorded and require human confirmation.
- This integration plan revision 1 was approved by human on 2026-12-16; no adapter code or integration checks have been run yet.
- After implementation, adapter/component checks and `npm run verify` results must be recorded in the `INTEGRATION` section of [verification](verification.md) with command, target and actual result.
- Target-environment verification and human `INTEGRATION` acceptance are separate explicit decisions; real paid refunds require explicit authorization. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending until supplied.
- Acceptance of a sibling capability does not cover this capability.
