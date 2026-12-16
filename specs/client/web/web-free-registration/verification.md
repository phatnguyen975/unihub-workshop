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
> **Status:** `VERIFICATION_PENDING` - integration plan approved on branch `feat/web-registration-payments-integration`; implementation pending. No HTTP adapter or integration check has been run.

The accepted MOCK baseline above remains unchanged. This section will record
commands, targets, actual results and human decisions for the HTTP adapter
(`POST /api/v1/registrations` free branch with `Idempotency-Key`).

| Check | Command or action | Actual result |
| --- | --- | --- |
| Free registration HTTP adapter (WFRI-T02) | Planned adapter tests (success, QR, idempotency) | `NOT_RUN` |
| 409/422/403/404/429 error classification | Planned adapter tests | `NOT_RUN` |
| Session/offline/retry and stable key | Planned authorized API + adapter tests | `NOT_RUN` |
| Workshop id and active lookup (WFRI-T03) | Planned component/composition tests | `NOT_RUN` |
| Mock regressions | Existing registrations model/service/component suites | `NOT_RUN` |
| Full web checks | `npm run verify` | `NOT_RUN` |
| Browser regressions | Existing free-registration Playwright suite | `NOT_RUN` (MOCK E2E previously pending port `4173`) |
| Target free journey | Manual verification against `http://localhost` | `NOT_RUN` |
| Human `INTEGRATION` acceptance | Explicit capability-scoped decision | `NOT_RUN` |
