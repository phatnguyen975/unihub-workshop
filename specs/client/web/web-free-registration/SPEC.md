# Capability: Free Workshop Registration

> **Capability:** `web-free-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum  
> **Approval:** Human approved `SPEC.md` revision 1, `prototype/` + `prototype-review.md` revision 1, and `tasks.md` revision 1 as one coherent Web / `MOCK` bundle on 2026-12-07 and authorized `client-build`. Technical verification and human MOCK acceptance remain separate.

## Actors and Preconditions

`web-free-registration` (`WS-07`) is the free-workshop registration step in journey `WJ-01` (`web-workshop-discovery` → `web-access`, `web-student-onboarding` → `web-free-registration` → `web-ticket-wallet`).

- **Anonymous Visitor:** Can view published free workshop details. Clicking **Sign in to continue** navigates to `/login?next=/workshops/<slug>` so that signing in (or activating a student account and signing in) returns the user to the same workshop detail page.
- **Authenticated Student (`STUDENT`):** Can inspect registration eligibility on a published free workshop detail page, open the confirmation dialog, submit a single registration request, handle recoverable errors, and navigate to the confirmed ticket in `/tickets/:id`.
- **Organizer (`ORGANIZER`) and Staff (`STAFF`):** Can view public workshop details, but are not eligible for student registration; no student registration action is offered to non-student roles.

### Consumed Prerequisites

- `web-access` (Accepted MOCK implementation `72d1160`): provides session restoration, role identity, safe return intent (`?next=`), and session-expiry recovery.
- `web-workshop-discovery` (Accepted MOCK implementation): provides `/workshops` catalog, `/workshops/:slug` detail view, advisory seat display, and the visitor sign-in redirect.
- `web-ticket-wallet` (Accepted MOCK implementation): provides `/tickets` and `/tickets/:id` views, QR ticket rendering, and `WalletService` / `WALLET_FIXTURES`.

### Reference Sources

| Source                                                                                                                                                                      | Concern                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [Product Overview](../../../../docs/product-overview.md#5-detailed-scope--core-features) and [Product Features](../../../../docs/product-features.md#4-workshop-registration) | Free workshop registration scope, capacity and ticket expectations               |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                                     | `WS-07`, journey `WJ-01`, ownership and MOCK scope                               |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                                   | Visual baseline, dialog rules, bilingual copy, focus/accessibility and tokens    |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                                     | Feature module boundaries (`workshops`, `registrations`, `app` composition)      |
| [Web Tooling](../../../../docs/client/web/tooling.md)                                                                                                                       | Commands, versions and verification focus                                        |
| [Free Registration Contract](../../../../contracts/http/features/free-workshop-registration.md)                                                                             | Future provider reference for `POST /api/v1/registrations`, idempotency & errors |

### Decision Record

| ID   | Decision                                                                                                                                                                          | Authority                             |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| D-01 | Clicking **Register for free** opens a confirmation dialog showing the workshop summary and a **Confirm registration** button; on success, the dialog transitions to show the confirmed ticket summary with a **View ticket** link (`/tickets/:id`) and a **Close** action. | User selection during this spec stage |
| D-02 | When the signed-in student already has an active (`CONFIRMED` or `PENDING`) registration for the workshop, the detail sidebar displays that status and replaces the registration CTA with a direct **View ticket** link to `/tickets/:id`. | User selection during this spec stage |
| D-03 | Paid workshops (`price > 0`) retain a clear notice that paid registration is not yet available when signed in as `STUDENT`; the registration flow is enabled only for free workshops (`price === 0`). | User selection during this spec stage |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                 |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | On `/workshops/:slug` for a published free workshop (`price === 0`), an authenticated `STUDENT` without an active registration for that workshop and with advisory `seats > 0` sees a primary **Register for free** button. |
| FR-002 | Activating **Register for free** opens a modal confirmation dialog displaying the workshop title, local start/end date and time with timezone, location, fee (**Free**), and two actions: **Cancel** and **Confirm registration**. |
| FR-003 | Activating **Confirm registration** transitions the dialog into a loading/submitting state, disables duplicate confirmation clicks, and sends a registration request with a stable client-generated `idempotencyKey` (UUIDv4) for that logical registration attempt. |
| FR-004 | On a successful (`CONFIRMED`) response, the dialog displays a branded success state with the confirmation summary, registration reference, and a primary **View ticket** link to `/tickets/:registrationId` plus a **Close** button. |
| FR-005 | After a successful registration in `MOCK` mode, the newly created `CONFIRMED` registration and its signed-format QR ticket are immediately persisted in the active mock registration store so that opening **View ticket** (`/tickets/:registrationId`) or **My Tickets** (`/tickets`) displays the new ticket, and the workshop detail sidebar updates to the already-registered state. |
| FR-006 | When the signed-in `STUDENT` already has an active (`CONFIRMED` or `PENDING`) registration for the workshop, the detail sidebar shows the active registration status badge and a **View ticket** link to `/tickets/:registrationId` instead of **Register for free**. |
| FR-007 | If the workshop is paid (`price > 0`), full (`seats === 0` without an existing registration), already started, or viewed by `ORGANIZER`/`STAFF`, no free-registration CTA is shown: paid workshops show the preview notice, full workshops show the sold-out/full status, and non-student roles see no registration CTA. |
| FR-008 | Recoverable registration failures keep the dialog open, display an accessible inline error alert explaining the cause and next action, and re-enable **Confirm registration** (or **Retry**) where safe: (a) **Capacity full** (`409`), (b) **Already registered** (`409` with **View ticket** action if a matching registration exists), (c) **Schedule overlap** (`422`), (d) **Rate limited** (`429` with retry guidance), and (e) **Service unavailable / Offline** (`503` / network failure). |
| FR-009 | Retrying the same failed attempt (e.g., after transient `503` or offline recovery) reuses the same `idempotencyKey` until the attempt succeeds or is explicitly cancelled/closed; closing and reopening the dialog starts a fresh `idempotencyKey`. |
| FR-010 | If the service reports `session-expired` (`401`) during submission, the dialog closes (or surfaces the expiry prompt) and redirects the user to `/login?next=/workshops/<slug>` so they can re-authenticate and resume their intent. |

## Business Rules (BR)

| ID     | Rule                                                                                                                                                                | Source                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| BR-001 | Only authenticated users with role `STUDENT` can register for a workshop. `ORGANIZER`, `STAFF`, and anonymous visitors cannot submit a registration.                 | `docs/product-features.md`, `free-workshop-registration.md` |
| BR-002 | Free registration applies strictly to published workshops with `price === 0` that have not ended or started.                                                          | `free-workshop-registration.md`, Decision D-03      |
| BR-003 | Displayed `seats` on the workshop detail page is advisory; the registration service response is authoritative for capacity acceptance or `capacity-full` rejection.    | `docs/client/web/source-structure.md`, `free-workshop-registration.md` |
| BR-004 | A student may hold at most one active (`CONFIRMED` or `PENDING`) registration per workshop, and cannot register for a workshop whose time slot overlaps an active registration. | `free-workshop-registration.md`                     |
| BR-005 | Every registration submission carries a UUIDv4 `idempotencyKey` per logical attempt to guarantee duplicate-submission safety across double-clicks and transient retries. | `free-workshop-registration.md`                     |
| BR-006 | A free registration transitions directly to `CONFIRMED` with an issued QR ticket payload/signature—never `PENDING` payment.                                          | `docs/client/web/ui-design.md` (`WEB-UI-008`)       |
| BR-007 | Registration state in `MOCK` mode is scoped to the authenticated `studentId`; switching accounts or logging out clears or isolates another student's registrations.  | `docs/client/web/experience-map.md`, `web-ticket-wallet` |

## User Flow and UI State Matrix

| Screen / Action         | State / Scenario | Expected Behavior                                                                                                                                   | Rule References                    |
| ----------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Workshop Detail Sidebar | `S01` Visitor (`price === 0`, `seats > 0`) | Shows **Sign in to continue** linking to `/login?next=/workshops/<slug>`. Signing in returns to the workshop detail page.                            | `WEB-UI-004`, `WEB-UI-005`         |
| Workshop Detail Sidebar | `S02` Student eligible (`price === 0`, `seats > 0`, not registered) | Shows advisory seats and primary **Register for free** button.                                                                                      | `WEB-UI-004`, `WEB-UI-006`         |
| Workshop Detail Sidebar | `S03` Student already registered (`CONFIRMED` or `PENDING`) | Shows active registration status chip and **View ticket** link to `/tickets/:id`.                                                                   | `WEB-UI-005`, D-02                 |
| Workshop Detail Sidebar | `S04` Student on paid workshop (`price > 0`, `seats > 0`) | Shows advisory seats and informational notice that paid registration is not available yet.                                                          | `WEB-UI-004`, D-03                 |
| Workshop Detail Sidebar | `S05` Full workshop (`seats === 0`, not registered) | Shows sold-out / 0 seats indicator in `--danger` and no registration button.                                                                        | `WEB-UI-004`, `WEB-UI-005`         |
| Confirmation Dialog     | `S06` Open confirmation | Native `<dialog>` traps focus, shows workshop title, time + timezone, location, **Free** fee, **Cancel** and **Confirm registration**. Escape/Close dismisses and restores focus. | `WEB-UI-006`, `WEB-UI-007`         |
| Confirmation Dialog     | `S07` Submitting (loading) | **Confirm registration** shows busy/pending state and is disabled (`aria-disabled` / `disabled`); Escape/backdrop dismiss is blocked or safely ignored while in-flight to avoid ambiguous state. | `WEB-UI-005`, `WEB-UI-006`         |
| Confirmation Dialog     | `S08` Success (`CONFIRMED`) | Dialog updates to branded success view with confirmation details, **View ticket** link to `/tickets/:id`, and **Close** button. Advisory seat count decrements or detail updates to registered state. | `WEB-UI-001`, `WEB-UI-005`, `WEB-UI-008` |
| Confirmation Dialog     | `S09` Capacity full (`capacity-full`) | Dialog stays open with inline error alert stating no seats remain; offers **Close** (and updates advisory availability on detail).                   | `WEB-UI-005`, `WEB-UI-006`         |
| Confirmation Dialog     | `S10` Conflict: already registered / schedule overlap | Dialog stays open with inline error alert explaining the conflict; if already registered, offers **View ticket** link when registration ID is known. | `WEB-UI-005`, `WEB-UI-006`         |
| Confirmation Dialog     | `S11` Rate-limited / Service unavailable / Offline | Dialog stays open with persistent error alert, retry guidance (e.g., wait before retrying for rate limit), and **Retry** action reusing the same `idempotencyKey`. | `WEB-UI-005`, `WEB-UI-006`         |
| Confirmation Dialog     | `S12` Session expired (`session-expired`) | Closes dialog and navigates to `/login?next=/workshops/<slug>` with session-expired context.                                                         | `WEB-UI-005`                       |

## Data/Action/Error Requirements

### Client-Owned Models

- **Workshop Reference (from `workshops`):** `workshopId` (or stable `slug` mapped to `workshopId` in mock fixtures), `slug`, `title` (`{ en, vi }`), `startsAt`, `endsAt`, `timezone`, `location`, `price`, `seats`, `published`.
  - *Note:* `Workshop` in `apps/web/src/features/workshops/model/discovery.ts` currently uses `slug` without an explicit `id` field; in `MOCK` mode, `workshopId` can be added to `Workshop` / `fixtures.json` (aligned with `WALLET_FIXTURES` such as `ws-design-sprint` or UUIDs) so `registrations` and `workshops` share a deterministic identifier.
- **Free Registration Request:**
  - `studentId: string`
  - `workshopId: string`
  - `workshopSlug: string`
  - `idempotencyKey: string` (UUIDv4 generated per dialog confirmation session)
- **Free Registration Result (Discriminated Union):**
  - `{ kind: "confirmed"; registration: RegistrationDetail; advisorySeatsRemaining: number }`
  - `{ kind: "already-registered"; existingRegistrationId: string | null }`
  - `{ kind: "capacity-full" }`
  - `{ kind: "schedule-overlap"; conflictingTitle?: string }`
  - `{ kind: "not-eligible"; reason: "paid-workshop" | "not-published" | "already-started" | "forbidden" }`
  - `{ kind: "rate-limited"; retryAfterSeconds: number }`
  - `{ kind: "unavailable" }`
  - `{ kind: "offline" }`
  - `{ kind: "session-expired" }`

### Service Contract & Mock Scenarios

- Extend or compose the `registrations` service boundary (`RegistrationService` / `WalletService`) with:
  - `findActiveRegistrationForWorkshop(studentId: string, workshopSlugOrId: string): Promise<RegistrationDetail | null>` (or derived from student's registrations)
  - `registerFreeWorkshop(input: FreeRegistrationInput, signal?: AbortSignal): Promise<FreeRegistrationResult>`
- **Deterministic Mock Scenarios (for `ReviewTools` & E2E):**
  - `happy` (default): confirms registration, issues mock QR ticket, adds record to student's in-memory wallet store, decrements mock workshop seats.
  - `slow`: delays response (e.g., 1200 ms) to verify loading state and duplicate-click prevention.
  - `capacity-full`: returns `{ kind: "capacity-full" }` even when advisory seats showed `> 0`.
  - `already-registered`: returns `{ kind: "already-registered", existingRegistrationId }`.
  - `schedule-overlap`: returns `{ kind: "schedule-overlap", conflictingTitle }`.
  - `rate-limited`: returns `{ kind: "rate-limited", retryAfterSeconds: 10 }`.
  - `unavailable`: returns `{ kind: "unavailable" }`.
  - `offline`: returns `{ kind: "offline" }`.
  - `session-expired`: returns `{ kind: "session-expired" }`.

## Platform, Security and Offline Concerns

- **Accessibility & Keyboard (`WEB-UI-006`):** Confirmation dialog uses native `<dialog>` with `aria-labelledby` and `aria-describedby`, `CloseButton` in top-right, initial focus on a safe control, Escape handling (blocked during active submission), and focus restoration to the **Register for free** trigger on close. Status/error alerts use `role="alert"` or `aria-live="assertive"` / `"polite"` appropriately.
- **Responsive & Bilingual (`WEB-UI-003`, `WEB-UI-007`):** Mobile-first layout at 320 / 390 / 768 / 1440 px with zero horizontal overflow. Full EN/VI translation keys in `shared/ui/en.json` and `shared/ui/vi.json`; workshop authored title/location remain untranslated.
- **Double-Submit & Idempotency:** Button disables immediately on submit; in-flight guard prevents concurrent mutations; retries reuse the same `idempotencyKey`.
- **Role & Session Isolation:** Registration state is keyed by `studentId`; logout or session switch clears cached registration views (`clearWalletViewCache()` and Query cache removal). Client role checks only control UI presentation; `MOCK` service also enforces `STUDENT` eligibility.
- **Native Evidence:** `Not Applicable` — this capability is Web-only.

## Acceptance Criteria

### Code-Testable Criteria

- **AC-001 (FR-001, S02):** *Given* an authenticated `STUDENT` viewing a published free workshop (`price === 0`, `seats > 0`) with no active registration, *When* the detail page renders, *Then* the **Register for free** button is visible and enabled.
- **AC-002 (FR-002, S06):** *Given* an eligible `STUDENT` on `/workshops/:slug`, *When* they activate **Register for free**, *Then* a modal `<dialog>` opens displaying the workshop title, formatted date/time + timezone, location, **Free** fee, **Cancel**, and **Confirm registration**.
- **AC-003 (FR-003, S07):** *Given* the confirmation dialog is open, *When* the student activates **Confirm registration** while the request is pending (`slow` scenario), *Then* the confirm button becomes disabled with a loading indicator and repeated clicks do not trigger a second service call.
- **AC-004 (FR-004, FR-005, S08):** *Given* the `happy` scenario, *When* **Confirm registration** succeeds, *Then* the dialog displays the confirmed state with a **View ticket** link to `/tickets/<newId>` and **Close**, and navigating to `/tickets/<newId>` or `/tickets` displays the newly issued `CONFIRMED` QR ticket.
- **AC-005 (FR-006, S03):** *Given* a `STUDENT` who already holds a `CONFIRMED` or `PENDING` registration for the workshop (either pre-seeded or just registered), *When* viewing `/workshops/:slug`, *Then* the sidebar shows the active registration status and a **View ticket** link to `/tickets/<id>` instead of **Register for free**.
- **AC-006 (FR-007, S01, S04, S05):** *Given* (a) an anonymous visitor, (b) a `STUDENT` viewing a paid workshop (`price > 0`), (c) a `STUDENT` viewing a full workshop (`seats === 0`), or (d) an `ORGANIZER`/`STAFF` user, *When* viewing `/workshops/:slug`, *Then* no **Register for free** button is rendered; visitors see **Sign in to continue**, paid workshops show the preview notice, and full workshops show 0 seats.
- **AC-007 (FR-008, FR-009, S09–S11):** *Given* a failure scenario (`capacity-full`, `already-registered`, `schedule-overlap`, `rate-limited`, `unavailable`, `offline`), *When* **Confirm registration** is submitted, *Then* the dialog stays open with the matching localized error message and next action, and retrying a transient failure (`unavailable`/`offline`) reuses the exact same `idempotencyKey`.
- **AC-008 (FR-010, S12):** *Given* the `session-expired` scenario, *When* **Confirm registration** is submitted, *Then* the user is redirected to `/login?next=/workshops/<slug>`.

### Visual and Human Criteria

- **AC-009 (`WEB-UI-001`, `WEB-UI-012`):** Confirmation dialog, error alerts, and success state match the light and dark semantic token palettes with readable contrast.
- **AC-010 (`WEB-UI-003`, `WEB-UI-006`):** Dialog and detail sidebar reflow cleanly across 320, 390, 768, and 1440 px viewports without horizontal overflow; keyboard Tab order, Escape dismissal, and focus restoration work as specified, and axe-core reports no violations.
- **AC-011 (`WEB-UI-007`):** English and Vietnamese copy are natural, complete, and free of clipped labels.

## Baseline References and Scoped Design Additions

- References global rules `WEB-UI-001` through `WEB-UI-013` from [ui-design.md](file:///C:/Users/GIGA/Projects/unihub-workshop/docs/client/web/ui-design.md) (Revision 6).
- No changes to the global UI baseline are required; the confirmation/success dialog reuses existing `<dialog>`, `CloseButton`, button, status chip, and alert patterns.
- Prototype artifact location (next step): `specs/client/web/web-free-registration/prototype/`.

## Out of Scope and Dependencies

- **Out of Scope:** Paid workshop registration (`web-paid-registration`), registration cancellation (`web-registration-cancellation`), live HTTP/API integration (`client-integrate`), SSE real-time seat updates, and email/notification inbox delivery (`web-notifications`).
- **Cross-Capability Dependencies:**
  - `AppRoutes` composes `WorkshopDiscovery` with the registration status/action seam from `features/registrations` without introducing direct feature-to-feature imports (`workshops` must not import `registrations`).
  - **Bundle Submitted for Approval:** `specs/client/web/web-free-registration/SPEC.md` (revision 1), pending `prototype/` + `prototype-review.md` and `tasks.md`.
