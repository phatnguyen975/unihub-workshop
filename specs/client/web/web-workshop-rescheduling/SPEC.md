# Capability: Workshop Rescheduling

> **Capability:** `web-workshop-rescheduling`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum (`72d1160`)  
> **Approval:** Human approved `SPEC.md` revision 1 and decisions `D-01`–`D-06` on 2026-12-23.

## Actors and Preconditions

`web-workshop-rescheduling` (`WS-14`) continues organizer event management journey `WJ-04` (`web-access` → `web-workshop-authoring` → `web-workshop-publishing` → `web-workshop-rescheduling`, `web-workshop-cancellation`).

- **Authenticated Organizer (`ORGANIZER` with valid `organization`):** Can reschedule an owned `PUBLISHED` workshop by updating `startsAt` and `endsAt` while reviewing the current schedule, lifecycle constraints, and notification impact.
- **Anonymous Visitor:** Cannot access organizer workshop routes. Navigating to `/organizer/workshops*` redirects through `web-access` (`/login?next=...`) and returns after sign-in or temporary-password replacement.
- **Student (`STUDENT`) and Staff (`STAFF`):** Do not have access to organizer workshop routes and receive the standard access-denied page with a safe return action to their role landing page.
- **Organizer without organization claim:** Renders the missing-organization fallback per `web-access` (`missingOrg`).

### Entry and Exit Points

- **Entry:**
  - **Reschedule** button on a `PUBLISHED` workshop in `/organizer/workshops/:id` (`AdminWorkshopDetailPage`).
  - **Reschedule** button/link inside the locked schedule section of `/organizer/workshops/:id/edit` (`PublishedWorkshopEditorPage`).
  - **Reschedule** row action icon on a `PUBLISHED` workshop in `/organizer/workshops` (`AdminWorkshopListPage`).
- **Exit:** Updated `PUBLISHED` workshop view (`/organizer/workshops/:id`, `/organizer/workshops/:id/edit`, or `/organizer/workshops`) reflecting the new `startsAt`, `endsAt`, `updatedAt`, and incremented `version`, or re-authentication on session expiry.

### Consumed Prerequisites

| Producer Capability       | Consumed Output                                                                                                                                                  | Approved Revision / Evidence                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `web-access`              | Session restoration, `ORGANIZER` role + organization guard, safe `?next=` return intent, session-expiry flow, organizer workspace shell & sidebar                | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK `72d1160`, accepted login/temp-password INTEGRATION (2026-12-15) |
| `web-workshop-authoring`  | Organizer workshop list, detail page, `AdminWorkshopService` HTTP adapter, date-time conversion helpers (`toDateTimeLocalValue` / `fromDateTimeLocalValue`)      | `SPEC.md` rev 1, `tasks.md` rev 1, accepted INTEGRATION (`1248c40`, 2026-12-22)                                   |
| `web-workshop-publishing` | Published workshop editing lifecycle (`PublishedWorkshopEditorPage`), `PUBLISHED` status actions, `PublishWorkshopDialog` `<dialog>` pattern & conflict recovery | `SPEC.md` rev 1, `tasks.md` rev 1, accepted INTEGRATION (`d71b044`, 2026-12-23)                                   |

### Reference Sources

| Source                                                                                                                                                             | Concern                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| [Product Overview](../../../../docs/product-overview.md) and [Product Features](../../../../docs/product-features.md)                                              | `workshop-rescheduling` scope and organizer tenant isolation                         |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                            | `WS-14`, journey `WJ-04`, `workshops` source ownership                               |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                          | Visual baseline, `WEB-UI-001`–`014`, organizer sidebar/table/editor/dialog rules     |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                            | `src/features/workshops/` boundaries, `src/app/` composition, Tailwind conventions   |
| [Workshop Rescheduling Contract](../../../../contracts/http/features/workshop-rescheduling.md)                                                                     | Approved REST contract for `PATCH /api/v1/admin/workshops/{id}/reschedule`           |
| [AdminWorkshopController.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/controllers/AdminWorkshopController.java)         | Verified backend endpoint (`rescheduleWorkshop`)                                     |
| [RescheduleWorkshopUseCaseImpl.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/application/usecases/RescheduleWorkshopUseCaseImpl.java) | Verified validation, speaker & location collision checks, optimistic locking, outbox |
| [WorkshopResponse.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/dto/WorkshopResponse.java)                               | Verified response DTO fields (no `activeRegistrationCount` field currently present)  |

### Decision Record (Confirm or Adjust Before Planning)

