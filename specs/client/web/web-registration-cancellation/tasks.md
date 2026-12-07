# Task Plan: Registration Cancellation

> **Capability:** `web-registration-cancellation`<br>
> **Platform/Mode:** Web / `MOCK`<br>
> **Status:** `DRAFT`<br>
> **Revision:** 1<br>
> **Spec:** `specs/client/web/web-registration-cancellation/SPEC.md` (Revision 1)<br>
> **Prototype:** `specs/client/web/web-registration-cancellation/prototype/index.html` (Revision 1)<br>
> **Source Owner:** `apps/web/src/features/registrations/`

## Implementation Tasks

| ID   | Task                                                                                                                                                                                                      | Target Files                                                                                               | Verification                                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| T-01 | **Cancellation domain model & eligibility helpers:** Add pure eligibility check (`CONFIRMED` and `now < startsAt`), reason validation (trim, max 1000 chars), and idempotency key helper.                 | `apps/web/src/features/registrations/model/cancellation.ts`, `cancellation.test.ts`                        | Unit tests (`npm test`)                          |
| T-02 | **Service contract & deterministic mock:** Extend registration service contract with `cancelRegistration({ registrationId, reason?, idempotencyKey })` and implement resettable mock + wallet cache sync. | `apps/web/src/features/registrations/services/contract.ts`, `data/mock/walletService.ts`, `fixtures.ts`    | Unit tests (`walletService.test.ts`)             |
| T-03 | **Localization (EN/VI):** Add cancellation eligibility, impact summary, reason field, validation, and error/success copy to EN and VI dictionaries.                                                       | `apps/web/src/shared/i18n/` (or feature i18n keys)                                                         | Typecheck + component tests                      |
| T-04 | **Impact confirmation dialog UI:** Build accessible `CancelRegistrationDialog` (mobile-first, impact list with 100% refund for paid, optional reason + counter, in-flight lock, error/retry).             | `apps/web/src/features/registrations/ui/CancelRegistrationDialog.tsx`, `CancelRegistrationDialog.test.tsx` | Component tests (RTL + keyboard/a11y assertions) |
| T-05 | **TicketDetail integration:** Integrate cancellation eligibility section, dialog trigger, success banner, QR removal, and `CANCELED` state reconciliation into `TicketDetail.tsx`.                        | `apps/web/src/features/registrations/ui/TicketDetail.tsx`, `TicketDetail.test.tsx`                         | Component tests + `npm run verify`               |
| T-06 | **Browser & visual verification:** Run `npm run format`, `npm run format:check`, `npm run verify`, and Playwright E2E/responsive checks (320/390/768/1440 px, EN/VI, light/dark).                         | `apps/web/e2e/` (if applicable)                                                                            | `npm run verify:all`                             |

## Completion Criteria

- All unit, component, and browser checks pass without skipped assertions.
- `npm run format:check` and `npm run verify` pass in `apps/web/`.
- All acceptance criteria (`AC-001` – `AC-008`) in `SPEC.md` are covered.
