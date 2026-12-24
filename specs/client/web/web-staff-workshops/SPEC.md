# Capability: Staff Assigned Workshop Portal

> **Capability:** `web-staff-workshops`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum (`72d1160`)  
> **Approval:** Human approved `SPEC.md` revision 1 and decisions `D-01`–`D-06` on 2026-12-24.

## Actors and Preconditions

`web-staff-workshops` (`WS-19`) implements staff journey `WJ-10` (`web-access` → `web-staff-workshops`).

- **Authenticated Staff (`STAFF` with valid `organization`):**
  - Can view a paginated, filterable list of workshops they are explicitly assigned to (`PUBLISHED` and `COMPLETED`; `CANCELED` workshops are excluded server-side).
  - Can open a detail view for an assigned workshop showing schedule, venue/location, organization, assignment date, description, and check-in preparation guidance instructing the staff member to continue QR scanning and offline check-in on the UniHub Mobile app.
  - Has strictly read-only informational access on web — no camera/QR scanner, no manual check-in, no offline capture, and no device sync queue editor.
- **Anonymous Visitor:** Cannot access `/staff/workshops` or `/staff/workshops/:id`. Navigating to either route redirects through `web-access` (`/login?next=...`) and returns after sign-in or temporary-password replacement.
- **Student (`STUDENT`) and Organizer (`ORGANIZER`):** Do not have access to `/staff/workshops` routes and receive the standard access-denied page with a safe return action to their role landing page.
- **Staff without organization claim:** Renders the missing-organization fallback per `web-access` (`missingOrg`).

### Entry and Exit Points

- **Entry:**
  - Role landing destination after `STAFF` login (`landing("STAFF") === "/staff/workshops"`).
  - Account menu dropdown entry in `Shell.tsx` (`staffWorkshops` → `/staff/workshops`).
  - _(Optional top navigation link proposed in `D-05`.)_
  - Workshop card link from `/staff/workshops` to `/staff/workshops/:id`.
- **Exit:**
  - Back navigation link on `/staff/workshops/:id` to `/staff/workshops`.
  - Standard shell navigation (account settings, public discovery, sign out).

### Consumed Prerequisites

| Producer Capability | Consumed Output                                                                                                       | Approved Revision / Evidence                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `web-access`        | Session restoration, `STAFF` role + organization guard, safe `?next=` return intent, session-expiry flow, `Shell.tsx` | `SPEC.md` rev 1, `tasks.md` rev 1, accepted MOCK `72d1160`, accepted login/temp-password INTEGRATION (2026-12-15) |

### Reference Sources

| Source                                                                                                                                                               | Concern                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [Product Overview](../../../../docs/product-overview.md) and [Product Features](../../../../docs/product-features.md)                                                | `mobile-offline-checkin` web staff portal scope (no scanner/offline capture on web)              |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                              | `WS-19`, journey `WJ-10`, `workshops` source ownership                                           |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                            | Visual baseline, `WEB-UI-001`–`007`, `010`, `012`, `013`, mobile-first responsive rules          |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                              | `src/features/workshops/` boundaries, `src/app/` route composition, Tailwind conventions         |
| [Mobile Offline Check-in Contract](../../../../contracts/http/features/mobile-offline-checkin.md)                                                                    | Approved `GET /api/v1/workshops/assigned` wire format, query validation, error codes             |
| [StaffWorkshopController.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/controllers/StaffWorkshopController.java)           | Verified `GET /api/v1/workshops/assigned` endpoint (`@PreAuthorize("hasRole('STAFF')")`)         |
| [StaffAssignedWorkshopResponse.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/dto/StaffAssignedWorkshopResponse.java)       | Verified 11-field response DTO (`id`..`assignedAt`; omits `timezone`, `capacity`, `speakers`)    |
| [GetPublicWorkshopUseCaseImpl.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/application/usecases/GetPublicWorkshopUseCaseImpl.java)     | Confirmed public detail returns `404` for non-`PUBLISHED` (including `COMPLETED`) workshops      |
| [AttendanceSummaryController.java](../../../../apps/backend/src/main/java/com/unihub/workshop/attendances/presentation/controllers/AttendanceSummaryController.java) | Confirmed `GET /api/v1/workshops/{workshopId}/attendances/summary` allows `STAFF`                |
| [access.ts](../../../../apps/web/src/features/identity/model/access.ts)                                                                                              | Confirmed `requiredRole()` and `safeDestination()` currently allow only exact `/staff/workshops` |

