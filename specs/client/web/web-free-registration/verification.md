# Verification and Acceptance: Free Workshop Registration

> **Capability:** `web-free-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Spec Revision:** 1  
> **Prototype Revision:** 1  
> **Task Plan Revision:** 1  
> **UI Baseline:** `docs/client/web/ui-design.md` revision 6  

## Automated Verification (`MOCK` Mode)

| Check | Command (from `apps/web/`) | Result | Notes |
| --- | --- | --- | --- |
| Format | `npm run format:check` | `PASSED` | All matched files use Prettier code style |
| Lint & Boundaries | `npm run lint` | `PASSED` | ESLint & module boundary rules passed |
| Typecheck | `npm run typecheck` | `PASSED` | Strict TypeScript (`tsc -b`) passed |
| Unit & Component Tests | `npm test` | `PASSED` | 24 test files, 129 tests passed |
| Production Build | `npm run build` | `PASSED` | Vite production bundle built cleanly |
| Playwright E2E | `npm run test:e2e` | `PENDING` | Blocked by local port `127.0.0.1:4173` already in use |

## Human MOCK Acceptance (2026-12-07)

- **Decision:** `ACCEPTED` (Acceptance Revision 1) on branch `feat/web-free-registration` (`f0b9ce7`).
- **Scope:** Web `MOCK` implementation of `web-free-registration` (`WFR-T01` through `WFR-T04`).
- **Notes:** No live API integration is started.

## INTEGRATION - Free Workshop Registration HTTP

> **Platform / mode / scope:** Web / `INTEGRATION` / `web-free-registration`<br>
> **Contract:** [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED` 2026-10-13) with the additive paid branch in [`paid-workshop-registration`](../../../../contracts/http/features/paid-workshop-registration.md)<br>
> **Integration plan:** [integration-plan.md](integration-plan.md) (`APPROVED`, revision 1 on 2026-12-16)<br>
> **Status:** `AUTOMATED_CHECKS_PASSED` - integration implemented on branch `feat/web-registration-payments-integration` on 2026-12-18; target-environment manual checks and human acceptance pending.

The accepted MOCK baseline above remains unchanged. This section records
commands, targets and actual results for the HTTP adapter
(`POST /api/v1/registrations` free branch with `Idempotency-Key`) on
2026-12-18.

| Check | Command or action | Actual result |
| --- | --- | --- |
| Free registration HTTP adapter (WFRI-T02) | `npm test -- --run src/features/registrations/data/http/walletService.test.ts` (success mapping from workshop snapshot + QR, verbatim `Idempotency-Key`, mismatched/malformed `201` never fabricates a ticket) | `PASS` |
| 409/422/403/404/429 error classification | Same adapter suite (already-registered resolved via active lookup, capacity-full, schedule-overlap, not-published/already-started/paid-workshop, forbidden, rate-limited retry hint, ambiguous outcomes stay `unavailable`) | `PASS` |
| Session/offline/retry and stable key | Same adapter suite (`401` -> `session-expired`, network -> `offline`, timeout -> `unavailable`, exactly one mutation request, abort signal forwarded) plus dialog retry test reusing the same key | `PASS` |
| Workshop id and active lookup (WFRI-T03) | Dialog component test (passes discovery `workshopId`) plus mock free-registration suite (`ws-new-free-workshop` identity, `ws-design-sprint` duplicate resolution) | `PASS` |
| Mock regressions | Full Vitest suite (existing registrations model/service/component and all other suites) | `PASS` - 46 files, 342 tests |
| Full web checks | `npm run verify` in `apps/web` (`eslint .`, `tsc -b`, `vitest run`, `vite build`) plus `npm run format:check` | `PASS` (`vitest` 46 files / 342 tests; `vite build` succeeded with existing large-chunk warning) |
| Registered-state recognition | Target defect reported 2026-12-18: a registered workshop still showed Register/dialog on its detail page. Shared list reads now run on a combined signal aborted only when every subscriber aborts (a StrictMode remount of one action no longer poisons the active lookup for the others), and discovery cards badge registered workshops at the top-right. Adapter coalescing/abort tests + `WorkshopDiscovery` badge tests | `PASS` (automated); target re-check pending (`F07-UI-03`) |
| Registration rate limiting | Backend tier now matches only `POST /api/v1/registrations/**` (reads use the default tier; bucket keys are per-tier) verified by `RateLimitFilter*Test` and the full backend unit suite (245 suites, 1845 tests); web coalesces concurrent list/metadata reads and maps read `429` to a rate-limited state with the retry hint | `PASS` (automated); target re-check pending |
| Previously-failed idempotency key (`409`) | Target defect reported 2026-12-18: first `422` already-started, retry with the same key returned `409` previously-failed, which mapped to generic `unavailable`. Adapter now retries exactly once with a fresh key only for that definitive outcome and surfaces the real result (adapter tests: fresh-key success, fresh-key `422` already-started, stop after one retry) | `PASS` (automated); target re-check pending |
| Browser regressions | Existing free-registration Playwright suite | `NOT_RUN` (MOCK E2E previously pending port `4173`) |
| Target free journey | Manual verification against `http://localhost` using the [root verification checklist](../../../../INTEGRATION-VERIFICATION-PLAN.md#5-feature-07--web-free-registration) | `NOT_RUN` |
| Human `INTEGRATION` acceptance | Explicit capability-scoped decision | `NOT_RUN` |
