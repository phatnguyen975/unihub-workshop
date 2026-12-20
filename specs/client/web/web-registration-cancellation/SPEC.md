# Capability: Registration Cancellation

> **Capability:** `web-registration-cancellation`<br>
> **Platform/Mode:** Web / `MOCK`<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum<br>
> **Approval:** Superseded pending-review note: the delivery catalog records this capability as `DONE` / `VERIFIED` on 2026-12-08 and tasks `T-01`–`T-06` are complete. Capability MOCK acceptance is not separately recorded in the catalog; confirmation remains a human decision (see [verification](verification.md)).

## Actors and Preconditions

Registration cancellation in this capability is a signed-in `STUDENT` experience. A student can inspect cancellation eligibility and consequences for their own registration, confirm cancellation once, and see the reconciled registration/ticket state. Organizers and staff do not use the student wallet cancellation flow; organizer-initiated cancellation belongs to the organizer roster/workshop management capabilities.

`WS-09` participates in `WJ-03` (`web-ticket-wallet` → `web-registration-cancellation`, `web-payment-history`). The student enters from a registration detail view in **My Tickets** (`/tickets/:id`) or directly via `/tickets/:id` when already signed in. Anonymous visitors are sent through the existing `web-access` flow and returned to the validated registration detail destination after sign-in or temporary-password replacement.

The capability consumes `web-access` (session restoration, student role guard, safe return intent) and `web-ticket-wallet` (registration detail view, status vocabulary, and QR ticket presentation). Existing paid and free fixtures in `registrations` cover eligibility and refund/seat consequences without requiring `web-payment-history` to be implemented first.

