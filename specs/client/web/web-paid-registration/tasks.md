# Task Plan: Paid Workshop Registration

> **Capability:** `web-paid-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Status:** `DRAFT`  
> **Revision:** 1  
> **Compatible Bundle:** `SPEC.md` revision 1 (approved 2026-12-07), `prototype/` + `prototype-review.md` revision 1 (approved 2026-12-07)  
> **Experience/UI Baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum  
> **Approval:** Pending — this task plan is submitted for human approval as the final artifact of the coherent Web / `MOCK` bundle. No implementation is authorized until the complete bundle is approved.

## Dependency Order

### Prerequisite Output Records

| Producer Capability      | Consumed Output                                                                                    | Approved Revision / Evidence                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `web-access`             | Session restoration, `STUDENT` identity, safe `?next=` return intent, session-expiry handling      | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK `72d1160`         |
| `web-workshop-discovery` | `/workshops`, `/workshops/:slug`, published paid workshop data, advisory seats, visitor sign-in CTA | `SPEC.md` rev 1, `tasks.md` rev 1, `VERIFIED` / `DONE`             |
| `web-ticket-wallet`      | `/tickets`, `/tickets/:id`, `WalletService`, mock wallet store, ticket detail rendering              | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK                   |

All three prerequisites are available for this slice. The capability remains `WAITING_BUNDLE` until this `tasks.md` revision is human-approved; approval of this document does not mark prerequisite implementation as new work.

### Source Ownership

- Primary owner: `apps/web/src/features/registrations/` (`model`, `services`, `data/mock`, `ui`).
- Payment UI is owned by `registrations`/`payments` behavior; no separate runtime module is required because the MOCK uses the same `WalletService` adapter.
- Cross-feature composition belongs to `apps/web/src/app/routes/AppRoutes.tsx` and `apps/web/src/app/review/ReviewTools.tsx`.
- `features/workshops/` receives only additive model/fixture fields (`workshopId`, `currency`, future paid dates). It must not import `registrations` or `payments`.
- Source guide: `docs/client/web/source-structure.md`; tooling: `docs/client/web/tooling.md`.
- Execution order: `WPR-T01` → `WPR-T02` → `WPR-T03` → `WPR-T04` → `WPR-T05`.

## Vertical Slices

### `WPR-T01`: Paid Registration Model, Service Contract, Mock Engine and Workshop Identity

- [ ] Define paid reservation/payment models, extend the wallet adapter, and make the mock deterministic and idempotent.
  - **Depends on:** None.
  - **File scope:**
    - `apps/web/src/features/workshops/model/discovery.ts` and `discovery.test.ts`
    - `apps/web/src/features/workshops/data/mock/fixtures.json`
    - `apps/web/src/features/registrations/model/paidRegistration.ts` (new) and `.test.ts`
    - `apps/web/src/features/registrations/model/wallet.ts` and `wallet.test.ts`
    - `apps/web/src/features/registrations/services/contract.ts`
    - `apps/web/src/features/registrations/data/mock/walletService.ts` and `.test.ts`
    - `apps/web/src/features/registrations/data/mock/fixtures.ts` (paid scenario seeds, if needed)
    - `apps/web/src/features/registrations/index.ts`
  - **Implementation:**
    - Add `workshopId: string` and `currency: string` to `Workshop`; populate all fixtures with stable `ws-<slug>` ids and the existing `VND` currency. Move `ai-lab` and `design-clinic` to future dates relative to `WALLET_MOCK_NOW` (2026-12-20/21) so the not-started rule is honest. Keep discovery filtering, pagination and featured behavior unchanged.
    - Define `PaidReservationInput`, `PaidReservation`, `PaidReservationResult` and `PaymentAttemptResult` with the discriminated variants from the approved spec (`reserved`, `already-registered`, `capacity-full`, `schedule-overlap`, `not-eligible`, `in-flight`, `rate-limited`, `unavailable`, `offline`, `session-expired`; `confirmed`, `pending`, `failed`, `timed-out`, `unavailable`, `offline`, `session-expired`).
    - Add optional `priceAtRegistration` and `currency` to `RegistrationDetail` so a resumed `PENDING` reservation can still display the locked amount after the dialog is closed. Existing wallet views must tolerate their absence.
    - Extend `WalletService` with `reservePaidWorkshop(input, signal)` and `payReservation(input, signal)`; reuse the existing `scenario(name)` control (the spec explicitly reuses it) rather than adding a parallel paid-scenario API.
    - Implement one in-memory paid reservation store consistent with `WALLET_FIXTURES`: generate UUID-shaped registration ids, enforce one active registration per student/workshop, decrement/restore advisory seats, cache results by `studentId + idempotencyKey`, and append confirmed records so `getRegistration`, `findActiveRegistrationForWorkshop` and the wallet render the new ticket immediately.
    - Keep the mock payment handle (client-secret analogue) in a module-local map only; never add it to `RegistrationDetail`, URLs, storage, logs or test snapshots.
    - Implement the spec's deterministic scenario names through `scenario(name)`: `paid-happy` (default), `paid-slow`, `payment-failed`, `payment-pending`, `payment-pending-then-confirmed`, `payment-timeout`, `capacity-full`, `already-registered`, `schedule-overlap`, `in-flight`, `rate-limited`, `unavailable`, `offline`, `session-expired`. `offline` and `session-expired` intentionally share the existing wallet names because the spec reuses one scenario channel; every other name is paid-specific. Add the prototype's pre-seeded fixture states `existing-pending` and `existing-confirmed` so `S03`/`S04` are reviewable; they seed registrations rather than changing the selectable scenario set.
    - Make `in-flight` reject once per idempotency key and succeed on retry; `payment-pending` keeps `PENDING`; `payment-pending-then-confirmed` transitions on the first status read; `payment-timeout` resolves to `FAILED`/expired without a ticket and restores the seat. `already-registered` returns `registrationStatus` plus a non-null `existingRegistrationId`. Only a canonical `CONFIRMED` record may carry a `ticket`.
  - **Observable Acceptance:** `AC-003`, `AC-004`, `AC-006`, `AC-007`, `AC-008`, `AC-010`, `AC-013`, `AC-015` at service level; price snapshot, seat accounting, student isolation and idempotent replay are proven by unit tests.
  - **Test-first:** Add failing Vitest cases for every reservation/payment result, retry-key reuse, duplicate reservation rejection, seat restore, wallet sync, no ticket before confirmation, and `student-2` isolation before implementing the mock.
  - **Verification:** `npm test -- paidRegistration walletService discovery`; `npm run typecheck`; `npm run lint`.

### `WPR-T02`: Paid Dialog Reserve/Pay/Ticket Happy Path, Progress Indicator and Bilingual Copy

- [ ] Deliver the usable reserve → pay → confirmed ticket dialog with the approved progress indicator and no card capture.
  - **Depends on:** `WPR-T01`.
  - **File scope:**
    - `apps/web/src/features/registrations/ui/PaidRegistrationDialog.tsx` (new) and `.test.tsx`
    - `apps/web/src/features/registrations/ui/PaidProgressIndicator.tsx` (new, or a colocated component) and `.test.tsx`
    - `apps/web/src/shared/ui/en.json`
    - `apps/web/src/shared/ui/vi.json`
    - `apps/web/src/features/registrations/index.ts`
  - **Implementation:**
    - Build a native `<dialog>` using `CloseButton`, `useLocale`, existing `.btn`, `.notice`, `.dialog-actions` and semantic tokens.
    - Props: `open`, `studentId`, `workshop` (`workshopId`, `slug`, localized title, start/end, timezone, location, price, currency, seats), `service`, optional `resumeRegistration`, `onClose`, `onConfirmed(registration, advisorySeatsRemaining)`, `onSeatsChanged`, `onSessionExpired`.
    - Reserve stage: order summary, localized date range with timezone, price/currency via `Intl`, Reserve current, Cancel/Reserve seat. Generate one UUIDv4 `idempotencyKey` on open; disable duplicate submission; block Escape/backdrop while in flight.
    - Pay stage: locked price snapshot, reservation reference, generic expiry notice with no countdown, Reserve complete/Pay current, and a single **Pay {amount}** action. Render no card number, expiry, CVC or provider fields.
    - Confirmed stage: success summary, all stages complete with Ticket current, **View ticket** link to `/tickets/:id`, **Close**; notify the action so the sidebar and wallet reflect the confirmed ticket.
    - Progress indicator: connected three-label **Reserve → Pay → Ticket**, completed/current/upcoming states, accessible current step (`aria-current`), no numeric labels or checkmarks.
    - Manage focus on open and restore it to the sidebar CTA on close; provide complete EN/VI keys for all new copy.
  - **Observable Acceptance:** `AC-002`, `AC-003`, `AC-004`, `AC-005`, `AC-015`, `AC-016`, `AC-018`.
  - **Test-first:** React Testing Library cases for reserve/pay/confirmed headings, progress current step, absence of payment input fields, single service call on double click, amount formatting, ticket link, and EN/VI labels.
  - **Verification:** `npm test -- PaidRegistrationDialog`; `npm run verify`.

### `WPR-T03`: Paid Action, Detail Composition, Review Toolbar and Free-Flow Regression Cleanup

- [ ] Mount the paid action on paid workshop details, keep free registration unchanged, and expose deterministic paid scenarios to reviewers.
  - **Depends on:** `WPR-T01`, `WPR-T02`.
  - **File scope:**
    - `apps/web/src/features/registrations/ui/PaidRegistrationAction.tsx` (new) and `.test.tsx`
    - `apps/web/src/app/routes/AppRoutes.tsx`
    - `apps/web/src/app/review/ReviewTools.tsx`
    - `apps/web/src/features/registrations/index.ts`
    - `apps/web/tests/journeys/free-registration.spec.ts` (remove the obsolete paid preview-notice assertion; keep the free journey)
  - **Implementation:**
    - `PaidRegistrationAction` loads `findActiveRegistrationForWorkshop` and renders:
      - `CONFIRMED` → confirmed chip + **View ticket** link;
      - `PENDING` → pending chip + **Continue payment** opening the dialog at the Pay stage;
      - `FAILED` → failed chip + **Reserve a seat** for a new attempt;
      - no active registration, `price > 0`, `seats > 0` → **Reserve a seat**;
      - `seats === 0` → no paid CTA (sold-out display remains in `WorkshopDiscovery`);
      - free workshop → no paid CTA.
    - On confirmation, update the local active registration and advisory seat count, then show **View ticket** without a second reservation.
    - Compose in `AppRoutes`: paid workshops render `PaidRegistrationAction`; free workshops keep `FreeRegistrationAction`. Pass `workshopId`/`currency` and navigate to `/login?next=/workshops/<slug>` on session expiry. Do not create feature-to-feature imports.
    - Add a **Paid registration scenario** select to `ReviewTools` listing the spec's paid scenario names with a reset to `paid-happy` and `existing-pending`/`existing-confirmed` seeds. The control dispatches `unihub:paid-scenario`; `AppRoutes` stores `unihub.paid.scenario` and calls the same `walletService.scenario(name)`. Because `offline`/`session-expired` share wallet names, the paid selector takes effect when a paid workshop is open and the reset returns the service to the wallet scenario.
    - Update the free-registration E2E: `ai-lab` no longer shows “Paid registration is not available yet.”; assert the paid CTA instead and move the Escape/focus check to a free workshop so the free capability remains covered.
  - **Observable Acceptance:** `AC-001`, `AC-005`, `AC-009`, `AC-012`, `AC-013`, `AC-014`, `AC-015`.
  - **Test-first:** Component tests for eligible, pending resume, confirmed ticket, failed retry, free and full workshops; E2E update for the free regression.
  - **Verification:** `npm test -- PaidRegistrationAction FreeRegistration`; `npm run verify`; `npm run test:e2e -- free-registration`.

### `WPR-T04`: Pending, Timeout, Failure, Conflict and Session Recovery States

- [ ] Complete the paid dialog’s waiting, retry, conflict and session-expiry behavior without auto-confirmation or duplicate payments.
  - **Depends on:** `WPR-T02`, `WPR-T03`.
  - **File scope:**
    - `apps/web/src/features/registrations/ui/PaidRegistrationDialog.tsx` and `.test.tsx`
    - `apps/web/src/features/registrations/ui/PaidRegistrationAction.tsx` and `.test.tsx`
    - `apps/web/src/shared/ui/en.json`
    - `apps/web/src/shared/ui/vi.json`
  - **Implementation:**
    - `processing` stage: spinner/waiting copy, **Check status**, **Close**, persistent expiry notice, no ticket, no automatic polling or confirmation.
    - **Check status** calls the canonical registration read: `CONFIRMED` opens the success view; `PENDING` keeps waiting; `FAILED`/expired shows the failure/expiry state with **Try again**.
    - `timed-out` stage: expiry/uncertain alert with **Check status** and **Close** and no ticket; only a canonical `CONFIRMED` check opens the success view, and an expired/`FAILED` check then offers **Try again**.
    - `failed` stage: accessible alert, no ticket, **Try again** starts a fresh reserve attempt with a new `idempotencyKey`; the failed reservation is not replayed.
    - Map reserve errors to localized alerts and next actions: capacity full, already registered (view ticket or continue payment when known), schedule overlap, in-flight/retry-after, rate limited, unavailable/offline, session expired. Only transient failures retry with the same key.
    - `session-expired` closes the dialog and invokes the app redirect to `/login?next=/workshops/<slug>`; no local confirmation.
    - Refresh advisory seats after failure/expiry through the action callback; keep displayed availability advisory.
  - **Observable Acceptance:** `AC-006`, `AC-007`, `AC-008`, `AC-010`, `AC-011`, `AC-013`, `AC-015`.
  - **Test-first:** RTL cases for each stage, same-key retry after transient failure, new-key retry after terminal failure, no ticket in any non-confirmed state, and session-expired callback.
  - **Verification:** `npm test -- PaidRegistrationDialog PaidRegistrationAction`; `npm run verify`.

### `WPR-T05`: End-to-End Browser, Accessibility and Responsive Verification

- [ ] Prove the composed paid journey and guards in Chromium against the running web app.
  - **Depends on:** `WPR-T04`.
  - **File scope:**
    - `apps/web/tests/journeys/paid-registration.spec.ts` (new)
    - `apps/web/tests/journeys/free-registration.spec.ts` (final regression state from `WPR-T03`)
  - **Implementation:**
    - Cover `WJ-02`: paid detail → Reserve → Pay → confirmed → **View ticket** at `/tickets/:id` and `/tickets`; assert the new ticket and workshop sidebar state.
    - Cover pending stays pending, pending-then-confirmed via **Check status**, timeout → expired + **Try again**, failed → **Try again**, `in-flight`/`rate-limited`/`unavailable`/`offline` retries, already registered, existing pending resume, session-expired redirect, visitor/organizer/staff guards, free and full workshops.
    - Use the review toolbar or `sessionStorage` to select and reset scenarios deterministically; reset between tests.
    - Verify keyboard Escape/focus restoration, no duplicate submission during `paid-slow`, axe-core scans on detail/reserve/pay/confirmed, and no horizontal overflow at 1440x900 and 390x844 (plus spot checks at 320/768).
    - Record command output, scenario names, viewports and any human visual checks in the capability verification record.
  - **Observable Acceptance:** `AC-001`–`AC-018` at browser level; human-only checks remain pending until review.
  - **Test-first:** Write the failing Playwright journeys and axe assertions before fixing any implementation gaps found.
  - **Verification:** `npm run verify:all` (ESLint, strict typecheck, Vitest, Vite build, Playwright Chromium with axe).

## Verification Matrix

| Requirement / scenario                                             | Unit / component                                              | Browser / native                                                      | Human                                             | Pending prerequisites |
| ------------------------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------- | --------------------- |
| Paid reservation outcomes and idempotency (`AC-003`, `AC-013`)      | Vitest `paidRegistration` + `walletService`                   | E2E duplicate-click and retry                                         | —                                                 | None                  |
| Pay pending / confirmed / failed / timeout (`AC-006`–`AC-008`)      | Vitest service; RTL dialog stages                             | E2E pending, pending-then-confirmed, failed, timeout                  | —                                                 | None                  |
| Conflict and availability errors (`AC-010`, `AC-012`)               | Vitest result unions; RTL error alerts                        | E2E each scenario; advisory seat refresh                              | —                                                 | None                  |
| Eligibility and role guards (`AC-001`, `AC-014`)                    | RTL action states                                             | E2E visitor / student / organizer / staff / free / full               | —                                                 | None                  |
| Existing registration resume and ticket link (`AC-009`, `AC-013`)   | RTL action + dialog                                           | E2E existing pending/confirmed                                        | —                                                 | None                  |
| No ticket without canonical confirmation (`AC-015`)                 | Vitest record assertions; RTL absence of QR/ticket            | E2E failed/timeout/pending states                                     | —                                                 | None                  |
| Progress indicator and keyboard/focus (`AC-016`, `AC-017`)          | RTL `aria-current`, Escape and focus tests                    | E2E focus restoration and review-toolbar separation                   | Screen-reader and 200% zoom check                 | None                  |
| Responsive layout (`AC-017`)                                        | —                                                             | Playwright 320/390/768/1440, overflow assertions                     | Visual inspection                                 | None                  |
| Accessibility (`AC-017`)                                            | RTL semantic queries                                          | axe-core on detail/reserve/pay/confirmed                             | Manual contrast check                             | None                  |
| Bilingual copy and formatting (`AC-018`)                            | RTL EN/VI labels; `Intl` assertions                           | E2E locale switch                                                    | Vietnamese copy review                            | None                  |
| Visual baseline (`AC-016`)                                          | —                                                             | —                                                                    | Light/dark, spacing, contrast, dialog layout      | Human review          |
| Native evidence                                                      | Not applicable (Web)                                          | Not applicable                                                        | —                                                 | None                  |

Commands run from `apps/web/`: `npm run format:check`, `npm run verify`, `npm run verify:all`.

## Risks, Exclusions and Approval-Sensitive Changes

### Risks and Mitigation

- **Workshop identity/currency gap:** `Workshop` currently exposes neither `workshopId` nor `currency` in TypeScript, and paid fixtures start in the past relative to `WALLET_MOCK_NOW`. Mitigate in `WPR-T01` by adding the fields, future-dating the two paid workshops, and asserting discovery behavior is otherwise unchanged.
- **Resume price snapshot:** a `PENDING` registration after dialog close needs the locked amount. Mitigate with optional `priceAtRegistration`/`currency` on `RegistrationDetail`; wallet UI ignores them. Integration mapping remains later work.
- **Shared scenario channel:** the spec reuses `scenario(name)` and the names `offline`/`session-expired` overlap with wallet scenarios. Mitigate with the separate `unihub.paid.scenario` control in `ReviewTools` that selects the service scenario while a paid workshop is open, plus a reset back to `paid-happy`, and by asserting wallet behavior in its own suite.
- **Obsolete free-registration assertion:** the existing E2E expects the paid preview notice. Update it in `WPR-T03` rather than leaving a misleading failing test.
- **Duplicate charge/reservation risk:** one key per logical attempt, reuse on transient retry, new key on terminal retry, and one active registration per workshop. Prove with unit and E2E tests.
- **Sensitive mock payment handle:** keep it in a module-local map; add a test that it never appears in `RegistrationDetail`, storage, URLs or snapshots.
- **False confirmation:** only canonical `CONFIRMED` produces a ticket. Pending/timeout/failure must not render ticket or wallet persistence.
- **Scenario leakage between tests:** reset paid scenario and sessionStorage before each E2E case; run the full suite to catch ordering effects.

### Exclusions

- Real Stripe/card capture, provider keys, live payment calls, webhook handling and any client-created confirmation (`client-integrate`).
- Payment history/list/detail (`web-payment-history`), cancellation/refund UI (`web-registration-cancellation`).
- SSE/real-time seat or payment updates, notification inbox/email, organizer roster/finance, and server implementation.
- Changing the approved public contract or adding a checkout route.

### Approval-Sensitive Changes

Any material change to the payment surface, pending semantics, expiry messaging, price snapshot, idempotency behavior, routes or scenario model requires an amendment to `SPEC.md` revision 1 before dependent code. A commit or passing command is not human acceptance and does not authorize `client-build`.

### Bundle Decision

- `SPEC.md` revision 1: approved 2026-12-07.
- `prototype/` + `prototype-review.md` revision 1: approved 2026-12-07.
- `tasks.md` revision 1: **pending human approval**.

On approval of this task plan, the bundle becomes `APPROVED`/`READY_FOR_BUILD` for Web / `MOCK` and `client-build` may start at `WPR-T01`.
