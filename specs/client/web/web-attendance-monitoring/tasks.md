# Tasks: Organizer Attendance Monitoring (`web-attendance-monitoring`)

> **Capability:** `web-attendance-monitoring`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API + additive backend enrichment per `D-03`)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [live-attendance-monitoring.md](../../../../contracts/http/features/live-attendance-monitoring.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24; ready for implementation (`T1`–`T7`).

## Execution Order & Dependencies

```text
T1 (Backend student enrichment on registrations::api + attendances summary + contract update + unit tests)
  └─> T2 (Shared SSE helper, attendance models, service contract, HTTP adapter & SSE parser + unit tests)
        └─> T3 (Bilingual EN/VI copy for attendance KPIs, live/syncing states, table/cards & errors)
              └─> T4 (AttendanceMonitoringPage, AttendanceSummaryCards & AttendanceRecentScans)
                    └─> T5 (App composition, route wiring & entry/cross-link actions)
                          └─> T6 (Component tests across page, detail & roster entry links)
                                └─> T7 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- All attendance models, contracts, HTTP/SSE adapters, and page components live under `apps/web/src/features/attendances/` (matching `feature-delivery.md` **Source Owner:** `attendance`); reusable SSE streaming lives in `apps/web/src/shared/transport/sse.ts`; cross-feature composition lives in `apps/web/src/app/`.
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.
- Backend changes in `T1` are strictly additive and backward-compatible (`@JsonInclude(NON_NULL)` optional `student` on `recentScans[]`), keeping `attendances` within its declared Spring Modulith dependencies (`shared`, `workshops::api`, `registrations::api`).

---

## Task Breakdown

### T1 — Backend Student Enrichment & Contract Update (`D-03`)

- **Goal:** Enrich `recentScans[]` returned by `GET /api/v1/workshops/{workshopId}/attendances/summary` with optional student identity (`id`, `fullName`, `studentNumber`, `email`) via `registrations::api`:
  - Add `RegistrationStudentSummaryDto(UUID id, String fullName, String studentNumber, String email)` in `registrations/api/dto/`.
  - Add `Map<UUID, RegistrationStudentSummaryDto> getStudentSummariesByRegistrationIds(UUID workshopId, Collection<UUID> registrationIds)` on `RegistrationApi` and implement it in `RegistrationApiImpl` (reusing the existing IAM batch profile lookup pattern from `GetWorkshopAttendeeRosterUseCaseImpl` — returning empty map safely if `registrationIds` is empty or IAM lookup returns no match).
  - Update `AttendanceSummary` (or introduce `RecentScanItem(Attendance attendance, AttendanceStudentSummary student)`) and `GetAttendanceSummaryUseCaseImpl` to batch-resolve student summaries for `recentScans` inside the Replica read phase (no N+1 queries; fail-safe null if a profile is absent).
  - Update `AttendanceSummaryResponse.RecentScan` with `@JsonInclude(JsonInclude.Include.NON_NULL)` optional `StudentSummary student` (`id`, `fullName`, `studentNumber`, `email`), mapped in `AttendancePresentationMapper`.
  - Update `contracts/http/features/live-attendance-monitoring.md` to document optional `recentScans[].student` and backward-compatibility.
  - Add/update targeted unit tests for `GetAttendanceSummaryUseCaseImpl` and `AttendancePresentationMapper` (student present, student missing/null omitted, empty `recentScans`).
- **Depends on:** None
- **File Scope:**
  - `apps/backend/src/main/java/com/unihub/workshop/registrations/api/RegistrationApi.java`
  - `apps/backend/src/main/java/com/unihub/workshop/registrations/api/dto/RegistrationStudentSummaryDto.java`
  - `apps/backend/src/main/java/com/unihub/workshop/registrations/infrastructure/api/RegistrationApiImpl.java` (or actual implementing class)
  - `apps/backend/src/main/java/com/unihub/workshop/attendances/domain/model/AttendanceSummary.java`
  - `apps/backend/src/main/java/com/unihub/workshop/attendances/application/usecases/GetAttendanceSummaryUseCaseImpl.java`
  - `apps/backend/src/main/java/com/unihub/workshop/attendances/presentation/dto/AttendanceSummaryResponse.java`
  - `apps/backend/src/main/java/com/unihub/workshop/attendances/presentation/mapper/AttendancePresentationMapper.java`
  - `apps/backend/src/test/java/com/unihub/workshop/attendances/...` (targeted unit tests)
  - `contracts/http/features/live-attendance-monitoring.md`
- **Acceptance (`SPEC.md`):** `D-03`, `FR-003`, `BR-007`, `AC-003`
- **Verification:** `gradlew.bat :compileJava` and targeted unit tests for `attendances` / `registrations` pass cleanly.

### T2 — Shared SSE Helper, Attendance Models, Service Contract & HTTP/SSE Adapters (`D-05`, `D-07`)

- **Goal:** Create reusable SSE stream transport and the `attendances` client layer:
  - Shared SSE transport (`src/shared/transport/sse.ts`): extract the authenticated `fetch()` streaming core from `rosterSse.ts` (`Authorization: Bearer <JWT>`, 401 refresh retry, chunked frame splitting, `AbortController` cleanup, `connecting`/`live`/`manual` state callbacks) without changing `rosterSse.ts` behavior or breaking its tests.
  - Model (`src/features/attendances/model/attendance.ts`):
    - Types: `AttendanceStudentSummary`, `AttendanceRecentScan`, `AttendanceSummary`, `AttendanceUpdatedEvent`, `AttendanceStreamState`, `LiveAttendanceState`.
    - Pure helpers:
      - `isValidAttendanceUuid(id)`: validates UUID format before issuing requests.
      - `resolveDisplayedCheckedInCount(summary, live)`: returns `live.checkedInCount` when live state exists and is `>= summary.checkedInCount` (or clearly indicates reconciliation lag when they differ), never silently downgrading a fresher live count to a lagging Replica value.
      - `isOverCapacityOrMismatched(summary)`: returns `true` when `summary.checkedInCount > summary.confirmedCount`.
  - Service contract (`src/features/attendances/services/attendanceContract.ts`):
    - `AttendanceMonitoringErrorCode` (`"invalid-id" | "unauthorized" | "forbidden" | "not-found" | "rate-limited" | "offline" | "unavailable"`).
    - `AttendanceMonitoringService`: `getSummary(workshopId, signal?)` (returns `retryAfterSeconds?: number` on `429`/`503`), `subscribeUpdates(workshopId, handlers, signal)`.
  - HTTP & SSE adapters:
    - `src/features/attendances/data/http/attendanceSse.ts`: parses `attendance.updated` frames (`workshopId`, `checkedInCount`, `capacity`, `lastSyncedAt`), filters by `workshopId`, delegates connection lifecycle to `src/shared/transport/sse.ts`.
    - `src/features/attendances/data/http/attendanceService.ts`: calls `GET /api/v1/workshops/{workshopId}/attendances/summary`, parses optional `recentScans[].student` (defaulting to `null` if absent), extracts `Retry-After` header on `429`/`503`, and maps all error codes cleanly.
    - Public exports in `src/features/attendances/data/http/index.ts` and `src/features/attendances/index.ts`.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/shared/transport/sse.ts`
  - `apps/web/src/features/registrations/data/http/rosterSse.ts` (minimal refactor to reuse `shared/transport/sse.ts` if clean; otherwise leave behavior untouched)
  - `apps/web/src/features/attendances/model/attendance.ts` (+ `attendance.test.ts`)
  - `apps/web/src/features/attendances/services/attendanceContract.ts`
  - `apps/web/src/features/attendances/data/http/attendanceSse.ts` (+ `attendanceSse.test.ts`)
  - `apps/web/src/features/attendances/data/http/attendanceService.ts` (+ `attendanceService.test.ts`)
  - `apps/web/src/features/attendances/data/http/index.ts`
  - `apps/web/src/features/attendances/index.ts`
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-008`, `BR-001`–`BR-007`, `D-05`, `D-07`, `AC-003`–`AC-007`
- **Verification:** Unit tests for `attendance.ts` helpers, `attendanceSse.ts` (split chunks, heartbeats, malformed JSON, wrong `workshopId`), `attendanceService.ts` (with & without `student`, `400`/`401`/`403`/`404`/`429`/`503` + `Retry-After`/offline), and existing `rosterSse.test.ts` green.

### T3 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys with exact key parity:
  - Page title, back link, **Registrations** cross-link label, **Attendance** entry label (for `AdminWorkshopDetailPage` and `RegistrationRosterPage`).
  - `DRAFT` read-only notice.
  - KPI strip labels (**Checked in**, **Confirmed**, **Capacity**, **Not set**, **Check-in rate**, **Last live sync**), Replica-lag syncing hint (`"Syncing latest data..."`), and over-confirmed reconciliation warning note.
  - Recent check-ins section title, 10-item caption (`"Showing the 10 most recent valid check-ins"`), table column headers (**Student**, **Checked in at**, **Synced at**), registration ID fallback label.
  - **Refresh** / refreshing state, SSE connection badge (`Live`, `Connecting`, `Manual`).
  - Empty state (no check-ins yet vs `DRAFT`), error states (`not-found`/`forbidden`, `rate-limited`, `unavailable` with `Retry-After` hint, `offline`, generic load error).
- **Depends on:** `T2`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-010`, `WAM-10`, `AC-008`
- **Verification:** Valid JSON and exact key parity between `en.json` and `vi.json`.

### T4 — `AttendanceMonitoringPage` & Subcomponents (`D-02`, `D-04`, `D-05`, `D-06`)

- **Goal:** Build the mobile-first, React + Tailwind CSS v4 organizer attendance monitoring page inside `src/features/attendances/ui/`:
  - `AttendanceSummaryCards.tsx`: 4 KPI cards (**Checked in** with live count & subtle syncing hint when `liveCheckedInCount !== summary.checkedInCount`, **Confirmed**, **Capacity**, **Check-in rate** with accessible `role="progressbar"` clamped `0–100%` and exact un-capped percentage), **Last live sync** timestamp (`formatDateTime`) when received via SSE, and reconciliation warning note when `checkedInCount > confirmedCount`.
  - `AttendanceRecentScans.tsx`: responsive semantic `<table>` on `md:` (`>= 768px`) and stacked cards on narrow mobile viewports (`< 768px`). Displays `student` (`fullName`, `studentNumber`, `email`) with truncated `registrationId` fallback, `checkedInAt`, and `createdAt`. Shows the 10-item caption + link to `/organizer/workshops/:id/registrations` when `checkedInCount > recentScans.length`. Renders tailored empty state when `recentScans.length === 0`.
  - `AttendanceMonitoringPage.tsx`:
    - Header with back link to `/organizer/workshops/:id`, workshop title/schedule/status context, **Registrations** cross-link button, semantic SSE badge (`Live` / `Connecting` / `Manual`), and **Refresh** button.
    - Optional `DRAFT` read-only notice when workshop status is `DRAFT`.
    - Authenticated SSE subscription to `attendance.updated`: updates live state immediately and runs **at most one in-flight coalesced** `/summary` refresh with a trailing rerun flag if another event arrives mid-flight.
    - Error handling: `invalid-id`/`not-found`/`forbidden` safe fallback, `401` redirect via `onSessionExpired`, `429`/`503` (with `Retry-After` hint)/`500`/offline recoverable alert (`role="alert"`) + **Retry** preserving existing metrics on refresh failure.
    - Cleans up all `AbortController`s (HTTP + SSE) on unmount or `workshopId` change.
- **Depends on:** `T2`, `T3`
- **File Scope:**
  - `apps/web/src/features/attendances/ui/AttendanceSummaryCards.tsx`
  - `apps/web/src/features/attendances/ui/AttendanceRecentScans.tsx`
  - `apps/web/src/features/attendances/ui/AttendanceMonitoringPage.tsx`
  - `apps/web/src/features/attendances/index.ts`
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-010`, `BR-001`–`BR-007`, `WAM-01`–`WAM-10`, `AC-001`–`AC-008`
- **Verification:** Covered by `T6` component tests and `T7` verification/responsive checks.

### T5 — App Composition, Route Wiring & Entry/Cross-Link Actions

- **Goal:** Wire `attendanceMonitoringService` into app composition, register `/organizer/workshops/:id/attendance`, and add entry/cross-link buttons:
  - Wire `attendanceMonitoringService` in `src/app/services/runtimeApp.ts` / `composition.ts` / `scenarioWiring.ts` using the existing authenticated `apiClient`, `apiBaseUrl`, `getAccessToken`, and `refreshAccessToken`.
  - Add `/organizer/workshops/:id/attendance` route in `src/app/routes/AppRoutes.tsx` under the existing `ORGANIZER` + `organization` guard, passing optional workshop context.
  - Add an **Attendance** link button on `AdminWorkshopDetailPage.tsx` when `workshop.status !== "DRAFT"` linking to `/organizer/workshops/${workshop.id}/attendance`.
  - Add an **Attendance** cross-link button on `RegistrationRosterPage.tsx` header linking to `/organizer/workshops/${workshopId}/attendance`.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/app/services/runtimeApp.ts` / `composition.ts` / `scenarioWiring.ts`
  - `apps/web/src/app/routes/AppRoutes.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx`
  - `apps/web/src/features/registrations/ui/roster/RegistrationRosterPage.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`, `D-02`, `D-07`, `AC-001`
- **Verification:** Component tests confirm link visibility and route target across detail and roster pages.

### T6 — Component & Integration-Boundary Tests

- **Goal:** Add focused component tests verifying all acceptance criteria and edge cases:
  - `AttendanceMonitoringPage.test.tsx`: initial load (KPIs + recent scans with `student` info and with `registrationId` fallback), empty state (`DRAFT` vs non-`DRAFT`), >10 caption + **Registrations** link, `checkInPercentage > 100%` warning & clamped progressbar, live `attendance.updated` updating KPI + coalesced `/summary` refresh (max 1 in-flight, trailing rerun on burst), Replica lag (higher live count not downgraded), SSE failure degrading to `Manual`, manual **Refresh**, `400`/`403`/`404` fallback, `401` session expiry, `429`/`503` (with `Retry-After`)/offline retry.
  - Update `AdminWorkshopDetailPage.test.tsx` and `RegistrationRosterPage.test.tsx` for the **Attendance** links.
- **Depends on:** `T5`
- **File Scope:**
  - `apps/web/src/features/attendances/ui/AttendanceMonitoringPage.test.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.test.tsx`
  - `apps/web/src/features/registrations/ui/roster/RegistrationRosterPage.test.tsx`
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-008`
- **Verification:** All new and existing Vitest suites pass with zero regressions.

### T7 — Verification, Quality Gates & Delivery Records

- **Goal:** Run full verification checks across backend and web, and record results:
  - Backend: `gradlew.bat :compileJava` and targeted unit tests for modified classes.
  - Web: `npm run format`, `npm run format:check`, and `npm run verify` (`lint`, `typecheck`, `test`, `build`).
  - Document EN/VI localization, Light/Dark contrast, keyboard/focus, ARIA progressbar, responsive `320`/`390`/`768`/`1440` px status, live integration checks, and any pending manual checks in `specs/client/web/web-attendance-monitoring/verification.md`.
  - Update `docs/client/web/feature-delivery.md` upon human acceptance.
- **Depends on:** `T6`
- **File Scope:**
  - `specs/client/web/web-attendance-monitoring/verification.md`
  - `docs/client/web/feature-delivery.md`
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-008`
- **Verification:** Record exact commands, test counts, build output, live checks, and any pending manual checks.
