# Task Plan: Free Workshop Registration

> **Capability:** `web-free-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Compatible Bundle:** `SPEC.md` revision 1, `prototype/` + `prototype-review.md` revision 1  
> **Experience/UI Baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum  
> **Approval:** Human approved `SPEC.md` revision 1, `prototype/` + `prototype-review.md` revision 1, and `tasks.md` revision 1 as one coherent Web / `MOCK` bundle on 2026-12-07 and authorized `client-build`.

## Prerequisite Output Records

| Producer Capability      | Consumed Output                                                                      | Approved Revision / Evidence                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `web-access`             | Session restoration, `STUDENT` role identity, `?next=` return intent, expiry flow    | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK `72d1160`                                   |
| `web-workshop-discovery` | `/workshops/:slug` detail view, advisory `seats`, visitor sign-in redirect           | `SPEC.md` rev 1, `tasks.md` rev 1, `VERIFIED` / `DONE`                                       |
| `web-ticket-wallet`      | `/tickets` & `/tickets/:id` views, `WalletService`, `WALLET_FIXTURES`, `QrTicket`    | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK (`feat/web-ticket-wallet`)                  |

## Vertical Slices and Tasks

### `WFR-T01`: Free Registration Model, Service Contract & Mock Store Sync

- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/registrations/model/freeRegistration.ts` (and `.test.ts`)
  - `apps/web/src/features/registrations/services/contract.ts`
  - `apps/web/src/features/registrations/data/mock/walletService.ts` (and `.test.ts`)
  - `apps/web/src/features/registrations/index.ts`
- **Implementation:**
  - Define `FreeRegistrationInput`, `FreeRegistrationResult` discriminated union (`confirmed`, `already-registered`, `capacity-full`, `schedule-overlap`, `not-eligible`, `rate-limited`, `unavailable`, `offline`, `session-expired`), and `idempotencyKey` helper.
  - Extend `WalletService` (or export `RegistrationService` methods on the mock service) with `findActiveRegistrationForWorkshop(studentId, workshopSlug)` and `registerFreeWorkshop(input, signal)`.
  - Implement deterministic mock scenarios (`happy`, `slow`, `capacity-full`, `already-registered`, `schedule-overlap`, `rate-limited`, `unavailable`, `offline`, `session-expired`), idempotent replay by `idempotencyKey`, and in-memory persistence into the student's mock wallet records so `listRegistrations` / `getRegistration` immediately reflect newly confirmed tickets.
- **Observable Acceptance:** `AC-003`, `AC-004`, `AC-007`, `AC-008` (service-level unit tests pass for all scenarios, idempotency replay, and student isolation).

### `WFR-T02`: Free Registration Dialog & Bilingual Copy

- **Depends on:** `WFR-T01`
- **File Scope:**
  - `apps/web/src/features/registrations/ui/FreeRegistrationDialog.tsx` (and `.test.tsx`)
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
  - `apps/web/src/features/registrations/index.ts`
- **Implementation:**
  - Build `FreeRegistrationDialog` using native `<dialog>`, `CloseButton`, `useLocale`, and existing `.btn` / `.notice` / `.dialog-actions` styles.
  - Manage per-dialog `idempotencyKey` (generated on open, reused on transient retry, cleared on close), submitting/disabled state (blocking Escape/double-submit while in-flight), `CONFIRMED` success view with **View ticket** (`/tickets/:id`) and **Close**, and localized inline error alerts for all recoverable failures + `session-expired` callback.
- **Observable Acceptance:** `AC-002`, `AC-003`, `AC-004`, `AC-007`, `AC-008`, `AC-011`.

### `WFR-T03`: Workshop Detail Sidebar Seam & App Composition

- **Depends on:** `WFR-T01`, `WFR-T02`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/WorkshopDiscovery.tsx` (add optional render/action slot prop for student registration CTA without importing `features/registrations`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (compose `WorkshopDiscovery` with `FreeRegistrationAction` / `walletService` and `identity`)
  - `apps/web/src/app/review/ReviewTools.tsx` (expose `free-registration` / wallet mock scenarios if needed for `DEV` review)
  - `apps/web/src/features/registrations/ui/FreeRegistrationAction.tsx` (or within `registrations/ui/` + `.test.tsx`)
- **Implementation:**
  - Replace the `"Registration is not available in this preview."` placeholder for `STUDENT` on `/workshops/:slug` via an injected prop/slot from `AppRoutes`:
    - `price === 0` & `seats > 0` & not registered → **Register for free** button opening `FreeRegistrationDialog`.
    - Active registration exists (`CONFIRMED` or `PENDING`) → status badge + **View ticket** link to `/tickets/:id`.
    - `price > 0` → paid registration preview notice.
    - `seats === 0` → sold-out indicator, no registration CTA.
  - Keep ESLint import boundaries clean (`workshops` never imports `registrations`).
- **Observable Acceptance:** `AC-001`, `AC-005`, `AC-006`, `AC-009`, `AC-010`.

### `WFR-T04`: End-to-End Browser & Accessibility Verification

- **Depends on:** `WFR-T03`
- **File Scope:**
  - `apps/web/tests/journeys/free-registration.spec.ts`
- **Implementation:**
  - Add Playwright E2E tests covering `WJ-01` (visitor → `/login?next=...` → return to workshop detail → **Register for free** → **Confirm registration** → **View ticket** at `/tickets/:id`), already-registered state, paid/full guards, `slow` double-submit guard, error recovery/retry, keyboard/Escape/focus restoration, and axe-core accessibility + no horizontal overflow at 1440x900 and 390x844.
- **Observable Acceptance:** `AC-001`–`AC-010` verified in Chromium production preview.

## Verification Matrix

| Check Type          | Command (from `apps/web/`) | Scope & Evidence                                                                 |
| ------------------- | -------------------------- | -------------------------------------------------------------------------------- |
| Format & Lint       | `npm run format:check`     | Prettier formatting across modified web files                                    |
| Code & Unit/Comp    | `npm run verify`           | ESLint boundaries, `tsc` strict typecheck, Vitest unit/component tests, Vite build |
| Browser E2E & A11y  | `npm run verify:all`       | `verify` + Playwright Chromium journeys (`1440x900`, `390x844`) & axe-core       |
| Human Visual Review | Manual                     | Light/dark theme contrast, EN/VI copy, 200% zoom & screen reader check (`AC-009`–`AC-011`) |
