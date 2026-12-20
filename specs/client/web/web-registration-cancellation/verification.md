# Verification and Acceptance: Registration Cancellation

> **Capability:** `web-registration-cancellation`<br>
> **Platform / Mode:** Web / `MOCK`<br>
> **Status (MOCK):** `VERIFICATION_PENDING` (no capability verification record or human MOCK acceptance was recorded at delivery; SPEC header approval and catalog row are inconsistent)<br>
> **Revision:** 1<br>
> **Spec / Prototype / Tasks:** `SPEC.md` rev 1, `prototype-review.md` rev 1, `tasks.md` rev 1<br>
> **Integration plan:** [integration-plan.md](integration-plan.md) (`APPROVED`, revision 1 on 2026-12-16)

## Historical MOCK Record (2026-12-08 delivery)

This file was created during the branch documentation pass on
`feat/web-registration-payments-integration` to align
`web-registration-cancellation` with the other registration/payment
capabilities. It records what is actually evidenced and does not claim
unrecorded checks as passing.

- **Approval state inconsistency:** `SPEC.md` header recorded "Approval: Pending
  human review of spec revision 1, prototype revision 1 and task-plan revision
  1 as one Web / `MOCK` bundle before `client-build`", while the delivery
  catalog row recorded `DONE` / `VERIFIED` on 2026-12-08 and tasks `T-01`
  through `T-06` are checked complete in [tasks.md](tasks.md). A human decision
  is required to confirm the bundle approval and MOCK acceptance; the
  documentation pass only reconciles the recorded status without inventing an
  approval date.
- **Implementation history:** commits `d2c76a3` (domain model), `7f2a43e`
  (service/mock), `4d7beec` (dialog/UI fixes) and subsequent delivery commits
  merged through pull request #59.
- **Recorded automated command output:** none was captured in a capability
  verification artifact at delivery.
- **Human MOCK acceptance:** `NOT RECORDED` in the delivery catalog; no
  `MOCK Acceptance` line exists for this capability. Human confirmation is
  required before integration can treat MOCK acceptance as passed (see the
  integration plan readiness table).
- **Delivery catalog history:** the capability row recorded `DONE` /
  `VERIFIED` / Integration `NOT_STARTED` prior to this documentation pass.

## Pending MOCK Checks

- Human reconciliation of bundle approval (`SPEC.md` header) versus
  `DONE` / `VERIFIED` catalog state and explicit `MOCK` acceptance decision.
- Existing Playwright cancellation/ticket coverage and final `npm run verify`
  / `npm run verify:all` results for the current revision are not recorded in
  this artifact.
- Real browser 200% zoom, screen-reader output and visual review remain
  pending human checks.

## INTEGRATION - Registration Cancellation HTTP

> **Platform / mode / scope:** Web / `INTEGRATION` / `web-registration-cancellation`<br>
> **Contracts:** [`registration-reconciliation-and-cancellation`](../../../../contracts/http/features/registration-reconciliation-and-cancellation.md) (`APPROVED`, last revised 2026-10-18) and the read/detail contract in [`free-workshop-registration`](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED` 2026-10-13)<br>
> **Integration plan:** [integration-plan.md](integration-plan.md) (`APPROVED`, revision 1 on 2026-12-16)<br>
> **Status:** `ACCEPTED` - acceptance revision 1 on 2026-12-20 on branch `feat/web-registration-payments-integration`.

MOCK acceptance and integration are recorded separately; this section records commands, targets, actual results and human decisions for the cancellation adapter and canonical reconciliation reads.

| Check | Command or action | Actual result |
| --- | --- | --- |
| Cancellation HTTP adapter (WCI-T02) | `npm test -- src/features/registrations/data/http/walletService.test.ts` | `PASS` (34 tests) |
| Transition reconciliation (`422` + canonical read) | `walletService.test.ts` | `PASS` |
| Ownership/missing indistinguishability | `walletService.test.ts` (`403`/`404` -> `unavailable`) | `PASS` |
| Retry/idempotency and session expiry | `walletService.test.ts` (`409`/`429`/`401`/`network`) | `PASS` |
| Wallet reconciliation on cancel/identity switch (WCI-T03) | `CancelRegistrationDialog.test.tsx` + `TicketDetail.test.tsx` | `PASS` |
| Mock regressions | Existing cancellation model/service/component suites | `PASS` |
| Full web checks | `npm run verify` | `PASS` (48 test files, 357 tests, lint, typecheck, build) |
| Browser regressions | Existing cancellation/ticket Playwright coverage | `NOT_RUN` |
| Target cancellation journey | Manual verification against `http://localhost` (including paid refund) | `PASS` |
| Human `INTEGRATION` acceptance | Explicit capability-scoped decision | `ACCEPTED` (2026-12-20) |