| ID   | Proposed Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Status    | Gap Resolved |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | ------------ |
| D-01 | Build directly with React + Tailwind CSS v4 and integrate straight against the live backend HTTP API (`INTEGRATION` mode). Skip deterministic mock build and plain HTML prototype stages (consistent with `web-workshop-authoring` and `web-workshop-publishing`).                                                                                                                                                                                                             | Confirmed | User request |
| D-02 | **Affected participants display:** Keep `WorkshopResponse` unchanged on the backend (no new `activeRegistrationCount` field, consistent with `web-workshop-publishing` `D-02`). Show a clear impact notice inside the reschedule dialog explaining that confirmed/pending registered participants will be notified asynchronously about the schedule change. _(Alternative: add `activeRegistrationCount` to backend `WorkshopResponse` so the dialog shows the exact count.)_ | Confirmed | Gap #1       |
| D-03 | **UI surface & entry points:** Use a single reusable native `<dialog>` component (`RescheduleWorkshopDialog`) — no new standalone route. Expose **Reschedule** on `PUBLISHED` workshops in three places: (1) `AdminWorkshopDetailPage` next to **Edit**, (2) `PublishedWorkshopEditorPage` inside/beside the locked schedule block, and (3) `AdminWorkshopListPage` row actions. `DRAFT`, `COMPLETED`, and `CANCELED` workshops do not show **Reschedule**.                    | Confirmed | Gap #2       |
| D-04 | **Timezone handling:** Reuse `toDateTimeLocalValue` / `fromDateTimeLocalValue` (`<input type="datetime-local">`) converting to ISO-8601 UTC (`Z`) on submit. Clearly display the current schedule formatted with `Intl` alongside the workshop's `timezone` (e.g. `Asia/Ho_Chi_Minh`) and note the browser local timezone used by the datetime inputs when it differs, so organizers avoid off-by-hours mistakes.                                                              | Confirmed | Gap #3       |
| D-05 | **Collision error messages:** Reuse the backend's `detail` and `validationErrors` verbatim (speaker collisions already include the conflicting speaker email; location collision returns the conflict description). Do not add a separate lookup endpoint or expose other organizations' workshop titles across tenants. _(Alternative: include colliding workshop ID/label from same-org workshops only in `RescheduleWorkshopUseCaseImpl`.)_                                 | Confirmed | Gap #4       |
| D-06 | **Unchanged schedule prevention:** Client-side validation disables/blocks submitting when the proposed `[startsAt, endsAt]` matches the workshop's current `[startsAt, endsAt]` (same epoch minute), avoiding unnecessary reschedule events and notifications.                                                                                                                                                                                                                 | Confirmed | UX hygiene   |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | Show a **Reschedule** action exclusively for `PUBLISHED` workshops on `/organizer/workshops` (row action icon), `/organizer/workshops/:id` (header action button next to **Edit**), and `/organizer/workshops/:id/edit` (`PublishedWorkshopEditorPage`, next to the locked schedule display). `DRAFT`, `COMPLETED`, and `CANCELED` workshops must not expose **Reschedule**.                                                                                                                                                                                               |
| FR-002 | Opening `RescheduleWorkshopDialog` displays the workshop title, `location`, current `startsAt`–`endsAt` (with `timezone`), speaker count (if any), and an impact notice stating that changing the schedule triggers asynchronous notifications to registered participants while `location`, `price`, `capacity`, and `speakers` remain unchanged.                                                                                                                                                                                                                          |
| FR-003 | Pre-fill **New start time** (`startsAt`) and **New end time** (`endsAt`) `<input type="datetime-local">` fields from the workshop's current schedule using `toDateTimeLocalValue`. Display the active timezone note when the workshop's `timezone` is present.                                                                                                                                                                                                                                                                                                             |
| FR-004 | Validate inputs client-side before calling the API: both `startsAt` and `endsAt` are required and valid timestamps; `startsAt` must be strictly in the future (`> now()`); `endsAt` must be strictly after `startsAt`; and the new window must differ from the current `[startsAt, endsAt]` (`D-06`). Show inline field errors using semantic tokens without clearing user input.                                                                                                                                                                                          |
| FR-005 | Submitting **Confirm reschedule** prevents duplicate requests while pending, converts inputs via `fromDateTimeLocalValue` (ISO-8601 UTC `Z`), and calls `PATCH /api/v1/admin/workshops/{id}/reschedule` with strictly `{ version, startsAt, endsAt }` — never sending prohibited fields (`title`, `description`, `coverImageUrl`, `location`, `capacity`, `price`, `currency`, `speakers`, `status`, `organizationId`).                                                                                                                                                    |
| FR-006 | On `200 OK`, close the dialog, update the caller's state (`startsAt`, `endsAt`, `updatedAt`, incremented `version`) from the returned `AdminWorkshopDetail`, and show a success toast confirming the new schedule has been saved and participant notifications are queued asynchronously.                                                                                                                                                                                                                                                                                  |
| FR-007 | When `PATCH /api/v1/admin/workshops/{id}/reschedule` fails: on `422` (speaker collision, location collision, past `startsAt`, invalid range, non-`PUBLISHED` status, or prohibited field), keep the dialog open with user inputs intact and display `detail` plus `validationErrors` clearly; on `409 Conflict`, inform the user the workshop was modified elsewhere and offer **Reload latest** to re-fetch `GET /api/v1/admin/workshops/{id}` and refresh `version` and current schedule; on `401`, close the dialog and redirect via `web-access` to `/login?next=...`. |
| FR-008 | On `429 Rate Limited`, `offline`, or `unavailable` errors, preserve the entered schedule and show recoverable error feedback inside the dialog allowing the organizer to retry safely.                                                                                                                                                                                                                                                                                                                                                                                     |
| FR-009 | Support English (`EN` default) and Vietnamese (`VI`) in-memory via `useLocale` and `Intl` formatting without translating user-authored content, and support Light and Dark themes independently with semantic tokens (`WEB-UI-001`, `007`, `012`).                                                                                                                                                                                                                                                                                                                         |

