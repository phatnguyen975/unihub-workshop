# Integration Plan: web-payment-history

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-08 (Web / `MOCK`) on branch `feat/web-payment-history`; see [specification](SPEC.md) and [verification](verification.md)<br>
> **Contract Source:** [`payment-history-and-status`](../../../../contracts/http/features/payment-history-and-status.md) (`APPROVED`, last revised 2026-10-22), student-only endpoints `GET /api/v1/payments/me` and `GET /api/v1/payments/{paymentId}`<br>
> **Approval:** Human approved this integration plan revision 1 on 2026-12-16 on branch `feat/web-registration-payments-integration`, including the mapping approaches recorded below. Open decisions explicitly marked in the plan are to be confirmed during implementation. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the authenticated student read-only payment history and detail surface for `web-payment-history`:

- `GET /api/v1/payments/me` with optional `status`, opaque `cursor` and `size` parameters, returning a cursor page of payment records ordered `createdAt,desc` with payment-id tie-breaker.
- `GET /api/v1/payments/{paymentId}` for the student owner's payment detail; unknown, foreign and malformed identifiers must stay indistinguishable in the UI.
- Mapping to the accepted `PaymentService` (`listMyPayments`, `getPaymentDetail`) and to `PaymentListResult` / `PaymentDetailResult` / `PaymentRecord`.
- The separate `payments` HTTP composition boundary shared with feature 08 on this branch.

Out of scope:

- Organizer payment history/summary (`/api/v1/admin/payments*`), finance administration, refund initiation or any mutation; payment history stays strictly read-only.
- `web-ticket-wallet` (06), `web-free-registration` (07), `web-paid-registration` (08) and `web-registration-cancellation` (09); each has its own plan on the same branch.
- Backend/worker/infrastructure changes, contract edits without the owning contract workflow, and UI redesign.
- Automated integrated browser journeys, real 200% zoom, screen-reader certification and deployment; pending checks remain `NOT_RUN`.

