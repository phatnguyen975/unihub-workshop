# Tasks: Staff Assigned Workshop Portal (`web-staff-workshops`)

> **Capability:** `web-staff-workshops`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API + additive backend detail/metadata per `D-02`, `D-03`)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [mobile-offline-checkin.md](../../../../contracts/http/features/mobile-offline-checkin.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24; ready for implementation (`T1`–`T7`).

## Execution Order & Dependencies

```text
T1 (Backend timezone on assigned list + GET /api/v1/workshops/assigned/{workshopId} + contract update + unit/controller tests)
  └─> T2 (Staff workshop models, service contract & HTTP adapter + unit tests)
        └─> T3 (Bilingual EN/VI copy for list, filters, detail, mobile hand-off, check-in status & errors)
              └─> T4 (StaffWorkshopListPage, StaffWorkshopDetailPage & subcomponents)
                    └─> T5 (Identity route guards, Shell nav link, app composition & route wiring)
                          └─> T6 (Component & route-guard tests)
                                └─> T7 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- All staff assigned workshop models, contracts, HTTP adapters, and page components live under `apps/web/src/features/workshops/` (matching `feature-delivery.md` **Source Owner:** `workshops`); route guard updates live in `apps/web/src/features/identity/model/access.ts`; shell navigation and composition live in `apps/web/src/app/`.
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.
- Backend changes in `T1` are strictly additive and backward-compatible (`timezone` added to list item, new `GET /api/v1/workshops/assigned/{workshopId}` endpoint returning `PUBLISHED` or `COMPLETED` assigned workshops only).

---

## Task Breakdown

### T1 — Backend Assigned Workshop Detail Endpoint, `timezone` & Contract Update (`D-02`, `D-03`)

- **Goal:** Enable reliable deep-linking/reloading for assigned workshops (including `COMPLETED`) and accurate timezone display:
  - Add `timezone` (nullable) to `StaffAssignedWorkshop` domain record, `WorkshopAssignmentRepositoryAdapter.findAssignedWorkshopsByStaffUserId` SQL projection, and `StaffAssignedWorkshopResponse` (backward-compatible `@JsonInclude(NON_NULL)`).
  - Add `GetStaffAssignedWorkshopDetailQuery` / `GetStaffAssignedWorkshopDetailUseCase` / `GetStaffAssignedWorkshopDetailUseCaseImpl` and `StaffAssignedWorkshopDetail` domain model returning: `id`, `title`, `slug`, `description`, `coverImageUrl`, `location`, `startsAt`, `endsAt`, `timezone`, `status`, `capacity`, `organizationName`, `assignedAt`, `speakers` (`id`, `name`, `title`, `avatarUrl`). Enforce: caller must be assigned to the workshop and status must not be `CANCELED` (or `DRAFT`); otherwise throw `NotFoundException` (`404`) to prevent enumeration.
  - Add `GET /api/v1/workshops/assigned/{workshopId}` endpoint to `StaffWorkshopController` (`@PreAuthorize("hasRole('STAFF')")`), returning `ApiResponse<StaffAssignedWorkshopDetailResponse>`.
  - Update `contracts/http/features/mobile-offline-checkin.md` with the additive `timezone` field on list items and the new detail endpoint specification.
  - Add targeted backend unit/controller tests covering `PUBLISHED` & `COMPLETED` happy paths, unassigned `404`, `CANCELED` `404`, non-`STAFF` `403`, and invalid UUID `400`.
- **Depends on:** None
- **File Scope:**
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/domain/model/StaffAssignedWorkshop.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/domain/model/StaffAssignedWorkshopDetail.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/ports/in/GetStaffAssignedWorkshopDetailQuery.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/ports/in/GetStaffAssignedWorkshopDetailUseCase.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/usecases/GetStaffAssignedWorkshopDetailUseCaseImpl.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/ports/out/WorkshopAssignmentRepository.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/infrastructure/persistence/WorkshopAssignmentRepositoryAdapter.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/controllers/StaffWorkshopController.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/dto/StaffAssignedWorkshopResponse.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/dto/StaffAssignedWorkshopDetailResponse.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/mapper/StaffWorkshopPresentationMapper.java`
  - `apps/backend/src/test/java/com/unihub/workshop/workshops/...` (targeted unit/controller tests)
  - `contracts/http/features/mobile-offline-checkin.md`
- **Acceptance (`SPEC.md`):** `D-02`, `D-03`, `FR-002`, `FR-005`, `BR-001`, `BR-002`, `AC-004`
- **Verification:** `gradlew.bat :compileJava` and targeted `workshops` tests pass cleanly.

### T2 — Staff Workshop Client Models, Service Contract & HTTP Adapter (`D-04`, `D-06`)

- **Goal:** Add the client data layer under `src/features/workshops/`:
  - Model (`src/features/workshops/model/staff.ts`):
    - Types: `StaffAssignedWorkshopStatus` (`"PUBLISHED" | "COMPLETED"`), `StaffAssignedWorkshopItem`, `StaffAssignedWorkshopSpeaker`, `StaffAssignedWorkshopDetail`, `StaffAttendanceSnapshot`, `StaffWorkshopListQuery`.
    - Pure helpers: `isValidStaffWorkshopUuid(id)`, `buildStaffWorkshopDateBounds(fromDate, toDate)` (validates `from <= to`, converts `YYYY-MM-DD` to ISO-8601 UTC start/end of day), `appendUniqueWorkshops(existing, incoming)` (deduplicates by `id`).
  - Service contract (`src/features/workshops/services/staffContract.ts`):
    - `StaffWorkshopErrorCode` (`"bad-request" | "invalid-id" | "unauthorized" | "forbidden" | "not-found" | "rate-limited" | "offline" | "unavailable"`).
    - `StaffWorkshopService`: `listAssigned(query, signal?)`, `getAssignedDetail(workshopId, signal?)`, `getAttendanceSnapshot(workshopId, signal?)`.
  - HTTP adapter (`src/features/workshops/data/http/staffWorkshopService.ts`):
    - Calls `GET /api/v1/workshops/assigned` with `q`, `status`, `from`, `to`, `cursor`, `size`.
    - Calls `GET /api/v1/workshops/assigned/{workshopId}`.
    - Calls `GET /api/v1/workshops/{workshopId}/attendances/summary` and maps only aggregate fields (`workshopId`, `capacity`, `confirmedCount`, `checkedInCount`, `checkInPercentage`), explicitly discarding `recentScans` PII (`BR-006`).
    - Extracts `Retry-After` on `429`/`503` and maps all error codes cleanly.
  - Export public types, components (later), and adapter factory from `src/features/workshops/data/http/index.ts` and `src/features/workshops/index.ts`.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/features/workshops/model/staff.ts` (+ `staff.test.ts`)
  - `apps/web/src/features/workshops/services/staffContract.ts`
  - `apps/web/src/features/workshops/data/http/staffWorkshopService.ts` (+ `staffWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/data/http/index.ts`
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-008`, `BR-001`–`BR-006`, `D-04`, `D-06`, `AC-001`–`AC-006`
- **Verification:** Unit tests for `staff.ts` helpers and `staffWorkshopService.ts` (list query serialization, detail parsing, `recentScans` stripping, `400`/`401`/`403`/`404`/`429`/`503` + `Retry-After`/offline).

### T3 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys with exact key parity:
  - Top nav & page headers (**Assigned Workshops** / **Workshop được phân công**, subtitle, back link).
  - Filter controls (search placeholder, status `All` / `Published` / `Completed`, `From` / `To` date inputs, inline `from > to` validation, **Clear filters**).
  - Card & detail labels (organization, assigned date, schedule/timezone, venue/location, description, speakers, capacity, **Load more**).
  - **Check-in on Mobile** preparation card heading, body, and practical checklist bullets.
  - **Check-in status** read-only KPI labels (`Checked in`, `Confirmed`, `Capacity`, `Check-in rate`) and independent error/retry note.
  - Empty states (no assigned workshops vs no matching filters), `400` cursor mismatch reset prompt, `403`/`404` fallback, `429`/`503`/`500`/offline errors.
- **Depends on:** `T2`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-009`, `WSW-08`, `AC-007`
- **Verification:** Valid JSON and exact key parity between `en.json` and `vi.json`.

### T4 — `StaffWorkshopListPage`, `StaffWorkshopDetailPage` & Subcomponents (`D-04`, `D-06`)

- **Goal:** Build mobile-first React + Tailwind CSS v4 pages inside `apps/web/src/features/workshops/ui/staff/`:
  - `StaffWorkshopListPage.tsx`:
    - Header + URL-synchronized filter bar (debounced search `q`, status selector `All` / `PUBLISHED` / `COMPLETED`, `from`/`to` date inputs with inline validation, **Clear filters**).
    - Assigned workshop cards reusing `walletCard`, `WorkshopStatusBadge`, cover thumbnail (with graceful fallback), title, schedule (using workshop timezone when present), location, organization name, and `assignedAt`.
    - Keyset **Load more** button appending unique items and disabling while fetching.
    - Loading, empty (unfiltered vs filtered), `400` cursor mismatch (reset filters & reload), `401` session-expiry redirect, `403`/`429`/`503`/`500`/offline error banner (`role="alert"`) with **Retry**.
  - `StaffWorkshopDetailPage.tsx`:
    - Back link to `/staff/workshops`.
    - Hero/header card with cover image (if present), status badge, title, organization name, and `assignedAt`.
    - Schedule (start/end + timezone), location, capacity (when provided), description, and speakers list (with `Avatar` fallback, when provided).
    - Compact read-only **Check-in status** card (`checkedInCount`, `confirmedCount`, `capacity`, clamped `role="progressbar"`) fetched independently from `getAttendanceSnapshot`, displaying **no** student PII and degrading gracefully with inline retry on failure.
    - **Check-in on Mobile** preparation card explaining that QR scanning and offline check-in happen only in UniHub Mobile.
    - Safe `400`/`403`/`404` fallback with back link, `401` redirect, and transient error retry.
- **Depends on:** `T2`, `T3`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/staff/StaffWorkshopListPage.tsx`
  - `apps/web/src/features/workshops/ui/staff/StaffWorkshopDetailPage.tsx`
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-009`, `BR-001`–`BR-006`, `WSW-01`–`WSW-08`, `AC-001`–`AC-007`
- **Verification:** Covered by `T6` component tests and `T7` verification/responsive checks.

### T5 — Identity Route Guards, Shell Nav Link, App Composition & Route Wiring (`D-05`)

- **Goal:** Wire routes, role guards, navigation, and runtime composition:
  - Extend `requiredRole()` and `safeDestination()` in `src/features/identity/model/access.ts` to allow `/staff/workshops/<uuid>` (and confirm `q`, `status`, `from`, `to` are allowed query params).
  - Add **Assigned Workshops** (`staffWorkshops`) link to the top navigation bar in `src/app/layouts/Shell.tsx` for `STAFF` role (keeping full-width layout without organizer sidebar).
  - Wire `staffWorkshopService` in `src/app/services/composition.ts` and `src/app/review/scenarioWiring.ts` using the shared authenticated `http.api`.
  - Replace the placeholder `/staff/workshops` block in `src/app/routes/AppRoutes.tsx` with `StaffWorkshopListPage` and add `/staff/workshops/:id` rendering `StaffWorkshopDetailPage` under the existing `STAFF` + `organization` guard.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/identity/model/access.ts`
  - `apps/web/src/app/layouts/Shell.tsx`
  - `apps/web/src/app/services/composition.ts`
  - `apps/web/src/app/review/scenarioWiring.ts`
  - `apps/web/src/app/routes/AppRoutes.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`, `D-05`, `AC-001`, `AC-004`
- **Verification:** Route guard tests (`access.test.ts`) and route rendering verified cleanly.

### T6 — Component & Route-Guard Tests

- **Goal:** Add focused tests verifying acceptance criteria and edge states:
  - Update `src/features/identity/model/access.test.ts` for `/staff/workshops/<uuid>` in `requiredRole()` and `safeDestination()`.
  - `StaffWorkshopListPage.test.tsx`: initial list load, search/status/date filters updating URL & resetting cursor, `from > to` validation, **Load more** deduplication, empty states (unfiltered vs filtered + **Clear filters**), `400` cursor mismatch reset, `401` session expiry, `429`/`503` (with `Retry-After`)/offline retry.
  - `StaffWorkshopDetailPage.test.tsx`: detail load (`PUBLISHED` & `COMPLETED`), speakers & timezone display, **Check-in on Mobile** card, independent Check-in status card success & degraded failure without hiding detail, zero student PII rendered, `400`/`403`/`404` fallback, `401` redirect.
- **Depends on:** `T5`
- **File Scope:**
  - `apps/web/src/features/identity/model/access.test.ts`
  - `apps/web/src/features/workshops/ui/staff/StaffWorkshopListPage.test.tsx`
  - `apps/web/src/features/workshops/ui/staff/StaffWorkshopDetailPage.test.tsx`
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-007`
- **Verification:** All new and existing Vitest suites pass with zero regressions.

### T7 — Verification, Quality Gates & Delivery Records

- **Goal:** Execute full verification across backend and web and record evidence:
  - Backend: `gradlew.bat :compileJava` and targeted unit/controller tests for `workshops`.
  - Web: `npm run format`, `npm run format:check`, and `npm run verify` (`lint`, `typecheck`, `test`, `build`).
  - Document EN/VI localization, Light/Dark contrast, keyboard/focus, responsive `320`/`390`/`768`/`1440` px checks, live API verification, and any pending manual checks in `specs/client/web/web-staff-workshops/verification.md`.
  - Update `docs/client/web/feature-delivery.md` upon human acceptance.
- **Depends on:** `T6`
- **File Scope:**
  - `specs/client/web/web-staff-workshops/verification.md`
  - `docs/client/web/feature-delivery.md`
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-007`
- **Verification:** Record exact commands, test counts, build output, live checks, and pending manual checks.
