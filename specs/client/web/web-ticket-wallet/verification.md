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
> **Status:** `AUTOMATED_CHECKS_PASSED` - integration implemented on branch `feat/web-registration-payments-integration` on 2026-12-17; target-environment manual checks and human acceptance pending.

The accepted MOCK baseline above remains unchanged. This section records
commands, targets and actual results for the HTTP adapter
(`GET /api/v1/registrations/me`, `GET /api/v1/registrations/{id}`) on
2026-12-17.

| Check | Command or action | Actual result |
| --- | --- | --- |
| Wallet HTTP adapter (WTI-T02) | `npm test -- --run src/features/registrations/data/http/walletService.test.ts` (covers cursor following, metadata cache/fallback, local tabs/totals/paging, detail QR mapping, malformed bodies) | `PASS` - 15 tests passed |
| Ownership/malformed detail indistinguishability | Same adapter suite: `400`/`403`/`404`, malformed payload/id and foreign student collapse to `{kind:"unavailable"}` | `PASS` |
| Session refresh/expiry behavior | `npm test -- --run src/app/services/composition.test.ts` (shared session login -> wallet read, refresh-once replay, rejected refresh clears session and returns `session-expired`; download-session check uses session state only) | `PASS` |
| Runtime composition, mock/mock scenarios and active lookup (WTI-T01/T03) | Same composition suite plus mock wallet/action component suites; shared transport/session across identity, workshops, registrations and payments; `workshopId`-keyed active lookup; injected/browser clock; DEV scenario listeners mock-only | `PASS` |
| Mock regressions | Full Vitest suite (existing wallet model/service/component and all other suites) | `PASS` - 45 files, 324 tests |
| Full web checks | `npm run verify` in `apps/web` (`eslint .`, `tsc -b`, `vitest run`, `vite build`) | `PASS` (`vitest` 45 files / 324 tests; `vite build` succeeded with existing large-chunk warning) |
| Target wallet journeys | Manual verification against `http://localhost` | `NOT_RUN` - no target environment run performed |
| Human `INTEGRATION` acceptance | Explicit capability-scoped decision | `NOT_RUN` |