## Business Rules (BR)

| ID     | Rule                                                                                                                                                                                               | Source                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| BR-001 | Only an authenticated `ORGANIZER` matching the workshop's `organizationId` may reschedule a workshop.                                                                                              | Contract §1–§3, `web-access`                 |
| BR-002 | Only `PUBLISHED` workshops may be rescheduled. `DRAFT` uses draft editing; `COMPLETED` and `CANCELED` are terminal and read-only.                                                                  | Contract §3, `BR-01`                         |
| BR-003 | New `startsAt` must be strictly in the future (`> now()`), and new `endsAt` must be strictly after `startsAt`.                                                                                     | Contract §3, `BR-02`, `BR-03`                |
| BR-004 | Reschedule rejects overlapping active workshops for the same speaker(s) or the same physical location (campus-wide, trimmed, case-insensitive).                                                    | Contract §3, `BR-04`, `BR-05`                |
| BR-005 | Only `{ version, startsAt, endsAt }` may be sent in the request payload. Prohibited fields must never be included.                                                                                 | Contract §3, `BR-06`                         |
| BR-006 | Exact optimistic-locking `version` is required; competing or repeated retries with stale `version` return `409 Conflict`. Repeated sequential reschedules with the latest `version` are permitted. | Contract §3 & §5, `BR-07`                    |
| BR-007 | The backend atomically commits the schedule and emits `WorkshopRescheduledEvent` via Transactional Outbox; the web client does not trigger notification delivery directly.                         | Contract §3 (Side Effects), `BR-08`, `BR-09` |

## User Flow and UI State Matrix

| Scenario | Screen / Entry                                                     | Expected Behavior                                                                                                                                                               | Rule References                    |
| -------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| WOR-01   | Organizer opens **Reschedule** on a `PUBLISHED` workshop           | `RescheduleWorkshopDialog` opens showing title, location, current schedule + timezone, impact notice, and pre-filled `startsAt`/`endsAt` inputs.                                | WEB-UI-005/006                     |
| WOR-02   | Invalid inputs (empty, past start, end ≤ start, unchanged window)  | Inline field validation appears without calling API; user edits are preserved.                                                                                                  | WEB-UI-005/006                     |
| WOR-03   | Valid new schedule submitted (`200 OK`)                            | Calls `PATCH /{id}/reschedule` with `{ version, startsAt, endsAt }`, closes dialog, updates displayed schedule & `version`, shows success toast mentioning async notifications. | WEB-UI-005/006                     |
| WOR-04   | `422` speaker collision or location collision                      | Keeps dialog open with entered values intact; displays server `detail` and `validationErrors` (e.g. conflicting speaker email).                                                 | WEB-UI-005/006                     |
| WOR-05   | `409 Conflict` (stale version)                                     | Keeps dialog open; displays conflict notice with **Reload latest** button calling `GET /{id}` to refresh `version` and current schedule.                                        | WEB-UI-005                         |
| WOR-06   | `DRAFT`, `COMPLETED`, or `CANCELED` workshop in list/detail/editor | No **Reschedule** action is rendered anywhere.                                                                                                                                  | WEB-UI-005                         |
| WOR-07   | `PublishedWorkshopEditorPage` user clicks **Reschedule**           | Opens dialog with current workshop state; on success updates locked schedule display and `version` in place (preserving unsaved edits to `title`/`description`/`capacity`).     | WEB-UI-005/006                     |
| WOR-08   | `401`, `429`, offline, responsive (320–1440 px), EN/VI, Light/Dark | `401` redirects to `/login?next=...`; `429`/offline offer retry; native `<dialog>` traps focus and restores on close; zero horizontal page overflow; contrast holds.            | WEB-UI-001/003/005/006/007/012/013 |

## Data, Action and Error Requirements