Related plans on this branch: [web-ticket-wallet](../web-ticket-wallet/integration-plan.md), [web-free-registration](../web-free-registration/integration-plan.md), [web-paid-registration](../web-paid-registration/integration-plan.md), [web-registration-cancellation](../web-registration-cancellation/integration-plan.md). Shared authorized transport/session prerequisites come from the accepted [web-access integration foundation](../web-access/integration-plan.md).

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                                                                                             |
| ------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approved bundle           | `PASS`     | Spec 1, prototype review 1 and task plan 1 approved 2026-12-08; MOCK acceptance revision 1 recorded 2026-12-08.                                                                                                 |
| Approved contract         | `PASS`     | `payment-history-and-status` is `APPROVED`; backend payment controllers/DTOs expose the student list and detail endpoints in `apps/backend`.                                                                   |
| Backend endpoints         | `PASS`     | `GET /api/v1/payments/me` and `GET /api/v1/payments/{paymentId}` exist in the `payments` module for authenticated students.                                                                                    |
| Integration plan approval | `PASS`     | Human approved integration plan revision 1 on 2026-12-16, including the workshop-metadata mapping approach and fallback below.                                                                                  |
| Mapping gaps              | `OPEN`     | Wire payment records carry `registration.workshopId` but no `workshopTitle` or `workshopSlug`, while `PaymentRecord` requires `workshopTitle` and `workshopSlug: string \| null`; see [Contract Gaps](#contract-gaps-and-approval-sensitive-changes). |
| Target environment        | `NOT_RUN`  | No integrated adapter has been implemented or verified against `http://localhost`.                                                                                                                             |

The integration plan is approved; the approved workshop-metadata approach and its fallback remain to be confirmed during implementation before dependent adapter work. No adapter code has run.

## Client Model and Wire Mapping

| Operation            | Wire                                                                                               | Client result / behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List my payments     | `GET /api/v1/payments/me?[status=S][&cursor=C][&size=N]`                                          | `200` parses `data.items[]` `{paymentId, registration:{id, workshopId, status}, amount, currency, status, providerReferenceMasked, statusOccurredAt, createdAt, updatedAt}` and `data.cursor.nextCursor/hasMore`. Order is preserved/verified with `sortPaymentsNewestFirst` (wire is `createdAt,desc`). `hasMore` and `nextCursor` map unchanged; `nextCursor` is `null` when absent or `hasMore` is false. Items map to `PaymentRecord` with an approved workshop-metadata resolution for `workshopTitle`/`workshopSlug` (see gaps). `providerReferenceMasked` is passed through as display-only masked text and never logged or stored outside active memory. Error results: `401` after failed refresh → `unauthorized`; `403` → `forbidden`; `400` (bad cursor/filter mismatch) → `bad-request`; `422` (unsupported status/size) → `bad-request`; `429` → `rate-limited`; `500`/`503`/timeout/malformed body → `unavailable`; network failure → `offline`. Aborted requests are not surfaced as offline errors; UI stale-response guards ignore them. |
| Payment detail       | `GET /api/v1/payments/{paymentId}` (UUID)                                                          | `200` parses the same student payment shape into `{ ok: true, payment: PaymentRecord }` using the same field/workshop mapping. Malformed ids are rejected client-side (`isPaymentId` → `invalid-id`) before any call; a wire `400`, `404` (unknown or foreign) all map to `invalid-id` / `not-found`, which the UI collapses into one indistinguishable unavailable state. `401` → `unauthorized`; `403` → `forbidden`; `429` → `rate-limited`; `500`/`503`/timeout/malformed → `unavailable`; network → `offline`. Organizer responses (`student` object) are out of scope and must not be requested by web; any unexpected non-student shape maps to `unavailable`. |
| Workshop metadata    | Approved: resolve by `registration.workshopId` via public `GET /api/v1/workshops/{workshopId}` (or an approved injected resolver) | The wire lacks `workshopTitle` and `workshopSlug`. Approved mapping: resolve published-workshop title and slug by `workshopId` with an in-memory, per-session cache; when resolution is unavailable (e.g., `404` for unpublished/deleted workshops or a failed lookup), use an approved fallback such as an explicit unavailable label and `workshopSlug: null` so the workshop link is hidden; never fabricate a title or slug. Keep `payments` free of direct imports from `registrations`/`workshops`/`app` internals; inject the resolver at app composition or use a private shared read boundary. |
| Pagination/filtering | Server-issued cursor bound to `status`                                                              | The client already resets cursor on filter change and validates `?status=` to the four values or `All`. Adapter sends only the validated status, cursor and optional `size` (1-100; omit to accept server default 20). A cursor reused with another filter returns `400` mapped to `bad-request`/error guidance, not silently retried with a different filter. `Load more` appends with `mergePayments`; failed continuation preserves loaded items. |
| Abort/signal         | `PaymentService` optional `AbortSignal`                                                            | Forward the signal through the shared transport request options so route/filter changes abort obsolete reads where supported; aborted requests must not turn into user-visible error or offline states. Existing request-sequence/stale guards remain the source of truth for display. |

Wire types, cursor parsing and workshop metadata resolution stay private inside `features/payments/data/http/` and app composition. `PaymentService` keeps its accepted signature; no wire type crosses the service boundary.

## Adapter Boundaries and Target Environment

### Ownership

- `features/payments/model/` owns unchanged `PaymentRecord`, sorting, masking helpers, cache and view types.
- `features/payments/services/contract.ts` owns `PaymentService`; no wire type crosses it.
- `features/payments/data/http/` owns `PaymentService` HTTP adapter, private wire DTO parsing, cursor/hasMore mapping, error classification and workshop-metadata resolution boundary.
- `features/payments/data/mock/` remains the deterministic fake for tests and DEV review scenarios.
- `features/payments/ui/` consumes only `PaymentService`; no wire parsing in components.
- Shared transport/authorized API/session store come from the accepted IAM foundation (`shared/transport/http.ts`, `features/identity/data/http/`); no feature imports another feature's internals.
- `app/review/scenarioWiring.ts`, `app/services/` and `app/routes/AppRoutes.tsx` own runtime-vs-test service selection, metadata resolver injection and route wiring; scenario listeners apply to the mock only.

### Environment and isolation

- Target base URL: `http://localhost` (Nginx in Docker, host port 80) via the single validated `VITE_API_BASE_URL`; never hardcode `8080`.
- Runtime composition is always HTTP for this capability; deterministic fakes are selected only in `test` mode (Vitest/Playwright) and power DEV review controls in test mode.
- Authenticated calls use `Authorization: Bearer <jwt>` through the shared authorized API; tokens live only in the session store. Payment identifiers, masked references and any metadata cache remain in memory and are cleared on sign-out/identity change as today.
- Reads only: no endpoint in this capability mutates payment or registration state. CI and existing regression suites must not require a backend.

## Ordered Tasks and Dependencies

### PHI-T01 - Shared Payment HTTP Foundation and Test Seam

- **Depends on:** Approved integration plans (features 06–10) and contracts; accepted IAM runtime/transport/authorized API/session store from [web-access integration](../web-access/integration-plan.md).
- **File scope:** `features/payments/data/http/` composition entry, `app/review/scenarioWiring.ts`, shared private wire/error helpers and matching tests.
- **Acceptance:** HTTP payment service is created from the shared `createHttpTransport`/`createAuthorizedApi`/session store and runtime base URL; no duplicate auth/session implementation; mock remains selected in `test` mode and DEV review scenarios; no payment data or tokens persisted outside the session store.
- **Checks:** Adapter composition tests, typecheck and existing mock regressions.

### PHI-T02 - Payment History and Detail HTTP Adapter

- **Depends on:** PHI-T01 and approved workshop-metadata decision.
- **File scope:** `features/payments/data/http/paymentService.ts` (or equivalent), private wire mappers/parsers, metadata resolver boundary and `paymentService.test.ts`.
- **Acceptance:** `listMyPayments` and `getPaymentDetail` implement the mappings above; cursor/hasMore and status filter mapping; `providerReferenceMasked` passed through without unmasking or logging; `invalid-id`/`not-found` indistinguishable in UI; `401` after refresh failure maps to `unauthorized` for session expiry handoff; `429`/`403`/`400`/`422`/`500`/`503`/offline/malformed mapping; abort signal handled without false offline/error; workshop title/slug resolution follows the approved approach with safe fallback; no fabricated payment fields.
- **Checks:** `paymentService.test.ts` covering list pagination/filter/cursor binding, detail success, invalid/unknown/foreign ids, role/organizer shape rejection, error classification, abort, malformed bodies and metadata fallback.

### PHI-T03 - Runtime Composition, Cache Isolation and Route Integration

- **Depends on:** PHI-T02.
- **File scope:** `app/review/scenarioWiring.ts`, `app/routes/AppRoutes.tsx`, app services/composition (metadata resolver and payment service wiring if needed) and consumer tests.
- **Acceptance:** Runtime uses HTTP payment service while `test` mode keeps the mock; workshop metadata resolver is injected without feature-to-feature internal imports; `paymentViewCache` clears on sign-out/identity change and never leaks between students; 401 triggers the existing sign-in return for `/payments` (preserving valid `?status=`) or `/payments/:id`; DEV scenario listeners no-op for HTTP.
- **Checks:** Composition tests, payment component tests, production build.

### PHI-T04 - Verification and Acceptance Preparation

- **Depends on:** PHI-T03 and a healthy target environment with a student payment history.
- **File scope:** `specs/client/web/web-payment-history/verification.md`, review notes as needed.
- **Acceptance:** Adapter/model/component checks and `npm run verify` recorded; existing MOCK Playwright regression status recorded (previously blocked by port `4173`); target-environment manual checks and human acceptance recorded separately; unrun browser/accessibility checks remain `NOT_RUN`; masked reference and no-storage/no-log checks verified.
- **Checks:** `npm run verify`, `npm run test:e2e` where feasible, target manual scenarios.

## Error, Authentication, Retry and State Behavior

- Only authenticated `STUDENT` users may call these endpoints; non-student roles remain blocked by the existing role guard, and `403` from the wire maps to `forbidden`. `401` after single-flight refresh failure maps to `unauthorized` and the existing session-expiry handoff redirects to `/login?next=...` with the validated `/payments` or `/payments/:id` destination.
- Payment history/detail are read-only: no retry of mutations exists, and reads never auto-retry in the transport beyond the authorized API's refresh-once-on-401 rule. User-initiated Retry repeats the same active filter/cursor or paymentId; `Load more` retries the same cursor.
- A malformed, unknown or foreign `paymentId` must produce one indistinguishable unavailable outcome; `400`/`404` wire differences are not surfaced as separate copy.
- `providerReferenceMasked` is display-only masked text; the client never requests unmasked values, never logs payment payloads, never places payment data in URLs beyond the detail id and never persists payment data to browser storage. `paymentViewCache` stays in memory and is cleared on sign-out/identity change.
- Late/out-of-order responses and aborted requests must never overwrite the active filter, list or detail view; existing sequence guards remain.
- The accepted MOCK baseline and its verification remain unchanged; integration never replaces mock evidence.

## Verification Matrix

| Scenario                      | Unit / Component                                                              | Contract                                                              | Browser / Target                                         | Human                  | Pending Dependencies / Status                                     |
| ----------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------- |
| Payment list HTTP mapping     | `paymentService.test.ts` (items, cursor/hasMore, ordering, filter)           | `GET /payments/me` status/cursor/size, ordering, masked ref           | Adapter-only checks                                      | -                      | `NOT_RUN` until plan approval and metadata decision               |
| Payment detail HTTP mapping   | `paymentService.test.ts` (student shape, invalid/unknown/foreign ids)        | `GET /payments/{paymentId}`, 400/404 indistinguishability             | Component unavailable state                              | -                      | `NOT_RUN`                                                         |
| Workshop metadata resolution  | Adapter tests + composition tests with mocked resolver/catalog               | Approved metadata approach, safe fallback, no feature imports         | Component title/link fallback                            | Pending human decision | `NOT_RUN`; blocked by workshop-metadata decision                  |
| Error/session/abort behavior  | Authorized API/session tests + payment adapter/component tests               | 401 refresh-once, 403/429/503/offline/abort mapping                   | Existing MOCK sign-in-return journeys retained           | -                      | `NOT_RUN`                                                         |
| Cache isolation               | Component/composition tests for sign-out and identity change                 | `paymentViewCache` cleared; no cross-student leak; no storage writes  | Vitest `test` mode composition                           | -                      | `NOT_RUN`                                                         |
| Mock regressions              | Existing payments model/service/component suites                             | MOCK behavior unchanged                                               | Vitest `test` mode                                       | -                      | `NOT_RUN`                                                         |
| Full web checks               | `npm run verify`                                                             | Lint, typecheck, Vitest suite and production build                    | `apps/web`                                               | -                      | `NOT_RUN`                                                         |
| Browser regressions           | Existing payment-history Playwright suite (`76eed27`)                       | MOCK journeys unchanged                                               | Playwright test server                                   | -                      | `NOT_RUN` (MOCK E2E previously pending port conflict)             |
| Target payment-history journey| Manual verification                                                          | Real list/filter/load-more/detail reads against `http://localhost`    | Local target environment                                 | User manual test       | `NOT_RUN`                                                         |
| Human acceptance              | [Verification](verification.md)                                              | Integration scope                                                     | Target environment plus visual/copy review               | Pending human decision | `NOT_RUN`                                                         |

## Contract Gaps and Approval-Sensitive Changes

- **Workshop display metadata absent from payment wire (mapping decision):** `payment-history-and-status.md` returns `registration.workshopId` without `workshopTitle` or `workshopSlug`; `PaymentRecord`/UI requires a readable workshop title and an optional workshop slug link. Approved approach (revision 1): resolve via public workshop detail `GET /api/v1/workshops/{workshopId}` with an in-memory cache and unavailable-title/`workshopSlug: null` fallback, or inject an approved resolver at composition without violating feature import boundaries. Additive provider contract fields would require the owning contract workflow and explicit backend scope. This plan does not edit contracts or backend and must not fabricate title/slug.
- **Unpublished/removed workshop fallback:** a public workshop lookup may return `404` for non-published/deleted workshops; the UI fallback label and whether the row/detail remains visible must be approved rather than showing a broken link.
- **Cursor/filter mismatch:** the server binds a cursor to `status`; a stale cursor combination returns `400`. The client already resets cursor on filter change; confirm `400` should map to the generic recoverable error with Retry resetting continuation state.
- **Unknown/foreign detail indistinguishability:** contract distinguishes `404` (both absent and foreign) and `400` (malformed UUID); client validates UUID before calling and collapses `invalid-id`/`not-found` in the UI. Confirm no extra copy differentiates them.
- **Organizer shape:** the detail endpoint returns `student` for organizers; web scope is student-only, so the adapter must reject/ignore non-student shape instead of rendering organizer data. No contract change needed.
- **Original SPEC approval note inconsistency:** `SPEC.md` header still says coherent bundle approval remains pending and `verification.md` records MOCK acceptance on 2026-12-08; aligned to the recorded human approval in this branch's documentation pass without altering the accepted MOCK baseline.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted MOCK evidence from [verification](verification.md); integration never replaces mock acceptance.
- This integration plan revision 1 was approved by human on 2026-12-16; no adapter code or integration checks have been run yet.
- After implementation, automated adapter/component checks and `npm run verify` results must be recorded in the `INTEGRATION` section of [verification](verification.md) with command, target and actual result.
- Target-environment manual verification and human `INTEGRATION` acceptance remain separate explicit decisions. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending until supplied.
- Acceptance of a sibling capability does not cover this capability; each feature records its own decision.
