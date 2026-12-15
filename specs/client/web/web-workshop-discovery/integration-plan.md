# Integration Plan: web-workshop-discovery

> **Platform:** Web  
> **Mode:** `INTEGRATION`  
> **Status:** `APPROVED`  
> **Revision:** 1<br>
> **Mock Acceptance:** UI approved 2026-11-27; full MOCK acceptance remains `VERIFICATION_PENDING` in [verification](verification.md#ui-approval-and-pending-mock-verification) (real-browser zoom/screen-reader review outstanding). The user explicitly authorized this integration on 2026-12-16 to keep delivery order 01-05 continuous.<br>
> **Contract Source:** [`workshop-catalog-browsing`](../../../../contracts/http/features/workshop-catalog-browsing.md) (merged catalog + full-text search), `APPROVED` 2026-10-02<br>
> **Approval:** Human directed API integration for `web-workshop-discovery` on 2026-12-16, including the featured, brochure and pagination/date decisions recorded below. Target-environment and human acceptance remain separate decisions.

## Scope and Prerequisites

This plan covers the public discovery HTTP surface for `web-workshop-discovery`:

- `GET /api/v1/workshops` — catalog list/search with keyset cursor pagination.
- `GET /api/v1/workshops/{identifier}` — public detail by slug.
- Adapter mapping to the accepted client model (`Workshop`, `Criteria`), including featured derivation and brochure absence.

Out of scope:

- `web-free-registration`, `web-paid-registration` and ticket flows; they consume discovery outputs under their own plans and remain MOCK.
- Backend/worker/search infrastructure, organizer authoring/publishing, and any UI redesign.
- Automated integrated browser journeys against a live backend, real 200% zoom and screen-reader certification; pending checks remain `NOT RUN`.

### Readiness

| Prerequisite              | State      | Evidence / blocker                                                                                                                               |
| ------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Approved bundle           | `PASS`     | Spec/prototype/tasks approved; UI approved 2026-11-27 (see above).                                                                                |
| Approved contract         | `PASS`     | `workshop-catalog-browsing` is `APPROVED`; backend exposes list and detail endpoints.                                                              |
| Backend endpoints         | `PASS`     | `WorkshopSearchController` (list/search) and `PublicWorkshopController` (detail) exist in `apps/backend`.                                       |
| Integration plan approval | `PASS`     | User directed integration and the three mapping decisions below on 2026-12-16.                                                                   |
| Target environment        | `PASS`     | Manual catalog/detail/search/filter verification passed on the local target environment on 2026-12-16; integrated browser and accessibility checks remain pending. |

`INTEGRATION` acceptance revision 1 is recorded on 2026-12-16 for the manually verified discovery scope. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending; this plan does not claim registration/payment integration.

## Client Model and Wire Mapping

| Operation          | Wire                                                                                                                                 | Client result / behavior                                                                                                                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog list       | `GET /api/v1/workshops?q&priceType&from&to&sort=startsAt,asc&size=100&cursor`                                                           | Adapter follows `nextCursor` until exhaustion (bounded) and returns the full ordered list, preserving the accepted client-side paging (including Previous) via `pageByCursor`. Non-200, network/timeout or malformed success bodies throw a generic unavailable error for the existing retry state. |
| Featured           | `GET /api/v1/workshops?size=3&sort=startsAt,asc` (no filters)                                                                            | First three published workshops become the featured carousel content. A featured-only failure degrades to an empty carousel without failing the catalog.                                                                                                                                                           |
| Detail             | `GET /api/v1/workshops/{slug}`                                                                                                         | `200` maps the detail (speakers ordered by `sortOrder`); `404` returns `null` so unknown and non-public slugs share the unavailable state; other failures throw for retry.                                                                                                                                          |

Field mapping decisions (human-confirmed 2026-12-16):

- `title`/`description` are single strings on the wire; the client model keeps both locales populated with the same text.
- `price` arrives as a decimal string and maps to the numeric client price; `availableSeats` maps to `seats`.
- `coverImageUrl` becomes the poster source when present (remote URL); otherwise the local default artwork key is used.
- Calendar `from`/`to` dates convert to UTC day bounds in `Asia/Ho_Chi_Minh` (the timezone of published fixture workshops); reversed ranges normalize first, matching the accepted model.
- No featured flag exists on the wire: featured is derived as above.
- No brochure field exists on the wire: integrated detail sets `brochure: null` and the UI shows no brochure action. Recorded as a contract gap below.

## Adapter Boundaries and Target Environment

### Ownership

- `features/workshops/model/` owns the client projections, criteria and paging; unchanged by integration.
- `features/workshops/services/contract.ts` owns the `WorkshopService` interface; no wire type crosses this boundary.
- `features/workshops/data/http/` owns private wire DTOs/mapping/threading of cursor pages.
- `features/workshops/data/mock/` remains the deterministic fake for tests and DEV review scenarios.
- `app/review/scenarioWiring.ts` selects the HTTP service in runtime and the mock only in `test` mode; scenario listeners apply to the mock only.
- `app/config/` owns validated public runtime configuration (`VITE_API_BASE_URL`), shared with IAM.

### Environment and isolation

- Target base URL: `http://localhost` (Nginx in Docker, host port 80); do not hardcode `8080`.
- Runtime composition is always HTTP. The deterministic mock is selected only under Vitest/Playwright `test` mode and powers `DEV` review controls in test mode; it never reaches the production runtime selection.
- Discovery endpoints are public: the adapter sends no `Authorization` header and stores nothing.
- CI and existing regression suites must not require a backend.

## Ordered Tasks and Dependencies

### WDI-T01 - Service Contract Extraction

- **Depends on:** Approved integration plan and contract.
- **File scope:** `features/workshops/services/contract.ts`, mock service typing, feature index exports.
- **Acceptance:** `WorkshopService`/`WorkshopListResult` are owned by the contract module; the mock factory keeps `scenario`/`reset` extras (`MockWorkshopService`) without widening the contract.
- **Checks:** Existing mock/model tests and typecheck.

### WDI-T02 - HTTP Catalog Adapter

- **Depends on:** WDI-T01 and the shared transport foundation from IAM integration.
- **File scope:** `features/workshops/data/http/workshopService.ts`, `index.ts`, matching tests.
- **Acceptance:** List/search sends trimmed `q`, `priceType`, normalized UTC date bounds, `size=100` and follows cursors; featured derives from the first three unfiltered results; detail maps speakers and returns `null` only on `404`; failures throw instead of fabricating empty data; `brochure` is always `null` in integrated mode.
- **Checks:** `workshopService.test.ts` (mapping, paging, parameters, featured degradation, 404 vs transient failure).

### WDI-T03 - Runtime Composition

- **Depends on:** WDI-T02.
- **File scope:** `app/review/scenarioWiring.ts`, `app/routes/AppRoutes.tsx` service passing.
- **Acceptance:** Runtime uses HTTP discovery; `test` mode uses the mock so Vitest and Playwright journeys are unchanged; DEV scenario listeners no-op for the HTTP instance.
- **Checks:** Unit suite, MOCK Playwright journeys and production build.

### WDI-T04 - Verification and Acceptance Preparation

- **Depends on:** WDI-T03 and a healthy target environment with published workshops.
- **Acceptance:** Automated adapter checks and full web/E2E checks recorded; manual target catalog/detail verification remains explicitly pending until supplied by the human.
- **Checks:** `npm run verify`, `npm run test:e2e`, target-environment manual scenarios and recorded `NOT RUN` items.

## Error, Authentication, Retry and State Behavior

- Public reads send no credentials and persist nothing; seat counts remain advisory snapshots.
- List failures (network, timeout, non-200, malformed body) surface the existing recoverable error state with retry of the same criteria; an empty successful page is data, not failure.
- Detail `404` (missing or non-public) maps to the shared unavailable detail; transient failures stay retryable and distinguishable from `404`.
- Featured failure alone degrades to no carousel; it never blocks the catalog.
- Malformed individual cards are skipped; a malformed list envelope fails the read.
- Late responses remain bound to the initiating query/detail by the existing UI query keys and active flags.

## Verification Matrix

| Scenario                  | Unit / Component                                                                 | Contract                                              | Browser / Target                                                        | Human                                  | Pending Dependencies / Status             |
| ------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------- |
| HTTP workshop adapter     | `workshopService.test.ts` - 6 tests                                              | Query params, cursor following, mapping, 404 vs throw | Adapter-only checks                                                     | -                                      | `PASS`                                    |
| Mock regressions          | Existing workshops model/service/component suites                                | MOCK behavior unchanged                               | Vitest `test` mode composition                                          | -                                      | `PASS`                                    |
| Full web checks           | `npm run verify`                                                                 | Lint, typecheck, Vitest suite and production build    | `apps/web`                                                              | -                                      | `PASS`                                    |
| Browser journeys          | Existing MOCK Playwright suites                                                  | Catalog/detail journeys in test mode                  | Playwright test server                                                  | -                                      | `PASS` (MOCK)                             |
| Target discovery journey  | Manual verification                                                              | Real published catalog/detail/search/filter reads     | Local target environment `http://localhost`                             | User manual test                       | `PASS` (manual, 2026-12-16)               |
| Human acceptance          | [Human INTEGRATION Verification and Acceptance](verification.md#human-integration-verification-and-acceptance-2026-12-16) | Catalog, search/filter, paging, detail and sign-in return | Target environment plus visual/copy review                              | User confirmed finalized         | `ACCEPTED` revision 1 on 2026-12-16       |

## Contract Gaps and Approval-Sensitive Changes

- **Featured selection:** the wire has no featured flag or endpoint. Derived as the first three unfiltered published workshops by human decision; a provider-curated featured field would replace this later.
- **Brochure:** the wire has no brochure field. Integrated detail therefore shows no brochure action; adding one requires a contract change owned by the contract workflow.
- **Localized title/description:** the wire returns single strings; both client locales currently receive the same text.
- **Date filtering:** the contract binds `from`/`to` as UTC timestamps while the accepted model filters calendar dates per event timezone. The adapter converts via `Asia/Ho_Chi_Minh`; workshops in other timezones may differ at day boundaries until the contract supports event-local dates.
- The accepted MOCK baseline remains unchanged and is not replaced by integration evidence.

## Acceptance and Evidence

- Preserve every MOCK regression check; integration never replaces mock acceptance.
- Automated adapter checks are recorded in [verification](verification.md); human `INTEGRATION` acceptance revision 1 on 2026-12-16 is scoped to the manually verified catalog, search/filter, paging and public detail behavior (see [acceptance record](verification.md#human-integration-verification-and-acceptance-2026-12-16)).
- Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending for this capability.
- Acceptance of a sibling capability does not cover discovery; registration and payment flows are separate features.
- Remaining verification must be recorded in `verification.md` with mode, revision, command/action, target and result. Required pending checks stay `NOT RUN` or `VERIFICATION_PENDING`; never report an unrun check as passing.
