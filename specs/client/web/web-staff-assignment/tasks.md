# Tasks: Workshop Staff Assignment (`web-staff-assignment`)

> **Capability:** `web-staff-assignment`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [workshop-staff-assignment.md](../../../../contracts/http/features/workshop-staff-assignment.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24; ready for implementation (`T1`–`T6`).

## Execution Order & Dependencies

```text
T1 (Client models, eligibility/search helpers, service contract & HTTP adapter)
  └─> T2 (Bilingual EN/VI copy for staff section, assign dialog, revoke dialog & errors)
        └─> T3 (AssignStaffDialog & RevokeStaffDialog native <dialog> components + tests)
              └─> T4 (AssignedStaffSection component + tests)
                    └─> T5 (Wire into AdminWorkshopDetailPage & AdminWorkshopListPage)
                          └─> T6 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- All 4 backend endpoints (`GET/POST /api/v1/admin/workshops/{id}/staff`, `GET .../staff/available`, `DELETE .../staff/{userId}`) are already implemented in `AdminWorkshopController.java` and match the approved contract; no blocking backend code changes are required per `SPEC.md` `D-07`.
- `T3`–`T5` build directly in React + Tailwind CSS v4 under `apps/web/src/features/workshops/ui/admin/`, reusing existing shared primitives (`Avatar`, `CloseButton`, `styles.ts`, `format.ts`).
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Client Models, Eligibility/Search Helpers, Service Contract & HTTP Adapter

- **Goal:** Extend `admin.ts`, `adminContract.ts`, and `adminWorkshopService.ts` with staff assignment types, pure eligibility/search helpers, and the 4 HTTP adapter methods:
  - Constants: `MAX_STAFF_BATCH_SIZE = 50`, `MAX_STAFF_SEARCH_LENGTH = 100`.
  - Types: `AssignedStaffItem`, `AvailableStaffItem`, `ListAssignedStaffQuery`, `ListAvailableStaffQuery`, `ListAssignedStaffResult`, `ListAvailableStaffResult`, `AssignStaffResult`, `RevokeStaffResult`.
  - Pure helpers:
    - `canManageWorkshopStaff(workshop, now?)`: returns `true` iff `status === "PUBLISHED"`, `startsAt !== null`, and `Date.parse(startsAt) > now.getTime()`.
    - `isWorkshopStarted(workshop, now?)`: returns `true` iff `status === "PUBLISHED"`, `startsAt !== null`, and `Date.parse(startsAt) <= now.getTime()`.
    - `normalizeStaffSearchQuery(raw)`: trims `raw`, converts blank to `undefined`, returns validation error when trimmed length `> 100`.
    - `mergeStaffById<T extends { userId: string }>(existing, incoming)`: deduplicates cursor-paged items preserving order.
  - HTTP adapter methods on `AdminWorkshopService`:
    - `listAssignedStaff(workshopId, query?, signal?)` → `GET /api/v1/admin/workshops/{id}/staff`.
    - `listAvailableStaff(workshopId, query?, signal?)` → `GET /api/v1/admin/workshops/{id}/staff/available`.
    - `assignStaff(workshopId, staffUserIds)` → `POST /api/v1/admin/workshops/{id}/staff` (deduplicated UUID array, strictly `{ staffUserIds }`).
    - `revokeStaff(workshopId, userId)` → `DELETE /api/v1/admin/workshops/{id}/staff/{userId}`.
  - Safely map omitted `avatarUrl` / `phoneNumber` (dropped via `@JsonInclude(NON_NULL)`) to `null`, validate UUIDs via `isValidUuid`, and map `400`/`401`/`403`/`404`/`409`/`422` (preserving `detail` and `validationErrors`)/`429`/network errors.
- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/workshops/model/admin.ts` (+ `admin.test.ts`)
  - `apps/web/src/features/workshops/services/adminContract.ts`
  - `apps/web/src/features/workshops/data/http/adminWorkshopService.ts` (+ `adminWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/index.ts` (export new types/components as needed)
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-009`, `BR-001`–`BR-007`, `AC-001`–`AC-007`
- **Verification:** Unit tests for `canManageWorkshopStaff` (all statuses + future/started/null `startsAt`), `isWorkshopStarted`, `normalizeStaffSearchQuery`, `mergeStaffById`, and all 4 HTTP adapter methods (including omitted nullable fields, deduplication, `invalid-id`, `200`/`201`/`204`, `400`/`401`/`404`/`409`/`422` with `validationErrors`, `429`, offline).

### T2 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys for:
  - **Check-in Staff** section heading, count label (`n` / `n+`), **Load more**, empty states (`DRAFT`, `PUBLISHED`, terminal), read-only audit notes, and "Roster locked — workshop has started" notice.
  - **Assign staff** button, dialog title/subtitle, search placeholder/clear/`max-length` error, `activeAssignmentsCount` badge, selected counter (`selected / 50`), cap reached note, empty states (no match vs no eligible), **Refresh list**, submit/pending labels, and `409`/`422`/`429`/offline errors.
  - **Revoke** action, `RevokeStaffDialog` title, warning copy (loses check-in access, asynchronous notification), confirm/pending labels, error states, and success toasts.
  - **Manage staff** row action tooltip/aria label on `AdminWorkshopListPage`.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-010`, `WSA-10`, `AC-008`
- **Verification:** JSON validity and key parity between `en.json` and `vi.json`; exercised in component tests and `npm run verify`.

### T3 — `AssignStaffDialog` & `RevokeStaffDialog` Components

- **Goal:** Build both native `<dialog>` components using `CloseButton` and existing Tailwind v4 utilities (`styles.ts`, `Avatar`):
  1. `AssignStaffDialog.tsx`:
     - Loads `service.listAvailableStaff(workshop.id, { q, cursor, size: 20 }, signal)` with `300 ms` debounced search and inline validation when `q.trim().length > 100`.
     - Maintains a persistent `Map<string, AvailableStaffItem>` for selections across search changes and **Load more** pages; shows selected chips with remove button and `selected / 50` counter; disables selecting beyond `50`.
     - Distinguishes empty states ("No matching staff" with **Clear search** vs "No eligible staff available").
     - Submits `service.assignStaff(workshop.id, Array.from(selected.keys()))`; disables controls while pending; on `201`, closes and calls `onAssigned(assignedStaffs)`.
     - On `409`: keeps dialog open preserving selection, shows `detail`, and offers **Refresh list**.
     - On `422`: keeps dialog open preserving selection, shows `detail` and `validationErrors` (`role="alert"`).
     - On `400` (cursor mismatch): resets cursor and re-queries cleanly.
     - On `401`: closes dialog and invokes `onSessionExpired`.
     - On `429`/offline/unavailable: keeps selection intact and allows safe retry.
  2. `RevokeStaffDialog.tsx`:
     - Shows staff `fullName`, `email`, and workshop `title`, with warning copy stating access removal and asynchronous notification (`D-06`).
     - Confirms via `service.revokeStaff(workshop.id, staff.userId)` (disabled while pending).
     - On `204`, closes and calls `onRevoked(staff)`.
     - On `404`: informs organizer and triggers `onRevoked(staff)` / list refresh so stale rows disappear.
     - On `409`/`422`: keeps dialog open showing server `detail` and invokes `onEligibilityChanged?.()`.
     - On `401`: closes and invokes `onSessionExpired`; on `429`/offline: allows retry.
- **Depends on:** `T1`, `T2`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AssignStaffDialog.tsx` (+ `AssignStaffDialog.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/RevokeStaffDialog.tsx` (+ `RevokeStaffDialog.test.tsx`)
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-004`–`FR-010`, `BR-003`–`BR-008`, `WSA-04`–`WSA-10`, `AC-003`–`AC-008`
- **Verification:** Component tests covering debounced search & cursor pagination, persistent selection across search/pages, `50`-item cap, `q > 100` validation, `201` assign, `409` with **Refresh list**, `422` `validationErrors`, `RevokeStaffDialog` `204` / `404` / `409` / `422`, `401` expiry, and `429`/offline retry.

### T4 — `AssignedStaffSection` Component

- **Goal:** Build `AssignedStaffSection.tsx` rendered inside `AdminWorkshopDetailPage` (`id="staff"`):
  - Fetches `service.listAssignedStaff(workshop.id, { size: 20 }, signal)` across **all** workshop statuses (`DRAFT`, `PUBLISHED`, `COMPLETED`, `CANCELED`) and supports **Load more** cursor pagination.
  - Displays count badge (`n` or `n+` when `hasMore` is `true`), `Avatar` (with `isSafeHttpUrl` check), `fullName`, `email`, optional `phoneNumber`, and localized `assignedAt` (`formatDateTime`).
  - Uses `canManageWorkshopStaff(workshop)` / `isWorkshopStarted(workshop)` to control visibility/state:
    - Upcoming `PUBLISHED`: shows **Assign staff** button and per-row **Revoke** button.
    - Started `PUBLISHED` (`startsAt <= now()`): hides/disables mutations and displays "Roster locked — workshop has started" notice.
    - `DRAFT` / `COMPLETED` / `CANCELED`: hides mutations and displays tailored read-only audit note.
  - Handles empty, loading, error + retry, `429`, offline, and `401` (`onSessionExpired`) states cleanly.
  - Owns open/close state for `AssignStaffDialog` and `RevokeStaffDialog` and triggers success toasts via `react-hot-toast`.
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AssignedStaffSection.tsx` (+ `AssignedStaffSection.test.tsx`)
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-003`, `FR-006`, `FR-008`, `FR-010`, `WSA-01`–`WSA-03`, `WSA-06`, `WSA-08`, `AC-001`, `AC-002`, `AC-004`, `AC-006`
- **Verification:** Component tests for all workshop statuses (`DRAFT`, upcoming `PUBLISHED`, started `PUBLISHED`, `COMPLETED`, `CANCELED`), empty states, **Load more** pagination, assign/revoke refresh behavior, and error/retry states.

### T5 — Wire into `AdminWorkshopDetailPage` & `AdminWorkshopListPage`

- **Goal:** Integrate the staff section and shortcut links with minimal edits to existing pages:
  1. `AdminWorkshopDetailPage.tsx`: render `<AssignedStaffSection />` below the workshop detail card (inside the same page layout), passing `service`, `workshop`, `onSessionExpired`, and `onWorkshopChanged={() => void load()}` (so `409`/`422` status changes can refresh workshop eligibility). Scroll smoothly to `#staff` when the URL hash is `#staff` after loading completes.
  2. `AdminWorkshopListPage.tsx`: add a **Manage staff** row action icon (`Users` from `lucide-react`) linking to `/organizer/workshops/${workshop.id}#staff`.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx` (+ `AdminWorkshopListPage.test.tsx`)
- **Acceptance (`SPEC.md`):** `FR-001`, `WSA-01`–`WSA-03`, `AC-001`, `AC-002`
- **Verification:** Component tests confirming `AdminWorkshopDetailPage` renders `AssignedStaffSection` and `AdminWorkshopListPage` renders **Manage staff** links pointing to `/organizer/workshops/:id#staff`.

### T6 — Verification, Quality Gates & Delivery Records

- **Goal:** Run full web verification, inspect responsive/theme/a11y behavior, and record results:
  - Run `npm run format`, `npm run format:check`, and `npm run verify` in `apps/web/`.
  - Verify live backend integration (list assigned across statuses, search + paginate available staff, batch assign, revoke, started/draft read-only states).
  - Verify EN/VI localization, Light/Dark contrast, dialog focus trapping/Escape dismiss, and zero horizontal overflow at `320`/`390`/`768`/`1440` px.
  - Create `specs/client/web/web-staff-assignment/verification.md` and update `docs/client/web/feature-delivery.md` once human accepts.
- **Depends on:** `T5`
- **File Scope:**
  - `specs/client/web/web-staff-assignment/verification.md`
  - `docs/client/web/feature-delivery.md` (status updated upon verification/acceptance)
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-008`
- **Verification:** Record exact commands, test counts, build output, live checks, and any remaining pending human checks.