### Decision Record (Confirm or Adjust Before Planning)

| ID   | Proposed Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Status    | Gap Resolved |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------ |
| D-01 | Build directly with React + Tailwind CSS v4 and integrate straight against the live backend HTTP API (`INTEGRATION` mode). Skip deterministic mock build and plain HTML prototype stages (consistent with recent web capabilities and explicit user request).                                                                                                                                                                                                                                                                                                                                           | Proposed  | User request |
| D-02 | **Backend detail endpoint (`GET /api/v1/workshops/assigned/{workshopId}`):** Add a read-only `GET /api/v1/workshops/assigned/{workshopId}` endpoint (`STAFF` role, scoped strictly to workshops the caller is assigned to and not `CANCELED`) so deep links, reloads, and `COMPLETED` assigned workshops work reliably without depending on `PublicWorkshopController` (which returns `404` for `COMPLETED`). Update `contracts/http/features/mobile-offline-checkin.md`. _(Alternative: reuse router state from the list and fall back to public detail only for `PUBLISHED`.)_                        | Confirmed | Gap #1       |
| D-03 | **Missing workshop metadata (`timezone`, `capacity`, `speakers`):** Add `timezone` (nullable/defaulted), `capacity`, and optional `speakers` to the staff assigned workshop detail response (and `timezone` to the list item `StaffAssignedWorkshopResponse` so schedule times display accurately in the workshop's timezone). Keep all existing fields backward-compatible. _(Alternative: keep `StaffAssignedWorkshopResponse` unchanged and format using browser local timezone.)_                                                                                                                   | Confirmed | Gap #2       |
| D-04 | **Read-only attendance summary on Staff Detail:** Show a compact read-only **Check-in status** strip (`checkedInCount`, `confirmedCount`, `capacity`, `checkInPercentage` progress bar) fetched from `GET /api/v1/workshops/{workshopId}/attendances/summary` (already authorized for `STAFF`). Do **not** render `recentScans` PII (names/emails/student numbers), SSE live stream controls, or any scan/override actions. Degrade cleanly if the summary endpoint fails (`503`/offline) without hiding the workshop details. _(Alternative: omit attendance summary completely on web staff portal.)_ | Confirmed | Gap #3       |
| D-05 | **Navigation & route guards:** Extend `requiredRole()` and `safeDestination()` in `src/features/identity/model/access.ts` to allow `/staff/workshops/:uuid` (and staff query params `q`, `status`, `from`, `to`). Add a **My Workshops** / **Assigned Workshops** link to the top navigation bar in `Shell.tsx` for `STAFF` (matching `STUDENT`'s `My Tickets`), keeping the full-width layout without the organizer sidebar. _(Alternative: keep `/staff/workshops` only in the account dropdown.)_                                                                                                    | Confirmed | Gap #4       |
| D-06 | **Module ownership & UI layout:** Place staff assigned workshop client models, service contract (`StaffWorkshopService`), HTTP adapter, and UI (`StaffWorkshopListPage`, `StaffWorkshopDetailPage`) under `src/features/workshops/` (matching `source-owner: workshops`). Reuse `WorkshopStatusBadge`, `src/shared/ui/styles.ts` compositions (`walletPage`, `walletCard`, `walletStatePanel`, `notice`, `btn`, `btnSecondary`), `Avatar`, and `format.ts`. Add mobile-first layout (`320`–`1440 px`).                                                                                                  | Confirmed | Gap #5       |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | Provide routes `/staff/workshops` (list) and `/staff/workshops/:id` (detail) guarded by `STAFF` role + organization claim via `web-access`, with safe `?next=` return after login/temporary-password change (`D-05`).                                                                                                                                                                                                                                                       |
| FR-002 | On `/staff/workshops`, fetch and display the authenticated staff member's assigned workshops via `GET /api/v1/workshops/assigned` sorted by `startsAt ASC, id ASC`. Each card displays cover thumbnail (if present), title, status badge (`PUBLISHED` / `COMPLETED`), formatted date/time (with timezone when provided per `D-03`), location, organization name, and `assignedAt`.                                                                                          |
| FR-003 | Provide list controls synchronized with URL query parameters: debounced search input `q` (max 200 chars, matches title/slug/location), status filter (`All` / `PUBLISHED` / `COMPLETED` only — never `CANCELED`), and date range (`from` / `to` date filters validated so `from <= to`, converted to ISO-8601 UTC boundaries when calling the API). Provide a **Clear filters** action when any filter is active.                                                           |
| FR-004 | Support keyset cursor pagination via a **Load more** button when `cursor.hasMore` is `true`, appending results without duplicates and disabling the button while loading the next page. Reset cursor automatically whenever filters change.                                                                                                                                                                                                                                 |
| FR-005 | On `/staff/workshops/:id`, load the assigned workshop detail (`GET /api/v1/workshops/assigned/{id}` per `D-02`). Display back link to `/staff/workshops`, cover image (when available), status badge, title, organization name, `assignedAt`, full schedule (start/end + timezone), location, description, and speakers (when provided per `D-03`).                                                                                                                         |
| FR-006 | Display a clear **Check-in on Mobile** preparation card on `/staff/workshops/:id` summarizing practical preparation steps (confirm venue/time, install/open UniHub Mobile, sign in with your staff account, cache workshop before going offline) and explicitly stating that QR scanning and offline check-in are performed on mobile only.                                                                                                                                 |
| FR-007 | _(Conditional on `D-04`)_ Display a compact read-only **Check-in status** progress card on `/staff/workshops/:id` from `GET /api/v1/workshops/{workshopId}/attendances/summary` (`checkedInCount`, `confirmedCount`, `capacity`, clamped progress bar). Omit `recentScans` PII. Handle summary failure independently with a subtle inline message + retry so workshop detail stays readable.                                                                                |
| FR-008 | Provide clear states for both list and detail: initial loading skeleton/progress, empty assigned list ("No workshops assigned yet"), filtered empty list ("No matching workshops" + **Clear filters**), `400` validation/cursor error (offer reset filters & reload), `401` redirect to `/login?next=...`, `403`/`404` safe access/not-found fallback, `429` (`Retry-After` hint if present), `503`/`500`/offline recoverable error banner (`role="alert"`) with **Retry**. |
| FR-009 | Support English (`EN` default) and Vietnamese (`VI`) in-memory via `useLocale` and `Intl` formatting without translating user-authored titles, locations, descriptions, speaker names, or organization names. Support Light and Dark themes independently with semantic tokens (`WEB-UI-001`, `007`, `012`).                                                                                                                                                                |

## Business Rules (BR)

| ID     | Rule                                                                                                                                              | Source                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| BR-001 | Only an authenticated `STAFF` user may access `/staff/workshops`, `/staff/workshops/:id`, and `GET /api/v1/workshops/assigned*`.                  | Contract §3, `web-access`          |
| BR-002 | Assigned workshop list excludes `CANCELED` workshops server-side. Valid `status` filter values are `PUBLISHED` and `COMPLETED` only.              | Contract §3, repository query      |
| BR-003 | Keyset pagination cursors are bound to the active filter fingerprint; changing any filter invalidates the previous cursor and starts from page 1. | Contract §3                        |
| BR-004 | `from` must be less than or equal to `to` when both are specified; `q` must not exceed 200 characters.                                            | Contract §3, `StaffWorkshopFilter` |
| BR-005 | This capability is strictly read-only on web. No QR camera scanner, manual check-in action, offline queue editor, or sync trigger is exposed.     | `product-features.md`, `WS-19`     |
| BR-006 | Do not render student PII (`recentScans[].student` email/student number/full name) in the web staff portal.                                       | `D-04`, privacy minimization       |

## User Flow and UI State Matrix

| Scenario | Screen / Entry                                                       | Expected Behavior                                                                                                                                                | Rule References                    |
| -------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| WSW-01   | Staff signs in (or opens `/staff/workshops`)                         | Loads first page of assigned workshops sorted `startsAt ASC, id ASC`; renders cards with status badge, schedule, location, organization, and `assignedAt`.       | WEB-UI-002/004/005                 |
| WSW-02   | Staff searches `q`, selects `status`, or picks `from`/`to` dates     | Resets pagination cursor, updates URL query params, fetches filtered page; shows inline validation if `from > to`.                                               | WEB-UI-005/006/007                 |
| WSW-03   | Staff clicks **Load more** when `hasMore === true`                   | Appends next page items without duplicating IDs; shows loading state on button while fetching.                                                                   | WEB-UI-005                         |
| WSW-04   | Staff has 0 assigned workshops (or 0 matching filters)               | Shows tailored empty state: no assignments message vs no matches message with **Clear filters**.                                                                 | WEB-UI-005                         |
| WSW-05   | Staff opens `/staff/workshops/:id` (including `COMPLETED` or reload) | Loads workshop detail via `GET /api/v1/workshops/assigned/{id}` (`D-02`), renders schedule/location/description/speakers + Mobile check-in preparation card.     | WEB-UI-003/005/006                 |
| WSW-06   | Staff views Check-in status on detail (`D-04`)                       | Shows read-only `checkedInCount`, `confirmedCount`, `capacity`, and clamped progress bar; summary error degrades independently without hiding workshop details.  | WEB-UI-005                         |
| WSW-07   | `400` bad cursor/params, `403`, or `404`                             | `400` cursor mismatch offers reset/reload; `403`/`404` on detail render safe not-found/access view with back link to `/staff/workshops`.                         | WEB-UI-005                         |
| WSW-08   | `401`, `429`, `503`, `500`, offline, 320–1440 px, EN/VI, Dark/Light  | `401` redirects to `/login?next=...`; `429`/`503`/`500`/offline offer **Retry** (`Retry-After` when present); zero horizontal page overflow; EN/VI & Light/Dark. | WEB-UI-001/003/005/006/007/012/013 |

## Data, Action and Error Requirements

### Client Models & Service Contract (`src/features/workshops/`)

| Client Type / Method                         | Shape / Behavior                                                                                                                                                                                                                                                            |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StaffAssignedWorkshopStatus`                | `"PUBLISHED" \| "COMPLETED"`                                                                                                                                                                                                                                                |
| `StaffAssignedWorkshopItem`                  | `{ id: string; title: string; slug: string; description: string \| null; coverImageUrl: string \| null; location: string; startsAt: string; endsAt: string; timezone?: string \| null; status: StaffAssignedWorkshopStatus; organizationName: string; assignedAt: string }` |
| `StaffAssignedWorkshopDetail`                | Extends `StaffAssignedWorkshopItem` with optional `timezone: string \| null`, `capacity: number \| null`, `speakers: Array<{ id: string; name: string; title?: string \| null; avatarUrl?: string \| null }>` (`D-02`, `D-03`)                                              |
| `StaffAttendanceSnapshot` _(per `D-04`)_     | `{ workshopId: string; capacity: number; confirmedCount: number; checkedInCount: number; checkInPercentage: number }`                                                                                                                                                       |
| `StaffWorkshopListQuery`                     | `{ q?: string; status?: StaffAssignedWorkshopStatus; from?: string; to?: string; cursor?: string; size?: number }`                                                                                                                                                          |
| `StaffWorkshopService.listAssigned`          | `GET /api/v1/workshops/assigned` → returns paginated items + `cursor` or typed error (`bad-request`, `unauthorized`, `forbidden`, `rate-limited`, `unavailable`, `offline`) + optional `retryAfterSeconds`                                                                  |
| `StaffWorkshopService.getAssignedDetail`     | `GET /api/v1/workshops/assigned/{workshopId}` (`D-02`) → returns `StaffAssignedWorkshopDetail` or typed error (`invalid-id`, `unauthorized`, `forbidden`, `not-found`, `rate-limited`, `unavailable`, `offline`)                                                            |
| `StaffWorkshopService.getAttendanceSnapshot` | `GET /api/v1/workshops/{workshopId}/attendances/summary` (`D-04`) → maps only aggregate counts (discards `recentScans`)                                                                                                                                                     |

### Backend / Contract Changes (Conditional on `D-02` and `D-03`)

- **If `D-02` / `D-03` are confirmed:**
  1. Add `timezone` to `StaffAssignedWorkshop` domain record / SQL query / `StaffAssignedWorkshopResponse` (backward-compatible optional field).
  2. Add `GET /api/v1/workshops/assigned/{workshopId}` to `StaffWorkshopController` returning `StaffAssignedWorkshopDetailResponse` (includes `timezone`, `capacity`, and `speakers`; rejects unassigned, missing, or `CANCELED` workshops with `404 Not Found` to avoid enumeration).
  3. Update `contracts/http/features/mobile-offline-checkin.md` with the new detail endpoint and additive `timezone` field.
  4. Add targeted backend unit/controller tests for assigned detail retrieval (happy path `PUBLISHED` & `COMPLETED`, unassigned `404`, `CANCELED` `404`, non-`STAFF` `403`, invalid UUID `400`).

## Platform, Security and Offline Concerns

- **Route & Role Guards:** `/staff/workshops` and `/staff/workshops/:id` are guarded by `STAFF` + `organization` claim in `AppRoutes.tsx` and `access.ts` (`D-05`).
- **Privacy & Least Privilege:** No student PII is displayed or cached (`D-04`). Do not store assigned workshop responses in `localStorage` on web (offline caching belongs to mobile).
- **Accessibility & Responsive Layout:** Mobile-first Tailwind v4 layout (`320`–`1440 px`), semantic `<main>`/`<section>`/`<h1>`/`<dl>` landmarks, labeled filter inputs, visible focus rings, `role="progressbar"` for check-in status (when `D-04` enabled), and `role="alert"` for recoverable errors.

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                                                                       | Coverage                              |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| AC-001 | Given an authenticated `STAFF` user, when visiting `/staff/workshops`, then assigned workshops load in `startsAt ASC, id ASC` order with cover, title, status, schedule, location, org, and `assignedAt`. | FR-001/002, WSW-01 · Unit/component   |
| AC-002 | Given filter changes (`q`, `status`, `from`, `to`) or **Clear filters**, then URL query params update, pagination resets, and filtered results render (invalid `from > to` shows inline error).           | FR-003, WSW-02 · Unit/component       |
| AC-003 | Given `cursor.hasMore === true`, when clicking **Load more**, then the next page appends without duplicate IDs and disables during loading.                                                               | FR-004, WSW-03 · Unit/component       |
| AC-004 | Given an assigned workshop (including `COMPLETED` or direct URL reload), when opening `/staff/workshops/:id`, then full detail and the **Check-in on Mobile** preparation card render.                    | FR-005/006, WSW-05 · Unit/component   |
| AC-005 | _(If `D-04` confirmed)_ Given attendance summary succeeds or fails independently, then aggregate counts/bar render without student PII, or a subtle retryable note shows without hiding workshop details. | FR-007, WSW-06 · Unit/component       |
| AC-006 | Given empty assignments, `400` bad cursor/params, `401`, `403`, `404`, `429`, `503`, `500`, or offline, then appropriate empty/redirect/fallback/retry states render.                                     | FR-008, WSW-04/07/08 · Unit/component |
| AC-007 | Given EN/VI, Light/Dark, and 320/390/768/1440 px viewports, then labels/dates/numbers localize via `Intl`, contrast holds, and zero horizontal overflow occurs.                                           | FR-009, WSW-08 · Visual/manual        |

## Baseline References and Scoped Design Additions

Applies `WEB-UI-001`–`007`, `010`, `012`–`013` from [Web UI Design](../../../../docs/client/web/ui-design.md) (rev 6 + Web Access React Acceptance Addendum). Reuses shared `useLocale`, `format.ts`, `Avatar`, `WorkshopStatusBadge`, and `src/shared/ui/styles.ts` Tailwind v4 compositions.

## Out of Scope and Dependencies

- **Out of Scope:** Web camera / QR scanner, manual check-in override, offline caching / sync queue editor (`mobile-offline-checkin`), student PII (`recentScans`), live SSE streaming on staff portal, deterministic mock build, and plain HTML prototype.
- **Next Step:** After human confirms `SPEC.md` revision 1 and decisions `D-01`–`D-06`, proceed to `specs/client/web/web-staff-workshops/tasks.md` (plan).
