# Verification: Workshop Discovery MOCK

> **Capability:** `web-workshop-discovery` · **Platform / mode:** Web / MOCK
> **Approved bundle:** spec 1, prototype 3, task plan 1 · **Candidate:** `feat/web-workshop-discovery`

## Slice Evidence

- **WD-T01 — Public catalog:** `npm run verify` passed with 59 Vitest tests and a production build. Chromium journeys covered Home → Discover, keyboard carousel controls, empty catalog, failed list read and retry.
- **WD-T02 — Search and filters:** `npm run verify` passed with 60 Vitest tests and a production build. Browser journeys covered text and price filters, reload restoration, stale cursor recovery, forward/back navigation and reversed inclusive dates.
- **WD-T03 — Public details:** `npm run verify` passed with 61 Vitest tests and a production build. Browser journeys covered direct detail entry, optional content, brochure links, equivalent unavailable states and return-link restoration. A service regression test verifies retry uses the same slug.
- **WD-T04 — Sign-in return:** `npm run verify` passed with 62 Vitest tests and a production build. Five targeted Chromium journeys covered student return, temporary-password replacement, organizer/staff access, full workshops and continued public access after session expiry.
- **WD-T05 — Composed journey:** all five tasks are checked complete in [tasks.md](tasks.md). Final candidate checks are recorded below.

## Final Candidate Verification

- `npm run verify:all` exited successfully: ESLint, TypeScript, 62 Vitest tests, production build and 106 Chromium browser tests passed across desktop and 390 px projects.
- `npm run format:check` passed.
- The composed locale/theme journey preserved `q=design` and found no horizontal overflow in `<main>` at 320, 390, 650, 651, 768 and 1440 px.
- Automated axe checks on catalog and detail passed with WCAG 2.0, 2.1 and 2.2 A/AA tags.
- `npx playwright test --config playwright.production.config.ts` passed the production catalog/detail smoke test. It reported no page errors, external requests or review controls.
- A search of the built `dist` output found no `unihub:workshop-scenario`, `Workshop scenario`, `MOCK review` or `Reset workshop scenario` markers. The discovery MOCK data remains available in the production app.
- Wide English and narrow Vietnamese dark catalog screenshots were captured and visually inspected during WD-T05. Their files and the `evidence` folder were subsequently removed at the user's request.

## UI Approval and Pending MOCK Verification

The user approved the current UI on 2026-11-27 after the Tailwind and shared access layout changes. Full MOCK acceptance remains `VERIFICATION_PENDING`.

The follow-up alignment with prototype revision 3 restored the catalog hero, workshop artwork, card hierarchy, filter panels and detail layout. The date panel uses browser-native date fields. The shared access shell and sign-in forms continue to follow the approved React access baseline.

- Perform the planned real-browser 200% zoom and screen-reader review for catalog, filters and detail, including announcements and focus return.
- Record the accessibility results before closing MOCK acceptance.

## INTEGRATION — Workshop Discovery HTTP

> **Platform / mode / scope:** Web / `INTEGRATION` / WD-01 through WD-08<br>
> **Contract:** [`workshop-catalog-browsing`](../../../../contracts/http/features/workshop-catalog-browsing.md), `APPROVED`<br>
> **Status:** HTTP adapter and automated checks pass; manual target-environment verification passed and `INTEGRATION` acceptance revision 1 is recorded on 2026-12-16. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

The accepted MOCK behavior remains the product baseline. This record covers the
HTTP adapter added on `feat/web-student-onboarding-integration` at the user's
direction on 2026-12-16. See the [integration plan](integration-plan.md) for
scope, mapping decisions and the verification matrix.

## Implemented Behavior

- `list` sends `GET /api/v1/workshops` with trimmed `q`, mapped `priceType`, normalized `Asia/Ho_Chi_Minh` day bounds converted to UTC, `size=100`, and follows `nextCursor` pages so existing client-side paging (including Previous) is unchanged.
- Featured content derives from a separate unfiltered `size=3&sort=startsAt,asc` request; a featured-only failure degrades to no carousel.
- `detail` sends `GET /api/v1/workshops/{slug}`; `404` returns `null` (shared unavailable state), other failures throw for retry. Speakers map in `sortOrder`; integrated detail always has `brochure: null` because the contract has no brochure field.
- Wire `title`/`description` strings populate both client locales; decimal-string `price` maps to the numeric client price; `availableSeats` maps to seats; `coverImageUrl` becomes the poster source with the local default artwork as fallback.
- Runtime composition selects HTTP; the deterministic mock is selected only in `test` mode (Vitest/Playwright), and DEV scenario listeners apply to the mock only.

## Anti-enumeration and failure behavior

Unknown and non-public detail identifiers both arrive as `404` and render the same unavailable detail, matching BR-001. List failures surface the existing recoverable error state; an empty successful response is data, distinguished from the globally-empty catalog by the unfiltered-query check.

## Checks

| Check                  | Command or action                                                                                              | Actual result                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Discovery HTTP adapter | `npx vitest run src/features/workshops/data/http/workshopService.test.ts`                                        | PASS, 6 tests: params/date conversion, cursor following, mapping, featured degradation, 404 vs transient failure |
| Mock regressions       | `npx vitest run src/features/workshops`                                                                          | PASS: existing model/service suites unchanged                                                                     |
| Full web checks        | `npm run verify`                                                                                                 | PASS, lint, typecheck, Vitest suite and production build                                                          |
| Browser journeys       | `npm run test:e2e` (test-mode server)                                                                            | PASS: existing MOCK journeys unchanged                                                                            |
| Target environment     | Real catalog/detail/search reads against `http://localhost`                                                      | PASS (manual); human manual test on 2026-12-16 (see acceptance below)                                                                                        |
| Human acceptance       | Catalog, filters, paging, detail and sign-in return on the target environment                                    | User confirmed finalized on 2026-12-16; `ACCEPTED` revision 1 (see acceptance below)        |

## Human INTEGRATION Verification and Acceptance: 2026-12-16

- **Decision:** `ACCEPTED`, acceptance revision 1, Web / `INTEGRATION` /
  `web-workshop-discovery`, scoped to the manually verified catalog list,
  search/filter, paging and public detail behavior on the local target
  environment.
- **Reviewed revision:** branch `feat/web-student-onboarding-integration`
  including the HTTP adapter, pagination/filter presentation corrections and
  the workers index-reconciliation job; automated checks pass on that
  revision (see Checks).
- **Human evidence:** the user manually verified integrated discovery against
  the local target environment (including investigating catalog visibility
  after direct database edits, which led to the reconciliation job), gave
  presentation feedback on pagination-button disabled states and filter
  popover dismissal, and then confirmed the capability is finalized. Covered:
  catalog browse, text search, price/date filters, paging boundaries, detail
  by slug, unavailable detail, and sign-in return. Registration/payment
  actions on detail remain outside this acceptance (their own features).
- **Pending:** integrated browser automation against the live backend, real
  200% zoom, screen-reader certification and production deployment remain
  `NOT RUN`. The manual results are user-reported evidence, not agent-run
  accessibility certification.
- **Boundary:** this accepts the `web-workshop-discovery` integration scope
  only. Registration, payment and ticket flows remain unintegrated. No
  blocking finding remains in the accepted scope.

Human acceptance of the remaining integration scope is a separate decision.