| Source                                                                                                                                                                        | Concern                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [Product Overview](../../../../docs/product-overview.md#5-detailed-scope--core-features) and [Product Features](../../../../docs/product-features.md#4-workshop-registration) | Registration reconciliation, cancellation eligibility and seat/refund outcomes            |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                                       | `WS-09`, journey `WJ-03`, `registrations` ownership and MOCK scope                        |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                                     | Visual baseline, student navigation, ticket/payment distinction and confirmation patterns |
| [Feature Planning](../../../../docs/client/feature-planning.md)                                                                                                               | Lifecycle/readiness and cancellation/reconciliation scenario families                     |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                                       | Feature module and app composition ownership                                              |
| [Web Tooling](../../../../docs/client/web/tooling.md)                                                                                                                         | Commands, versions and verification evidence                                              |
| [Registration Reconciliation Contract](../../../../contracts/http/features/registration-reconciliation-and-cancellation.md)                                                   | Future provider reference for `POST /api/v1/registrations/{id}/cancel` and error outcomes |

### Decision Record

| ID   | Decision                                                                                                                                                                               | Authority                              |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| D-01 | Cancellation entry lives on the registration detail view in `web-ticket-wallet` (`/tickets/:id`), not as a separate standalone list page.                                              | Experience map `WJ-03` and `WS-09`     |
| D-02 | Use an explicit confirmation step (dialog/drawer) showing eligibility and consequences (seat release; 100% refund summary for paid registrations) before submitting cancellation.      | `WS-09` impact confirmation            |
| D-03 | Cancellation reason is optional (trimmed, max 1000 characters); blank/whitespace-only input is treated as absent.                                                                      | Public cancellation contract           |
| D-04 | Once canceled, the registration transitions to `CANCELED`, the QR code and download action are immediately removed, and the updated state is reflected in both detail and wallet list. | `web-ticket-wallet` BR-004 and `WJ-03` |
| D-05 | Ineligible registrations (`PENDING`, `FAILED`, `CANCELED`, or workshop already started/ended) do not allow cancellation; they either hide the action or explain why it is unavailable. | Public contract and `WS-09`            |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | On an owned registration detail (`/tickets/:id`), evaluate and display cancellation eligibility. Only `CONFIRMED` registrations whose workshop has not yet started are eligible for student cancellation.                                                                                                  |
| FR-002 | For an eligible registration, present a **Cancel Registration** action. Activating it opens an impact confirmation step showing the workshop title, schedule, and explicit consequences: reservation/seat release, ticket invalidation, and—for paid registrations—100% refund of the registration amount. |
| FR-003 | Provide an optional cancellation reason field in the confirmation step. Trim whitespace, enforce a maximum length of 1000 characters with clear inline validation, and treat blank input as omitted.                                                                                                       |
| FR-004 | Submitting the confirmation triggers a single cancellation request with an idempotent client key, disables duplicate submission while in flight, and shows loading feedback.                                                                                                                               |
| FR-005 | On cancellation success, transition the registration to `CANCELED`, remove the QR code and download action, display a clear confirmation banner (including refund amount/currency for paid registrations), and keep the reconciled state consistent when returning to the wallet list.                     |
| FR-006 | When the registration is ineligible (`PENDING`, `FAILED`, `CANCELED`, or workshop already started/ended), do not permit cancellation. Explain the reason clearly when relevant (e.g., workshop already started or already canceled).                                                                       |
| FR-007 | Handle rejected state transitions (e.g., concurrent cancellation, workshop started between load and submit, or in-flight idempotency conflict) by explaining the rejection, refreshing or reconciling the registration state, and offering a safe return to the detail/wallet.                             |
| FR-008 | Handle transient network failures, offline state, and validation errors without losing the user's entered reason or leaving the UI stuck in a loading state; allow retry with the same idempotency key for transient failures.                                                                             |
| FR-009 | When the session expires during cancellation, redirect through `web-access` sign-in and return to the validated `/tickets/:id` destination without silently auto-submitting a stale mutation.                                                                                                              |
| FR-010 | Preserve the active view and confirmation state through locale (EN/VI) and theme (light/dark) changes. Localize all labels, eligibility/impact copy, validation messages, and status announcements.                                                                                                        |

## Business Rules (BR)

| ID     | Rule                                                                                                                                                                                                                       | Source                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| BR-001 | Only an authenticated `STUDENT` who owns the registration can cancel it in this capability.                                                                                                                                | Product role scope and cancellation contract |
| BR-002 | Cancellation is permitted only when `status === CONFIRMED` and `currentInstant < workshopStartAt`. Once the workshop has started, student self-cancellation is rejected.                                                   | Cancellation contract                        |
| BR-003 | Paid registrations (`priceAtRegistration > 0`) refund 100% of `priceAtRegistration` in the same currency upon cancellation. Free registrations (`priceAtRegistration === 0`) release the seat with no refund object.       | Cancellation contract                        |
| BR-004 | Every cancellation submission generates a UUIDv4 `Idempotency-Key` per attempt. Retrying the same failed attempt reuses the key; starting a new cancellation attempt after a rejected transition or edit uses a fresh key. | Cancellation contract and retry safety       |
| BR-005 | `reason` is optional, trimmed, and at most 1000 characters. Blank/whitespace-only values are omitted.                                                                                                                      | Cancellation contract                        |
| BR-006 | After cancellation succeeds, `status` is `CANCELED`, `qrPayload`/`qrSignature` are no longer exposed, and no download action is available.                                                                                 | `web-ticket-wallet` BR-004 and contract      |
| BR-007 | Unknown or foreign registration IDs produce the same unavailable outcome as `web-ticket-wallet` without revealing ownership or existence.                                                                                  | `web-ticket-wallet` BR-008                   |
| BR-008 | The MOCK implementation uses deterministic synthetic fixtures and resettable in-memory state. No live API, Stripe refund call, or email/notification delivery occurs.                                                      | `WEB-UI-011` and MOCK policy                 |

## User Flow and UI State Matrix

| Scenario | Screen or Entry                     | Expected Behavior                                                                                                                                                             | Baseline                       |
| -------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| WC-01    | Eligible free registration detail   | **Cancel Registration** is visible. Confirmation shows seat release + ticket invalidation (no refund section). Confirming transitions to `CANCELED` and removes QR.           | WEB-UI-005/006/008             |
| WC-02    | Eligible paid registration detail   | Confirmation shows seat release, ticket invalidation, and 100% refund summary (`amount` + `currency`). Confirming transitions to `CANCELED` and displays refund confirmation. | WEB-UI-005/006/008             |
| WC-03    | Optional reason validation          | Reason > 1000 chars (after trim) blocks submission with inline error and preserves input. Blank reason submits cleanly without reason.                                        | WEB-UI-005/006                 |
| WC-04    | Ineligible registration states      | `PENDING`, `FAILED`, `CANCELED`, or started/ended workshops cannot be canceled; UI explains why cancellation is unavailable.                                                  | WEB-UI-005/008                 |
| WC-05    | Rejected transition (conflict/late) | If workshop starts or registration is canceled concurrently before submit, UI shows rejected-transition notice and reconciles to the latest state.                            | WEB-UI-005                     |
| WC-06    | Transient failure / offline / retry | Network/offline error keeps dialog open with entered reason intact and offers Retry. Double-click during in-flight submit is prevented.                                       | WEB-UI-005/011                 |
| WC-07    | Session expiry during cancellation  | Redirects to sign-in and returns to `/tickets/:id` without auto-executing the mutation.                                                                                       | WEB-UI-002/005/006             |
| WC-08    | Narrow/wide, EN/VI, light/dark      | Dialog/drawer, form controls, focus trap/return, and banners work cleanly at 320/390/768/1440 px in both locales and themes without horizontal overflow.                      | WEB-UI-001/003/006/007/012/013 |

## Data, Action and Error Requirements

`registrations` owns the cancellation service method and state reconciliation in `apps/web/src/features/registrations/`. App composition provides the deterministic fake; the feature does not import backend or other feature internals.

| Client Need            | Data or Behavior                                                                                                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eligibility derivation | Pure client helper checks `status === 'CONFIRMED'` and `now < workshopStartAt` to determine eligibility and the reason when ineligible.                                                   |
| Cancel mutation        | `cancelRegistration({ registrationId, reason?, idempotencyKey })` returns the updated registration (`status: 'CANCELED'`, `updatedAt`, and optional `refund: { amount, currency }`).      |
| Wallet reconciliation  | Successful cancellation updates the cached/in-memory registration in both detail and wallet list views so returning to `/tickets` shows `CANCELED` immediately.                           |
| Error classification   | Distinguish `VALIDATION_ERROR` (422), `REJECTED_TRANSITION` (409 / already canceled / workshop started), `NOT_FOUND_OR_FORBIDDEN`, `TRANSIENT_FAILURE`, `OFFLINE`, and `SESSION_EXPIRED`. |

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                                                                                                 | Coverage                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| AC-001 | Given an owned `CONFIRMED` unstarted free registration, when the student opens detail, activates **Cancel Registration**, and confirms, then status becomes `CANCELED`, QR/download disappear, and wallet list reflects `CANCELED`. | FR-001/002/004/005, BR-002/003/006, WC-01 |
| AC-002 | Given an owned `CONFIRMED` unstarted paid registration, when the student confirms cancellation, then the confirmation step shows the 100% refund amount and the success state confirms the refund summary.                          | FR-002/005, BR-003, WC-02                 |
| AC-003 | Given the confirmation step, when the student enters a reason > 1000 trimmed characters, then submission is blocked with an inline error; when blank or valid, submission succeeds.                                                 | FR-003, BR-005, WC-03                     |
| AC-004 | Given `PENDING`, `FAILED`, `CANCELED`, or started/ended registrations, when opened, then cancellation cannot be submitted and an appropriate explanation is shown.                                                                  | FR-001/006, BR-002, WC-04                 |
| AC-005 | Given a concurrent state change or in-flight conflict on submit, when the service rejects the transition, then the UI explains the rejection and reconciles to the latest registration state.                                       | FR-007, BR-004, WC-05                     |
| AC-006 | Given a transient failure or offline state during submit, when the student retries, then the entered reason is preserved, duplicate submits are prevented, and retry reuses the attempt's idempotency key.                          | FR-004/008, BR-004, WC-06                 |
| AC-007 | Given an expired session during cancellation, when the student signs in again, then they return to `/tickets/:id` without automatic mutation execution.                                                                             | FR-009, WC-07                             |
| AC-008 | Given EN/VI, light/dark, and 320/390/768/1440 px viewports, when using the confirmation dialog and feedback states via keyboard/pointer, then focus, contrast, announcements, and layout remain accessible without overflow.        | FR-010, WC-08                             |

## Out of Scope and Dependencies

- No organizer-initiated cancellation (`web-registration-roster`), workshop-wide cancellation (`web-workshop-cancellation`), or payment history list/detail (`web-payment-history`).
- No live HTTP calls, real Stripe refund processing, or email/notification inbox delivery (`web-notifications`).
- Depends on `web-access` and `web-ticket-wallet` (both `DONE` / `VERIFIED`).
