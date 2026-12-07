# Capability: Paid Workshop Registration

> **Capability:** `web-paid-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum  
> **Approval:** Human approved `SPEC.md` revision 1 on 2026-12-07. `prototype/` + `prototype-review.md` and `tasks.md` remain pending within the same Web / `MOCK` bundle; no implementation is authorized until the complete bundle is approved.

## Actors and Preconditions

`web-paid-registration` (`WS-08`) is the paid-workshop booking step in journey `WJ-02` (`web-workshop-discovery` → `web-paid-registration` → `web-ticket-wallet`). It covers reservation, payment action, pending/redirect recovery and the canonical final status/ticket, without duplicate charges or duplicate reservations.

- **Anonymous Visitor:** Can view published paid workshop details. Activating **Sign in to continue** navigates to `/login?next=/workshops/<slug>` so that signing in (or activating a student account and signing in) returns the user to the same workshop detail page.
- **Authenticated Student (`STUDENT`):** Can inspect paid-registration eligibility on a published workshop detail page, open the paid registration dialog, create one reservation, complete the simulated payment step, recover from pending/timeout/failure states, and reach the confirmed ticket at `/tickets/:id`.
- **Student with an active registration:** A `PENDING` registration resumes the payment step; a `CONFIRMED` registration links to its ticket. No second reservation is created for the same workshop.
- **Organizer (`ORGANIZER`) and Staff (`STAFF`):** Can view public workshop details, but are not eligible for student registration; no paid registration action is offered to non-student roles.

### Consumed Prerequisites

| Producer Capability      | Consumed Output                                                                                   | Approved Revision / Evidence                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `web-access`             | Session restoration, `STUDENT` role identity, safe `?next=` return intent, session-expiry flow    | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK `72d1160`                  |
| `web-workshop-discovery` | `/workshops` catalog, `/workshops/:slug` detail view, advisory seat display, visitor sign-in flow | `SPEC.md` rev 1, `tasks.md` rev 1, `VERIFIED` / `DONE`                      |
| `web-ticket-wallet`      | `/tickets` and `/tickets/:id` views, QR ticket rendering, `WalletService`, `WALLET_FIXTURES`      | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK (`feat/web-ticket-wallet`) |

### Reference Sources

| Source                                                                                                                                                                        | Concern                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [Product Overview](../../../../docs/product-overview.md#5-detailed-scope--core-features) and [Product Features](../../../../docs/product-features.md#4-workshop-registration) | Paid registration scope, exactly-once payment expectation and ticket outcome                    |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                                       | `WS-08`, journey `WJ-02`, ownership and MOCK scope                                              |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                                     | Visual baseline, progress indicator, `WEB-UI-008`/`WEB-UI-011`, bilingual copy and tokens       |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                                       | Feature module boundaries (`workshops`, `registrations`, `payments`, `app` composition)         |
| [Web Tooling](../../../../docs/client/web/tooling.md)                                                                                                                         | Commands, versions and verification focus                                                       |
| [Paid Registration Contract](../../../../contracts/http/features/paid-workshop-registration.md)                                                                               | Provider reference for `POST /api/v1/registrations` paid branch, idempotency and error outcomes |
| [Payment History Contract](../../../../contracts/http/features/payment-history-and-status.md)                                                                                 | Future provider reference for payment status; separate `web-payment-history` capability         |
| [Server Paid Registration Spec](../../../../specs/server/paid-workshop-registration/SPEC.md)                                                                                  | Reservation expiry, price snapshot and confirmation semantics (provider reference only)         |

### Decision Record

| ID   | Decision                                                                                                                                                                                                                                                                                    | Authority                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| D-01 | Paid registration runs inside a native `<dialog>` opened from the workshop detail page, using the approved connected progress indicator **Reserve → Pay → Ticket**. Success stays in the same dialog with the progress indicator visible; no separate checkout route is added.              | User selection during this spec               |
| D-02 | The MOCK **Pay** step shows the order summary and a single **Pay {amount}** action. It does not render or collect card fields. The simulated provider outcome (`success`, `failed`, `pending`, `timeout`) is selected in the review toolbar outside the product UI before opening the flow. | User selection during this spec, `WEB-UI-011` |
| D-03 | After a reservation is `PENDING`, paying can resolve to `confirmed`, `failed`, `pending` or `timed-out`. `pending`/`timed-out` keep the dialog in a waiting state with a **Check status** action; the client never auto-confirms and never issues a ticket from a local assumption.         | User selection during this spec, `WEB-UI-008` |
| D-04 | Reservation expiry is communicated with a generic “your reservation may expire if payment is not completed” notice. No client-side countdown is shown because the approved contract does not expose `expiresAt`.                                                                            | User selection during this spec               |
| D-05 | On canonical `CONFIRMED`, the dialog shows the branded success state with ticket summary and **View ticket** → `/tickets/:registrationId`, and the newly confirmed ticket is persisted in the active mock wallet store.                                                                     | User selection during this spec               |
| D-06 | One UUIDv4 `idempotencyKey` is generated per logical reservation attempt when the dialog opens. Transient retries reuse that key; closing and reopening the dialog starts a fresh key only when no active reservation exists.                                                               | `paid-workshop-registration.md` §5            |
| D-07 | A `failed` payment ends that reservation server-side. **Try again** starts a new logical reservation through a fresh dialog attempt and a new `idempotencyKey`; it must not replay the failed reservation. An existing `PENDING` registration is resumed instead of re-reserved.            | Server spec FR-22, BR-10                      |
| D-08 | Payment history, cancellation and refunds are not implemented here. The paid success view links only to the confirmed ticket; the separate `web-payment-history` and `web-registration-cancellation` capabilities own their entry points.                                                   | Delivery catalog scope                        |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | On `/workshops/:slug` for a published paid workshop (`price > 0`, `seats > 0`), an authenticated `STUDENT` without an active registration sees the fee and a primary **Reserve a seat** action. Anonymous visitors see **Sign in to continue**, and `ORGANIZER`/`STAFF` see no registration action.                                                                                                                                                 |
| FR-002 | Activating **Reserve a seat** opens a modal `<dialog>` at the **Reserve** stage showing the workshop title, localized start/end date and time with timezone, location, price and currency, the **Reserve → Pay → Ticket** progress indicator with Reserve current, and **Cancel** / **Reserve seat** actions.                                                                                                                                       |
| FR-003 | Activating **Reserve seat** enters a loading state, disables duplicate submission, and sends one reservation request carrying a stable UUIDv4 `idempotencyKey` for that logical attempt. Escape/backdrop dismissal is blocked or safely ignored while the reservation is in flight.                                                                                                                                                                 |
| FR-004 | On a successful reservation (`PENDING`), the dialog advances to the **Pay** stage with the reservation reference, locked price and currency, a generic reservation-expiry notice, and the progress indicator showing Reserve completed and Pay current. No ticket or QR is shown.                                                                                                                                                                   |
| FR-005 | Activating **Pay {amount}** enters a loading state that blocks duplicate payment actions. The MOCK step presents no card-number, expiry or CVC inputs and sends no real payment data; the simulated outcome is supplied by the selected review scenario.                                                                                                                                                                                            |
| FR-006 | On a `confirmed` payment outcome, the dialog shows the branded success state with the confirmation summary, reservation reference, all progress stages completed with Ticket current, a primary **View ticket** link to `/tickets/:registrationId`, and **Close**.                                                                                                                                                                                  |
| FR-007 | After a successful paid confirmation in `MOCK` mode, the newly created `CONFIRMED` registration and its signed-format QR ticket are persisted in the active mock registration store so that **View ticket** and **My Tickets** immediately display the new ticket and the workshop detail sidebar reflects the registered state.                                                                                                                    |
| FR-008 | A `pending` payment outcome shows a waiting state (“payment is processing”) with **Check status** and **Close** actions, no ticket, and a persistent notice that the reservation may expire. The client does not auto-confirm.                                                                                                                                                                                                                      |
| FR-009 | A `timed-out` payment outcome shows an expired/uncertain state explaining that the reservation may have expired, with **Check status** and **Close**; only a canonical `CONFIRMED` check may move the user to the ticket.                                                                                                                                                                                                                           |
| FR-010 | A `failed` payment outcome shows an accessible failure alert with no ticket and a **Try again** action that starts a fresh reservation attempt (new `idempotencyKey`) plus **Close**. The failed reservation is not replayed.                                                                                                                                                                                                                       |
| FR-011 | **Check status** queries the canonical registration state: `CONFIRMED` opens the success view with the ticket; `PENDING` keeps the waiting state; `FAILED`/expired shows the failure/expiry state with **Try again**. Queries are user-initiated or offered as recovery, not an unbounded automatic poll.                                                                                                                                           |
| FR-012 | When the student already has an active registration for the workshop, the detail sidebar shows its status instead of **Reserve a seat**: `CONFIRMED` links to **View ticket**; `PENDING` offers **Continue payment**/status view that opens the dialog at the payment stage for that reservation.                                                                                                                                                   |
| FR-013 | Recoverable reservation failures keep the dialog open with an accessible localized alert and next action: (a) **Capacity full** (`409`), (b) **Already registered** (`409`) with ticket/continue-payment action when known, (c) **Schedule overlap** (`422`), (d) **In-flight duplicate** (`409` with retry-after guidance), (e) **Rate limited** (`429` with retry guidance), and (f) **Service unavailable / Offline** (`503` / network failure). |
| FR-014 | Retrying a transient reservation failure (`in-flight`, `rate-limited`, `unavailable`, `offline`) reuses the same `idempotencyKey` until the attempt succeeds, is cancelled/closed, or resolves to a terminal outcome. Starting over after a terminal failure uses a new key.                                                                                                                                                                        |
| FR-015 | If the service reports `session-expired` (`401`) during reservation, payment or status check, the dialog closes (or surfaces the expiry prompt) and redirects to `/login?next=/workshops/<slug>` so the student can re-authenticate and resume intent.                                                                                                                                                                                              |
| FR-016 | On reservation success the advisory seat display decreases; on `failed`, `timed-out` or a capacity-releasing recovery the advisory display is refreshed from the service. Displayed seats remain advisory and the service status is authoritative.                                                                                                                                                                                                  |
| FR-017 | Closing the dialog after a `PENDING` reservation leaves the reservation in place; reopening the workshop later presents the active pending state and resumes payment rather than creating a second reservation. The one-time payment handle is never persisted across dialog sessions.                                                                                                                                                              |
| FR-018 | Free workshops (`price === 0`) are unchanged: the paid action is not shown and the free-registration capability owns that flow. Paid registration never converts a reservation into a confirmed ticket without a canonical `CONFIRMED` result.                                                                                                                                                                                                      |

## Business Rules (BR)

| ID     | Rule                                                                                                                                                                            | Source                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| BR-001 | Only an authenticated user with role `STUDENT` can reserve or pay. `ORGANIZER`, `STAFF` and anonymous visitors cannot submit these actions.                                     | `docs/product-features.md`, `paid-workshop-registration.md`     |
| BR-002 | Paid registration applies only to published workshops with `price > 0` that have not started and have available capacity.                                                       | `paid-workshop-registration.md`, `WEB-UI-004`                   |
| BR-003 | A student may hold at most one active (`PENDING` or `CONFIRMED`) registration per workshop; a reservation reserves one seat until it resolves.                                  | Server spec FR-01/FR-08, BR-10                                  |
| BR-004 | Reservation, pending payment and issued ticket are distinct outcomes; only a canonical `CONFIRMED` payment yields a ticket, and QR fields exist only after confirmation.        | `WEB-UI-008`, server spec BR-04                                 |
| BR-005 | Every logical reservation attempt carries a UUIDv4 `idempotencyKey`; retries of the same attempt must reuse it to prevent duplicate reservations and payment intents.           | `paid-workshop-registration.md` §5, free-registration precedent |
| BR-006 | The client cannot create, infer or locally fabricate payment confirmation or ticket state. It may only display states returned by the service.                                  | `WEB-UI-008`, delivery catalog scope                            |
| BR-007 | The one-time payment handle (client secret analogue) is sensitive: it is held only in memory for the active dialog session, never written to storage, URLs, logs or analytics.  | `paid-workshop-registration.md` §3                              |
| BR-008 | Price and currency are snapshotted at reservation time and are not recomputed from later workshop edits; displayed payment amount uses that snapshot with `Intl` formatting.    | Server spec FR-17/FR-18, BR-03                                  |
| BR-009 | Registration and payment state is scoped to the authenticated `studentId`; switching accounts or logging out must not expose another student's reservations or tickets.         | `docs/client/web/experience-map.md`, `web-ticket-wallet`        |
| BR-010 | A failed or expired reservation is terminal for that attempt. Resuming payment applies only to a still-`PENDING` registration; otherwise a new reservation attempt is required. | Server spec FR-22, state transitions §5.1                       |
| BR-011 | The MOCK flow must not collect real card data, contact a payment provider or perform a real charge; payment outcomes are deterministic review scenarios.                        | `WEB-UI-011`, client rules                                      |
| BR-012 | Displayed availability is advisory; canonical capacity and status outcomes from the service decide acceptance, conflicts and final results.                                     | `docs/client/web/source-structure.md`, `WEB-UI-004`             |

## User Flow and UI State Matrix

| Screen / Action         | State / Scenario                                                                                              | Expected Behavior                                                                                                                                                                                  | Rule References                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Workshop Detail Sidebar | `S01` Visitor (`price > 0`)                                                                                   | Shows fee and **Sign in to continue** linking to `/login?next=/workshops/<slug>`; signing in returns to the detail page.                                                                           | `WEB-UI-004`, `WEB-UI-005`                     |
| Workshop Detail Sidebar | `S02` Student eligible (`price > 0`, `seats > 0`, no active registration)                                     | Shows advisory seats and primary **Reserve a seat** action.                                                                                                                                        | `WEB-UI-004`, `WEB-UI-006`                     |
| Workshop Detail Sidebar | `S03` Student active registration (`PENDING`)                                                                 | Shows pending status chip and **Continue payment** action; no second reservation action.                                                                                                           | `WEB-UI-005`, `WEB-UI-008`, D-07               |
| Workshop Detail Sidebar | `S04` Student active registration (`CONFIRMED`)                                                               | Shows confirmed status chip and **View ticket** link to `/tickets/:id`; no reservation action.                                                                                                     | `WEB-UI-005`, `WEB-UI-008`                     |
| Workshop Detail Sidebar | `S05` Not eligible (full, started, unpublished or non-student role)                                           | Shows the relevant unavailable/sold-out state in `--danger` and no paid action.                                                                                                                    | `WEB-UI-004`, `WEB-UI-005`                     |
| Paid Dialog             | `S06` Reserve stage open                                                                                      | Native `<dialog>` traps focus, shows title, date/time + timezone, location, price/currency, progress Reserve current, **Cancel** and **Reserve seat**; Escape/Close restores focus to the trigger. | `WEB-UI-006`, `WEB-UI-007`, D-01               |
| Paid Dialog             | `S07` Reserving (loading)                                                                                     | **Reserve seat** shows busy/pending state and is disabled; Escape/backdrop dismissal is blocked or safely ignored while in flight.                                                                 | `WEB-UI-005`, `WEB-UI-006`                     |
| Paid Dialog             | `S08` Reserved (`PENDING`) → Pay stage                                                                        | Shows reservation reference, locked amount/currency, generic expiry notice, progress Reserve completed/Pay current, and **Pay {amount}**; no card inputs and no ticket.                            | `WEB-UI-008`, D-01, D-02, D-04                 |
| Paid Dialog             | `S09` Paying (loading)                                                                                        | **Pay** shows busy state and is disabled; repeated activation does not start a second payment attempt.                                                                                             | `WEB-UI-005`, `WEB-UI-006`                     |
| Paid Dialog             | `S10` Processing (`pending`)                                                                                  | Shows waiting state, “payment is processing”, **Check status**, **Close**, and expiry notice; progress remains on Pay; no ticket.                                                                  | `WEB-UI-005`, `WEB-UI-008`, D-03               |
| Paid Dialog             | `S11` Confirmed (`CONFIRMED`)                                                                                 | Shows branded success with ticket summary, progress Reserve/Pay completed and Ticket current, **View ticket** and **Close**; ticket persisted to wallet.                                           | `WEB-UI-001`, `WEB-UI-005`, `WEB-UI-008`, D-05 |
| Paid Dialog             | `S12` Payment failed (`FAILED`)                                                                               | Shows accessible failure alert, no ticket, **Try again** (new reservation) and **Close**.                                                                                                          | `WEB-UI-005`, `WEB-UI-006`, D-07               |
| Paid Dialog             | `S13` Timed out / uncertain                                                                                   | Shows expiry/uncertain message, **Check status** and **Close**; only a canonical `CONFIRMED` check opens the ticket.                                                                               | `WEB-UI-005`, D-03, D-04                       |
| Paid Dialog             | `S14` Reserve errors (capacity full, already registered, overlap, in-flight, rate limit, unavailable/offline) | Keeps the dialog open with a localized inline alert and the matching next action; transient failures reuse the same `idempotencyKey`.                                                              | `WEB-UI-005`, `WEB-UI-006`                     |
| Paid Dialog             | `S15` Session expired (`401`)                                                                                 | Closes the dialog and navigates to `/login?next=/workshops/<slug>` with session-expired context.                                                                                                   | `WEB-UI-005`                                   |
| Paid Dialog             | `S16` Keyboard / responsive / bilingual                                                                       | Tab order, Escape and focus restoration behave as specified; content reflows without page-level horizontal overflow at 320/390/768/1440 px; EN/VI copy is complete.                                | `WEB-UI-003`, `WEB-UI-006`, `WEB-UI-007`       |

## Data/Action/Error Requirements

### Client-Owned Models

- **Paid Workshop Reference (from `workshops`, via app composition):** `workshopId` (or stable mock identifier derived from `slug`), `slug`, `title` (`{ en, vi }`), `startsAt`, `endsAt`, `timezone`, `location`, `price`, `currency`, `seats`, `published`.
  - _Gap noted:_ `Workshop` in `apps/web/src/features/workshops/model/discovery.ts` currently has neither `id` nor `currency`. The plan/fixtures must add a deterministic `workshopId` and a `currency` value consistent with `WALLET_FIXTURES` so reservations, payments and tickets share one identifier and amount snapshot.
- **Paid Reservation Request (`PaidReservationInput`):**
  - `studentId: string`
  - `workshopId: string`
  - `workshopSlug: string`
  - `workshopTitle: string`
  - `startsAt`, `endsAt`, `timezone`, `location: string`
  - `price: number`
  - `currency: string`
  - `seats: number`
  - `idempotencyKey: string` (UUIDv4 per logical attempt)
- **Paid Reservation (response):**
  - `registrationId: string`
  - `workshopId`, `workshopSlug: string`
  - `status: "PENDING"`
  - `priceAtRegistration: number`
  - `currency: string`
  - `createdAt: string`
  - `paymentHandle: string` (MOCK-only opaque analogue of `paymentClientSecret`; in-memory only, never persisted or logged)
- **Paid Reservation Result (Discriminated Union):**
  - `{ kind: "reserved"; reservation: PaidReservation }`
  - `{ kind: "already-registered"; registrationStatus: "PENDING" | "CONFIRMED"; existingRegistrationId: string }`
  - `{ kind: "capacity-full" }`
  - `{ kind: "schedule-overlap"; conflictingTitle?: string }`
  - `{ kind: "not-eligible"; reason: "free-workshop" | "not-published" | "already-started" | "forbidden" }`
  - `{ kind: "in-flight"; retryAfterSeconds: number }`
  - `{ kind: "rate-limited"; retryAfterSeconds: number }`
  - `{ kind: "unavailable" }`
  - `{ kind: "offline" }`
  - `{ kind: "session-expired" }`
- **Payment Attempt Result (Discriminated Union, simulated provider outcome):**
  - `{ kind: "confirmed"; registration: RegistrationDetail; advisorySeatsRemaining: number }`
  - `{ kind: "pending" }`
  - `{ kind: "failed" }`
  - `{ kind: "timed-out" }`
  - `{ kind: "unavailable" }`
  - `{ kind: "offline" }`
  - `{ kind: "session-expired" }`
- **Status Check:** reuses `WalletService.getRegistration(studentId, registrationId)`; the returned canonical `RegistrationDetail.status` drives the dialog outcome.

### Service Contract & Mock Scenarios

- Extend the `registrations` service boundary (`WalletService`, or a companion paid-registration service consumed through the same injected adapter):
  - `reservePaidWorkshop(input: PaidReservationInput, signal?: AbortSignal): Promise<PaidReservationResult>`
  - `payReservation(input: { studentId: string; registrationId: string; amount: number; currency: string }, signal?: AbortSignal): Promise<PaymentAttemptResult>`
  - reuse `getRegistration`, `findActiveRegistrationForWorkshop`, `scenario(name)`.
- **Deterministic Mock Scenarios (selected in `ReviewTools`, outside product UI):**
  - `paid-happy` (default): reserves a seat, confirms payment, issues a mock QR ticket, adds the `CONFIRMED` registration to the student's in-memory wallet store and keeps the seat reserved.
  - `paid-slow`: delays reservation response (e.g., 1200 ms) to verify loading and duplicate-click prevention.
  - `payment-failed`: reserves, then resolves payment as `failed`; registration becomes `FAILED`, no ticket, capacity restored.
  - `payment-pending`: reserves, then resolves payment as `pending`; `Check status` remains `PENDING` so the waiting state persists.
  - `payment-pending-then-confirmed`: reserves, resolves payment as `pending`, then `Check status` transitions to `CONFIRMED` with ticket.
  - `payment-timeout`: reserves, then resolves payment as `timed-out`; `Check status` reports `FAILED`/expired without ticket.
  - `capacity-full`: returns `{ kind: "capacity-full" }` even when advisory seats showed `> 0`.
  - `already-registered`: returns `{ kind: "already-registered", registrationStatus, existingRegistrationId }`.
  - `schedule-overlap`: returns `{ kind: "schedule-overlap", conflictingTitle }`.
  - `in-flight`: returns `{ kind: "in-flight", retryAfterSeconds: 2 }`; retry with the same key succeeds.
  - `rate-limited`: returns `{ kind: "rate-limited", retryAfterSeconds: 10 }`.
  - `unavailable`: returns `{ kind: "unavailable" }`; retry of the reservation succeeds.
  - `offline`: returns `{ kind: "offline" }`.
  - `session-expired`: returns `{ kind: "session-expired" }` at reservation, payment or status check as selected.
- **Idempotent replay:** a repeated reservation request carrying a key that already produced a `PENDING` reservation returns the same reservation rather than creating or charging again.
- **Student isolation:** mock registrations and payments are keyed by `studentId`; logout/switching accounts clears the wallet/query cache as established by the wallet capability.

## Platform, Security and Offline Concerns

- **Accessibility & Keyboard (`WEB-UI-006`):** Native `<dialog>` with `aria-labelledby`/`aria-describedby`; initial focus on a safe control; Escape and backdrop rules blocked or safely ignored during in-flight actions; focus restored to the **Reserve a seat** trigger on close. Progress indicator exposes the current step via accessible text/`aria-current`, not color alone. Alerts use `role="alert"` or a suitable live region.
- **Progress Indicator (`WEB-UI-008`, D-01):** Connected three-label **Reserve → Pay → Ticket** indicator distinguishes completed/current/upcoming stages, has no numeric labels or checkmarks, and remains visible in the paid success state.
- **Responsive & Bilingual (`WEB-UI-003`, `WEB-UI-007`):** Mobile-first layout at 320/390/768/1440 px with zero page-level horizontal overflow; full EN/VI translation keys in `shared/ui/en.json` and `shared/ui/vi.json`; workshop authored title/location remain untranslated; dates/currency use `Intl`.
- **Sensitive Payment Data (BR-007):** No real card fields, PAN/CVC, provider keys or real `paymentClientSecret`. The MOCK handle stays in memory only. Do not put it in storage, URLs, logs, console output or test snapshots.
- **Double-Submit, Idempotency and Exactly-Once UX:** Reservation and payment buttons disable immediately; in-flight guards prevent concurrent mutations; transient retries reuse the reservation `idempotencyKey`; reopening after abandonment resumes the active `PENDING` registration instead of creating a duplicate.
- **Role & Session Isolation (BR-009):** UI role checks control presentation only; the MOCK service also enforces `STUDENT`. Registration/payment state is keyed by `studentId`; logout or account switch clears cached views.
- **Offline / Unavailable:** Paid reservations and payments require connectivity. Offline/`503` is a recoverable error with retry; there is no offline payment queue and no optimistic ticket. After reconnection, **Check status** reconciles canonical state.
- **Native Evidence:** `Not Applicable` — this capability is Web-only.

## Acceptance Criteria

### Code-Testable Criteria

- **AC-001 (FR-001, S01, S02, S05):** _Given_ a published paid workshop (`price > 0`, `seats > 0`), _When_ (a) an anonymous visitor, (b) an eligible `STUDENT`, (c) an `ORGANIZER`/`STAFF`, or (d) a student on a full/started workshop views the detail, _Then_ (a) shows **Sign in to continue**, (b) shows **Reserve a seat**, and (c)/(d) show no paid action.
- **AC-002 (FR-002, S06):** _Given_ an eligible `STUDENT` on `/workshops/:slug`, _When_ they activate **Reserve a seat**, _Then_ a modal `<dialog>` opens with the workshop title, localized date/time + timezone, location, price/currency, Reserve → Pay → Ticket progress with Reserve current, **Cancel** and **Reserve seat**.
- **AC-003 (FR-003, FR-014, S07, S14):** _Given_ the reserve dialog, _When_ **Reserve seat** is activated while a `paid-slow` request is pending, _Then_ the button is disabled with a loading state, repeated clicks do not create a second service call, and a transient `in-flight`/`unavailable` retry reuses the same `idempotencyKey`.
- **AC-004 (FR-004, S08):** _Given_ a successful reservation (`PENDING`), _When_ the response resolves, _Then_ the dialog advances to the Pay stage showing the reservation reference, locked amount/currency, generic expiry notice, progress with Reserve completed and Pay current, and **Pay {amount}**, with no QR/ticket.
- **AC-005 (FR-006, FR-007, S11):** _Given_ the `paid-happy` scenario, _When_ **Pay** succeeds with a canonical `CONFIRMED` result, _Then_ the dialog shows the success state with Ticket current, **View ticket** → `/tickets/<newId>` and **Close**, and navigating to `/tickets/<newId>` or `/tickets` displays the newly confirmed QR ticket.
- **AC-006 (FR-008, FR-011, S10):** _Given_ the `payment-pending` scenario, _When_ payment resolves as `pending`, _Then_ the dialog shows the waiting state with **Check status**, no ticket, and the expiry notice; **Check status** while canonical status is `PENDING` keeps the waiting state without creating a ticket.
- **AC-007 (FR-011, S13):** _Given_ the `payment-pending-then-confirmed` scenario, _When_ the student activates **Check status** and the canonical status becomes `CONFIRMED`, _Then_ the dialog shows the success state and the ticket is available in the wallet; _Given_ `payment-timeout`, **Check status** reports failure/expiry and offers **Try again**.
- **AC-008 (FR-010, S12):** _Given_ the `payment-failed` scenario, _When_ payment resolves as `failed`, _Then_ the dialog shows a failure alert, no ticket, **Try again**, and **Close**; activating **Try again** starts a new reservation attempt with a different `idempotencyKey`.
- **AC-009 (FR-012, S03, S04):** _Given_ a student with a `PENDING` registration, _When_ they view the workshop detail, _Then_ **Continue payment** opens the dialog at the payment stage for that reservation; _Given_ a `CONFIRMED` registration, _Then_ **View ticket** links to `/tickets/<id>` and no paid action is offered.
- **AC-010 (FR-013, S14):** _Given_ each reserve failure (`capacity-full`, `already-registered`, `schedule-overlap`, `in-flight`, `rate-limited`, `unavailable`, `offline`), _When_ **Reserve seat** is submitted, _Then_ the dialog stays open with the matching localized error and next action, and only transient failures offer retry with the same key.
- **AC-011 (FR-015, S15):** _Given_ the `session-expired` scenario during reservation, payment or status check, _Then_ the user is redirected to `/login?next=/workshops/<slug>`.
- **AC-012 (FR-016, BR-012):** _Given_ a reservation succeeds and later fails/times out, _When_ the dialog updates, _Then_ the advisory seat display decrements on reservation and is refreshed from the service after a capacity-releasing outcome.
- **AC-013 (FR-017, BR-010):** _Given_ a `PENDING` reservation and the dialog is closed, _When_ the workshop detail is reopened, _Then_ the active pending state is shown with **Continue payment** and no duplicate reservation is created.
- **AC-014 (FR-018, BR-002):** _Given_ a free workshop (`price === 0`), _When_ a `STUDENT` views the detail, _Then_ the paid dialog/action is not rendered and the existing free-registration flow remains unchanged.
- **AC-015 (BR-004, BR-006):** _Given_ any non-`CONFIRMED` outcome, _When_ the dialog renders, _Then_ no QR payload, ticket link or “confirmed” claim is displayed; only `CONFIRMED` produces ticket UI and wallet persistence.

### Visual and Human Criteria

- **AC-016 (`WEB-UI-001`, `WEB-UI-012`):** Dialog stages, progress states, alerts and success view match the approved light and dark semantic palettes with readable contrast.
- **AC-017 (`WEB-UI-003`, `WEB-UI-006`):** The dialog and detail sidebar reflow cleanly at 320, 390, 768 and 1440 px without horizontal overflow; keyboard Tab order, Escape behavior and focus restoration work; axe-core reports no violations.
- **AC-018 (`WEB-UI-007`):** English and Vietnamese copy are natural, complete and free of clipped labels; `Intl` date/currency formatting is correct.

## Baseline References and Scoped Design Additions

- References global rules `WEB-UI-001` through `WEB-UI-014` from [ui-design.md](../../../../docs/client/web/ui-design.md) (Revision 6).
- No change to the global UI baseline is required. The capability reuses the approved `<dialog>`, `CloseButton`, button, status chip and alert patterns, and adds the paid-local connected **Reserve → Pay → Ticket** progress presentation already described by the baseline.
- Payment outcome simulation belongs to the review toolbar and must not appear in product UI (`WEB-UI-011`).
- Prototype artifact location (next step): `specs/client/web/web-paid-registration/prototype/`.

## Out of Scope and Dependencies

- **Out of Scope:** Real Stripe Elements/card capture or any live payment call (`client-integrate`); payment history and payment list/detail (`web-payment-history`); cancellation/refund UI (`web-registration-cancellation`); SSE real-time payment/seat updates; notification inbox/email delivery; organizer roster or finance administration; client-created payment confirmation.
- **Cross-Capability Dependencies:**
  - `AppRoutes` composes the workshop detail with the paid action from the `registrations`/`payments` feature boundary without introducing direct feature-to-feature imports (`workshops` must not import `registrations` or `payments`).
  - The paid success path consumes the accepted `web-ticket-wallet` `/tickets/:id` view and mock wallet store; no wallet behavior is redefined here.
  - `workshops` currently lacks `id`/`currency`; the task plan must resolve this deterministically in fixtures/models without changing approved discovery behavior.
- **Unresolved Decisions:** None blocking this spec. Any material change to payment surface, pending semantics or expiry messaging requires an amendment to this revision before dependent work.
- **Bundle Status:** `SPEC.md` revision 1 is human-approved (2026-12-07). `prototype/` + `prototype-review.md` and `tasks.md` are the remaining compatible artifacts and require approval before `client-build`.
