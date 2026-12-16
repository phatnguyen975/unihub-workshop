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
> **Status:** `VERIFICATION_PENDING` - integration plan approved on branch `feat/web-registration-payments-integration`; implementation pending. No HTTP adapter or integration check has been run.

The accepted MOCK baseline above remains unchanged. This section will record
commands, targets, actual results and human decisions for the HTTP adapter
(`GET /api/v1/registrations/me`, `GET /api/v1/registrations/{id}`).

| Check | Command or action | Actual result |
| --- | --- | --- |
| Wallet HTTP adapter (WTI-T02) | Planned adapter tests | `NOT_RUN` |
| Ownership/malformed detail indistinguishability | Planned adapter tests | `NOT_RUN` |
| Session refresh/expiry behavior | Planned authorized API + adapter tests | `NOT_RUN` |
| Runtime composition and clock/active lookup (WTI-T03) | Planned composition/component tests | `NOT_RUN` |
| Mock regressions | Existing wallet model/service/component suites | `NOT_RUN` |
| Full web checks | `npm run verify` | `NOT_RUN` |
| Target wallet journeys | Manual verification against `http://localhost` | `NOT_RUN` |
| Human `INTEGRATION` acceptance | Explicit capability-scoped decision | `NOT_RUN` |
