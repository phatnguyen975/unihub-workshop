# Integration Plan: web-ticket-wallet

> **Platform:** Web<br>
> **Mode:** `INTEGRATION`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mock Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-07 (Web / `MOCK`) on `feat/web-ticket-wallet`; see [specification](SPEC.md) and [verification](verification.md)<br>
> **Contract Sources:** [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED` 2026-10-13), [`paid-workshop-registration`](../../../../contracts/http/features/paid-workshop-registration.md) (`APPROVED`, last revised 2026-10-15) and [`registration-reconciliation-and-cancellation`](../../../../contracts/http/features/registration-reconciliation-and-cancellation.md) (`APPROVED`, last revised 2026-10-18)<br>
> **Approval:** Human approved this integration plan revision 1 on 2026-12-16 on branch `feat/web-registration-payments-integration`, including the mapping approaches recorded below. Open decisions explicitly marked in the plan are to be confirmed during implementation. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the authenticated student read surface of the wallet for `web-ticket-wallet`:

- `GET /api/v1/registrations/me` for the student's registration list, including optional `status`, `cursor` and `size` parameters.
- `GET /api/v1/registrations/{id}` for owned registration detail and conditional QR fields.
- Adapter mapping to the accepted `WalletService` read operations (`listRegistrations`, `getRegistration`, `checkDownloadSession`, `findActiveRegistrationForWorkshop`) and the `RegistrationSummary` / `RegistrationDetail` models.
- The `registrations` HTTP composition boundary shared with features 07–09 and the separate `payments` HTTP composition boundary shared with feature 10; one branch carries all five plans.

Out of scope:

- Free registration (07), paid reservation/payment (08), cancellation (09) and payment history (10); each has its own integration plan on the same branch.
- Backend/worker/infrastructure changes, contract edits without the owning contract workflow, and UI redesign.
- Automated integrated browser journeys, real 200% zoom, screen-reader certification, real QR scanning and deployment; pending checks remain `NOT_RUN`.

Related plans on this branch: [web-free-registration](../web-free-registration/integration-plan.md), [web-paid-registration](../web-paid-registration/integration-plan.md), [web-registration-cancellation](../web-registration-cancellation/integration-plan.md), [web-payment-history](../web-payment-history/integration-plan.md). Shared authorized transport/session prerequisites come from the accepted [web-access integration foundation](../web-access/integration-plan.md).

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                                                                                            |
| ------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approved bundle           | `PASS`     | Spec 1, prototype 1 and task plan 1 approved 2026-12-06; MOCK acceptance revision 1 recorded 2026-12-07.                                                                                                       |
| Approved contracts        | `PASS`     | Free registration, paid registration and reconciliation/cancellation contracts are `APPROVED`.                                                                                                                |
| Backend endpoints         | `PASS`     | `RegistrationController` exposes `GET /api/v1/registrations/me` and `GET /api/v1/registrations/{id}` in `apps/backend`.                                                                                      |
| Integration plan approval | `PASS`     | Human approved integration plan revision 1 on 2026-12-16, including the mapping approaches below.                                                                                                             |
| Mapping gaps              | `OPEN`     | The wire lacks `slug`, event `timezone`, list `location`, registration price/currency and tab/totals semantics; `findActiveRegistrationForWorkshop` is keyed by slug while the wire exposes `workshopId`. See [Contract Gaps](#contract-gaps-and-approval-sensitive-changes). |
| Target environment        | `NOT_RUN`  | No integrated adapter has been implemented or verified against `http://localhost`.                                                                                                                           |

The integration plan is approved; open mapping gaps recorded below remain to be confirmed during implementation before dependent adapter work. No adapter code has run.

## Client Model and Wire Mapping

| Operation                  | Wire                                                                                                 | Client result / behavior                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| List registrations         | `GET /api/v1/registrations/me?size=100[&cursor=C][&status=S]`                                        | `200` returns `data.items[]` `{id, workshopId, workshopTitle, workshopStartsAt, workshopEndsAt, status, createdAt}` and `data.cursor.nextCursor/hasMore`; ordered `createdAt DESC` on the wire. Approved mapping: follow cursors (bounded) to obtain all required records, resolve workshop metadata by `workshopId` for display fields, classify upcoming/past locally via `splitRegistrations`/`sortUpcoming`/`sortPast`, derive `WalletTotals`, then apply the client cursor/limit. Non-200, network/timeout or malformed bodies map to `{kind:"error"}` / `{kind:"offline"}`; failed refresh `401` maps to `session-expired`. |
| Registration detail        | `GET /api/v1/registrations/{id}`                                                                     | `200` returns `{id, workshopId, workshopTitle, workshopStartsAt, workshopEndsAt, workshopLocation, studentId, status, createdAt, qrPayload?, qrSignature?, qrIssuedAt?}`. Map flat QR fields to `ticket: {payload, signature, issuedAt}` only when `status === "CONFIRMED"` and all fields exist; otherwise `ticket: null`. `403` ownership violation and `404` missing (and `400` malformed path) all map to `{kind:"unavailable"}` so unknown/foreign/malformed outcomes are indistinguishable. `401` failed refresh maps to `session-expired`; other statuses/timeouts/network map to `error`/`offline`. |
| Active registration lookup | `GET /api/v1/registrations/me` (proposed: match by `workshopId`)                                      | The current contract method is `findActiveRegistrationForWorkshop(studentId, workshopSlug)`, while the wire identifies workshops by `workshopId`. Approved resolution: extend/adjust the client service call to use the `workshopId` already available from discovery, then map the matching active `PENDING`/`CONFIRMED` record to `RegistrationDetail` (fetching detail when needed), or document a contract change if slug-keyed lookup must remain. |
| Download session check     | No dedicated endpoint                                                                                | Reuse the authenticated session state: return `session-expired` when the refresh/session is invalid (or verify by an authenticated read before allowing download); otherwise `{kind:"ok"}`. The QR image remains client-rendered and never persisted.                                                                                                                                    |
| Workshop metadata enrichment | `GET /api/v1/workshops/{workshopId}` (public discovery contract, `identifier` accepts UUID or slug) | Approved mapping: resolve `slug`, `timezone` and current `location` for published workshops by UUID, with an in-memory cache per `workshopId`. Public detail returns `404` for non-published/missing workshops, so a documented fallback is still required for unpublished/canceled events and for price snapshots.                                                       |

Field mapping decisions requiring approval:

- **Timezone / slug / location:** registration list/detail do not return `slug`, `timezone` or (for list) `location`. Using public workshop detail by `workshopId` works only for published workshops; fallback values (`slug: null`, a timezone default and blank location) must be explicitly chosen or the provider contract extended.
- **Price snapshot:** `RegistrationDetail.priceAtRegistration`/`currency` are not present on `GET /api/v1/registrations/{id}`. Using current public workshop price would not be the locked registration amount. Paid resume/refund summaries need either a provider contract addition or an approved client fallback; do not fabricate the snapshot.
- **Tabs, totals and paging:** the wire paginates `createdAt DESC` and filters by `status`, not by Upcoming/Past tab. Following all pages and slicing client-side preserves accepted behavior at the cost of multiple reads; a contract-level date/status filter or extra fields would be needed to avoid it.
- **Synthetic `now()`:** `WalletService.now()` currently backs mock time and cancellation eligibility. In integrated mode it should use the browser clock (or a single injected clock), not fixture time.

## Adapter Boundaries and Target Environment

### Ownership

- `features/registrations/model/` owns the unchanged client projections, grouping/sorting, eligibility and ticket visibility.
- `features/registrations/services/contract.ts` owns `WalletService`; no wire type crosses this boundary.
- `features/registrations/data/http/` owns private wire DTOs, parsing, mapping, cursor following, metadata resolution and HTTP behavior for wallet/free/paid/cancel operations.
- `features/registrations/data/mock/` remains the deterministic fake for tests and DEV review scenarios.
- `shared/transport/http.ts` and `features/identity/data/http/` own the existing runtime config, non-retrying transport, bearer/refresh-once authorized API and session store; registration/payment adapters reuse them.
- `app/review/scenarioWiring.ts`, `app/services/` and `app/routes/` own runtime-vs-test service selection and route wiring; scenario listeners apply to the mock only.
- `features/payments/data/http/` owns the separate payment-history adapter (feature 10). `features/*/` must not import each other's internals.

### Environment and isolation

- Target base URL: `http://localhost` (Nginx in Docker, host port 80) via the single validated `VITE_API_BASE_URL`; do not hardcode `8080`.
- Runtime composition is always HTTP for these capabilities; deterministic fakes are selected only in `test` mode (Vitest/Playwright) and power DEV review controls in test mode.
- Authenticated calls use `Authorization: Bearer <jwt>` through the shared authorized API. Tokens live only in the session store; QR payload/signature and `paymentClientSecret` never enter URLs, logs or persistent storage beyond the approved session store.
- Mutations are never automatically retried; a timeout or lost response is not success. CI and existing regression suites must not require a backend.

## Ordered Tasks and Dependencies

### WTI-T01 - Shared Registration/Payment HTTP Foundation

- **Depends on:** Approved integration plans (features 06–10) and contracts; accepted IAM runtime/transport/authorized API/session store from [web-access integration](../web-access/integration-plan.md).
- **File scope:** `features/registrations/data/http/` composition entry, `features/payments/data/http/` composition entry, `app/review/scenarioWiring.ts`, shared private wire helpers and matching tests.
- **Acceptance:** HTTP services are created from the shared `createHttpTransport`/`createAuthorizedApi`/session store and runtime base URL; no duplicate auth/session implementation; mock remains available to `test` mode and DEV review scenarios; no secret or token is persisted outside the session store.
- **Checks:** Adapter composition tests, typecheck and existing mock regressions.

### WTI-T02 - Wallet HTTP Read Adapter

- **Depends on:** WTI-T01 and approved mapping decisions.
- **File scope:** `features/registrations/data/http/walletService.ts` (or equivalent), private wire mappers and `walletService.test.ts`.
- **Acceptance:** `listRegistrations` and `getRegistration` implement the mappings above, hide unknown/foreign/malformed detail behind one unavailable outcome, preserve QR only for `CONFIRMED`, distinguish offline/error/session-expired outcomes, and never persist ticket material.
- **Checks:** `walletService.test.ts` covering list pagination/metadata resolution, detail QR mapping, 403/404 indistinguishability, malformed body handling, `401` refresh/expiry and retry inputs.

### WTI-T03 - Active Lookup, Clock and Runtime Composition

- **Depends on:** WTI-T02.
- **File scope:** `app/review/scenarioWiring.ts`, `app/routes/AppRoutes.tsx`, `features/registrations/services/contract.ts` (only if the approved lookup/key change is required) and consumer tests.
- **Acceptance:** Runtime uses the HTTP wallet service while `test` mode keeps the mock; `now()` uses the approved clock; active-registration lookup uses the approved identifier; DEV scenario listeners no-op for HTTP; sign-out/identity-change clearing remains intact.
- **Checks:** Composition tests, wallet/action component tests, production build.

### WTI-T04 - Verification and Acceptance Preparation

- **Depends on:** WTI-T03 and a healthy target environment with registrations.
- **File scope:** `specs/client/web/web-ticket-wallet/verification.md`, review notes as needed.
- **Acceptance:** Adapter/model/component checks and `npm run verify` recorded; target-environment manual checks (or explicit human acceptance evidence) recorded separately; unrun browser/accessibility/QR-scanning checks remain `NOT_RUN`.
- **Checks:** `npm run verify`, `npm run verify:all` where feasible, target manual scenarios and recorded pending items.

## Error, Authentication, Retry and State Behavior

- All wallet reads require an active `STUDENT` session; `401` after refresh failure produces `session-expired` and navigates through the existing sign-in return flow. `403`/`404` on detail share one unavailable state.
- List failures map to the existing retryable error state without fabricating empty data; an empty successful page is data. Offline/network failures are distinguishable from generic errors as in the accepted UI.
- Wallet list/detail reads never auto-retry inside the transport; user-initiated Retry repeats the same tab/id inputs. Late responses remain ignored by the existing request-sequence/view-key guards.
- QR payload/signature/issuedAt are held only in the open detail view; no URL, log or storage writes. The pre-download session check uses real session state.
- The accepted MOCK baseline and its verification remain unchanged; integration never replaces mock evidence.

## Verification Matrix

| Scenario                  | Unit / Component                                                      | Contract                                                          | Browser / Target                                          | Human                   | Pending Dependencies / Status                                                     |
| ------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------- |
| Wallet HTTP reads         | `walletService.test.ts` (list mapping/paging, detail/QR/errors)       | `GET /registrations/me`, `GET /registrations/{id}`                | Adapter-only checks                                       | -                       | `NOT_RUN` until plan approval and implementation                                  |
| Ownership indistinguish.  | Adapter test for `403`/`404`/malformed id                             | One unavailable outcome, no leaked data                           | Component regression                                      | -                       | `NOT_RUN`                                                                         |
| Session/refresh behavior  | Authorized API/session tests + wallet adapter tests                   | Single-flight refresh, `SESSION_EXPIRED` handoff                  | Existing MOCK sign-in-return journeys retained            | -                       | `NOT_RUN`                                                                         |
| Mock regressions          | Existing wallet model/service/component suites                        | MOCK behavior unchanged                                            | Vitest `test` mode composition                            | -                       | `NOT_RUN`                                                                         |
| Full web checks           | `npm run verify`                                                      | Lint, typecheck, Vitest suite and production build                | `apps/web`                                                | -                       | `NOT_RUN`                                                                         |
| Target wallet journeys    | Manual verification                                                   | Real list/detail/QR reads against `http://localhost`               | Local target environment                                  | User manual test        | `NOT_RUN`                                                                         |
| Human acceptance          | [Verification](verification.md)                                       | Integration scope                                                 | Target environment plus visual/copy review                | Pending human decision  | `NOT_RUN`                                                                         |

## Contract Gaps and Approval-Sensitive Changes

- **Missing registration display fields:** `slug`, `timezone`, list `location` and the registration `priceAtRegistration`/`currency` snapshot are absent from the registration list/detail contracts. Public workshop detail by `workshopId` can fill `slug`/`timezone`/current `location` only for published workshops; `404` for unpublished/canceled events requires an approved fallback, and current price must not be presented as the locked snapshot.
- **Tab/totals semantics:** the wire has no Upcoming/Past filter or count; this plan uses bounded cursor exhaustion + client-side classification/slicing, as approved with revision 1.
- **Active lookup identifier:** `findActiveRegistrationForWorkshop(studentId, workshopSlug)` does not match the wire's `workshopId`; approve extending the client service call or an alternate mapping.
- **Detail ownership statuses:** contract distinguishes `403` (foreign) and `404` (missing); the accepted UI requires one indistinguishable unavailable state, so the adapter collapses both.
- **Pre-download session check:** no dedicated endpoint exists; reuse the session store/authorized read rather than inventing an endpoint.
- **Target environment:** no backend or database setup is changed by this plan; if additive provider fields are chosen, they require the owning the contract workflow and backend scope approval.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.

## Acceptance and Evidence

- Preserve every MOCK regression check and the accepted MOCK evidence from [verification](verification.md); integration never replaces mock acceptance.
- This integration plan revision 1 was approved by human on 2026-12-16; no adapter code or integration checks have been run yet.
- After implementation, automated adapter/model checks and `npm run verify` results must be recorded in the `INTEGRATION` section of [verification](verification.md) with command, target and actual result.
- Target-environment manual verification and human `INTEGRATION` acceptance remain separate explicit decisions. Integrated browser automation, real 200% zoom, screen-reader certification, real QR scanning and deployment remain pending until supplied.
- Acceptance of a sibling capability does not cover this capability; each feature records its own decision.
