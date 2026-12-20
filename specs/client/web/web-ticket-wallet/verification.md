# Verification Record: `web-ticket-wallet`

> **Mode:** `MOCK`  
> **Bundle:** Spec rev 1, Prototype rev 1, Task Plan rev 1

## Automated Checks

- `npm run format:check`: Passed
- `npm run verify` (`eslint .`, `tsc -b`, `vitest run`, `vite build`): Passed (22 test files, 123 tests)
- `tests/journeys/ticket-wallet.spec.ts`: Added for Playwright E2E journey, PNG download, 1440px centering, and 320px overflow check.

## Human MOCK Acceptance

- **Status:** `ACCEPTED` (2026-12-07)
- **Scope:** `web-ticket-wallet` Web / `MOCK` (Spec rev 1, Prototype rev 1, Task Plan rev 1)
- **Notes:** User reviewed and accepted the implementation on `feat/web-ticket-wallet` after aligning student mock ID, header dropdown, prototype tab/card layout, `--brand` colors, and card hover styling.

## Pending Human Checks

- Real browser 200% zoom inspection
- Real screen-reader output verification
- Actual QR code scanning with mobile app/reader
- Explicit human `MOCK` acceptance decision

## INTEGRATION - Ticket Wallet HTTP

> **Platform / mode / scope:** Web / `INTEGRATION` / `web-ticket-wallet`<br>
> **Contracts:** [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md), [`paid-workshop-registration`](../../../../contracts/http/features/paid-workshop-registration.md) and [`registration-reconciliation-and-cancellation`](../../../../contracts/http/features/registration-reconciliation-and-cancellation.md), all `APPROVED`<br>
> **Integration plan:** [integration-plan.md](integration-plan.md) (`APPROVED`, revision 1 on 2026-12-16)<br>
> **Status:** `ACCEPTED` - integration implemented and accepted on branch `feat/web-registration-payments-integration`; human acceptance recorded below on 2026-12-18.

The accepted MOCK baseline above remains unchanged. Commands, targets
and actual results for the HTTP adapter
(`GET /api/v1/registrations/me`, `GET /api/v1/registrations/{id}`) were
recorded on 2026-12-17, with the follow-up internal refactor checks and
human integration decision recorded on 2026-12-18.

| Check | Command or action | Actual result |
| --- | --- | --- |
| Wallet HTTP adapter (WTI-T02) | `npm test -- --run src/features/registrations/data/http/walletService.test.ts` (covers cursor following, metadata cache/fallback, local tabs/totals/paging, detail QR mapping, malformed bodies) | `PASS` - 13 tests passed |
| Ownership/malformed detail indistinguishability | Same adapter suite: `400`/`403`/`404`, malformed payload/id and foreign student collapse to `{kind:"unavailable"}` | `PASS` |
| Session refresh/expiry behavior | `npm test -- --run src/app/services/composition.test.ts` (shared session login -> wallet read, refresh-once replay, rejected refresh clears session and returns `session-expired`; download-session check uses session state only) | `PASS` |
| Runtime composition, mock/mock scenarios and active lookup (WTI-T01/T03) | Same composition suite plus mock wallet/action component suites; shared transport/session across identity, workshops, registrations and payments; `workshopId`-keyed active lookup; injected/browser clock; DEV scenario listeners mock-only | `PASS` |
| Mock regressions | Full Vitest suite (existing wallet model/service/component and all other suites) | `PASS` - 45 files, 324 tests |
| Full web checks | `npm run verify` in `apps/web` (`eslint .`, `tsc -b`, `vitest run`, `vite build`) | `PASS` (`vitest` 45 files / 324 tests; `vite build` succeeded with existing large-chunk warning) |
| Refactor pass | `npm run format:check` and `npm run verify` in `apps/web` after simplifying the wallet HTTP transport classification and wire mapping | `PASS` - Prettier clean; ESLint, TypeScript, Vitest (45 files, 324 tests) and production build passed on 2026-12-18 |
| Target wallet journeys | Manual verification against `http://localhost` using the [root verification checklist](../../../../INTEGRATION-VERIFICATION-PLAN.md#4-feature-06--web-ticket-wallet) | `PASS` - human-reported checklist completed 2026-12-18 |
| Human `INTEGRATION` acceptance | Explicit capability-scoped decision | `ACCEPTED` on 2026-12-18 (see below) |

## Human INTEGRATION Acceptance

- **Status:** `ACCEPTED` (2026-12-18)
- **Scope:** `web-ticket-wallet` Web / `INTEGRATION` revision 1 on branch `feat/web-registration-payments-integration`, limited to the student ticket-wallet HTTP read surface delivered by WTI-T01 to WTI-T03 (`GET /api/v1/registrations/me`, `GET /api/v1/registrations/{id}`, active lookup, QR/download session behavior and runtime composition).
- **Decision:** The user reviewed the integrated feature 06 code on the target environment, completed the environment/data setup plus `F06-UI-01` to `F06-UI-16`, `F06-API-01` to `F06-API-09` and the automated-command checklist in [INTEGRATION-VERIFICATION-PLAN.md](../../../../INTEGRATION-VERIFICATION-PLAN.md#4-feature-06--web-ticket-wallet), and confirmed acceptance to close feature 06 and proceed to feature 07.
- **Evidence:** Human-reported target checklist above; automated `npm run verify` passed on 2026-12-17 (45 test files, 324 tests, ESLint, TypeScript and production build).
- **Pending, outside this acceptance:** integrated browser automation/Playwright target runs, real 200% zoom, screen-reader certification, real QR scanning and deployment remain `NOT_RUN` and are separate decisions.