Extend `src/features/workshops/` (`model/admin.ts`, `services/adminContract.ts`, `data/http/adminWorkshopService.ts`, and `ui/admin/`):

| Client Type / Method              | Shape / Behavior                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `RescheduleWorkshopInput`         | `{ id: string; version: number; startsAt: string; endsAt: string }` (strictly no prohibited fields)                                        |
| `RescheduleWorkshopResult`        | `{ ok: true; workshop: AdminWorkshopDetail } \| { ok: false; code: AdminWorkshopErrorCode; detail?: string; validationErrors?: string[] }` |
| `RescheduleFormInput`             | `{ startsAtLocal: string; endsAtLocal: string; currentStartsAt: string \| null; currentEndsAt: string \| null }`                           |
| `validateRescheduleForm`          | Pure helper validating required, valid date, `startsAt > now()`, `endsAt > startsAt`, and unchanged-window check (`D-06`).                 |
| `AdminWorkshopService.reschedule` | `reschedule(input: RescheduleWorkshopInput): Promise<RescheduleWorkshopResult>` calling `PATCH /api/v1/admin/workshops/{id}/reschedule`.   |

### Backend / Contract Changes

- **No blocking backend code changes required** under `D-02` and `D-05` (`PATCH /api/v1/admin/workshops/{id}/reschedule` already matches the approved contract).

## Platform, Security and Offline Concerns

- **Route & Role Guards:** All entry points live inside existing `ORGANIZER` + `organization`-guarded routes (`/organizer/workshops`, `/organizer/workshops/:uuid`, `/organizer/workshops/:uuid/edit`).
- **Prohibited Field Hygiene:** The HTTP adapter constructs `{ version, startsAt, endsAt }` explicitly so no other field can leak into the request body.
- **No Sensitive Cross-Tenant Leakage:** Errors from backend collisions display only the contract-provided message without querying or exposing other organizations' workshop records.
- **Accessibility & Dialogs:** `RescheduleWorkshopDialog` uses a native `<dialog>` with `CloseButton`, focus trapping, Escape dismiss (disabled while submitting), `aria-labelledby`/`aria-describedby`, and clear `role="alert"` / `aria-invalid` error wiring.

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                               | Coverage                                 |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| AC-001 | Given a `PUBLISHED` workshop, when viewing list, detail, or published editor, then **Reschedule** is available; for `DRAFT`/`COMPLETED`/`CANCELED`, it is hidden. | FR-001, WOR-06 · Unit/component          |
| AC-002 | Given invalid inputs (missing, past start, end ≤ start, unchanged window), when submitting, then inline validation blocks the API call and preserves user inputs. | FR-003/004, WOR-02 · Unit/component      |
| AC-003 | Given a valid future schedule, when confirming reschedule, then `PATCH /{id}/reschedule` sends only `{ version, startsAt, endsAt }` and updates UI on `200 OK`.   | FR-005/006, WOR-03 · Unit/component/live |
| AC-004 | Given `422` (speaker/location collision or validation) or `409` (stale version), then dialog stays open with inputs preserved and `409` offers **Reload latest**. | FR-007, WOR-04/05 · Unit/component       |
| AC-005 | Given a reschedule performed from `PublishedWorkshopEditorPage`, then the locked schedule and `version` update without discarding unsaved presentation edits.     | FR-006, WOR-07 · Unit/component          |
| AC-006 | Given `401`, `429`, or offline errors, then `401` redirects to login and `429`/offline allow safe retry without losing input.                                     | FR-007/008, WOR-08 · Unit/component      |
| AC-007 | Given EN/VI, Light/Dark, and 320/390/768/1440 px viewports, then labels/dates localize via `Intl`, contrast holds, dialog traps focus, and zero overflow occurs.  | FR-009, WOR-08 · Visual/manual           |

## Baseline References and Scoped Design Additions

Applies `WEB-UI-001`–`007`, `010`, `012`–`014` from [Web UI Design](../../../../docs/client/web/ui-design.md) (rev 6 + Web Access React Acceptance Addendum). Reuses `AdminWorkshopListPage`, `AdminWorkshopDetailPage`, `PublishedWorkshopEditorPage`, `PublishWorkshopDialog`'s `<dialog>` + `CloseButton` composition, and `src/shared/ui/styles.ts` Tailwind v4 utilities.

## Out of Scope and Dependencies

- **Out of Scope:** Location/capacity/speaker/pricing changes during reschedule, workshop cancellation (`web-workshop-cancellation`), notification inbox or email delivery (`web-notifications`), bulk rescheduling, deterministic mock build, and plain HTML prototype.
- **Next Step:** Confirm or adjust decisions `D-01`–`D-06` and approve `SPEC.md` revision 1, then proceed to `specs/client/web/web-workshop-rescheduling/tasks.md` (plan).
