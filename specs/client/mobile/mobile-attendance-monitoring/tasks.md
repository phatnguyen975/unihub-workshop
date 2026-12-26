# Task Plan: Assigned Workshop Attendance Status (`mobile-attendance-monitoring`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `COMPLETED` (2026-12-26 — `T-01`–`T-06` implemented and automated checks PASS; pending Expo Go live device acceptance)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [live-attendance-monitoring.md](../../../../contracts/http/features/live-attendance-monitoring.md) (`APPROVED`), [real-time-event-streaming-hub.md](../../../../contracts/http/features/real-time-event-streaming-hub.md) (`APPROVED`)<br>
> **Hard Prerequisite:** `mobile-attendance-sync` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #80)

## Dependency Order

- **Phase A — Monitoring Models, Error Mapper, HTTP Adapter & SSE Client (TDD):** `T-01` → `T-02`.
- **Phase B — SQLite Summary Cache (Migration v4) & Bootstrap Wiring:** `T-03`.
- **Phase C — Monitoring Orchestration Hook & Status UI (`MS-07`):** `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run verify` (`lint` + `typecheck` + `test`) and `npm run format:check`.

## Phase A — Monitoring Models, Error Mapper, HTTP Adapter & SSE Client (TDD)

- [x] **T-01: Monitoring types, RFC 7807 error mapper, display reconciliation helper & EN/VI copy**
  - **Depends on:** None
  - **Goal:** Define pure monitoring models (`AttendanceSummary`, `RecentScan`, `AttendanceUpdatedEvent`, `MonitoringConnectionState`), pure helper that merges live SSE counter with lagging replica baseline (`OQ-04`), RFC 7807 error mapper (`0`, `400`, `401`, `403`, `404`, `429`, `500`, `503`), and full EN/VI translation keys.
  - **File scope:**
    - `apps/mobile/src/features/attendance/model/attendanceMonitoringTypes.ts`
    - `apps/mobile/src/features/attendance/model/attendanceMonitoringErrorMapper.ts`
    - `apps/mobile/src/features/attendance/model/attendanceMonitoringErrorMapper.test.ts`
    - `apps/mobile/src/features/attendance/model/attendanceDisplayState.ts`
    - `apps/mobile/src/features/attendance/model/attendanceDisplayState.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - Display helper keeps `liveCheckedInCount` when `live > summary.checkedInCount` (`isLiveOverride: true`), preserves `confirmedCount`/`checkInPercentage` from the replica baseline, preserves `0%` when `confirmedCount = 0`, and never clamps `> 100%` (`BR-003`, `OQ-04`).
    - Error mapper classifies `0` (network), `400`, `401`, `403`, `404`, `429` (with `retryAfterSeconds`), `500`, and `503` (with `retryAfterSeconds`), mapping to recovery actions without returning fake zero counts (`BR-006`).
    - EN/VI translation key parity covers KPI titles/disclaimers, connection badges (`Live`, `Reconnecting`, `Offline`), `Refresh`, `Recent Check-ins`, empty/offline states, and all error messages.
  - **AC covered:** `AC-002`, `AC-004`, `AC-005`.
  - **Device check:** `DEV-003`, `DEV-004`, `DEV-005`.

- [x] **T-02: Install `react-native-sse` & implement summary HTTP adapter + SSE stream client**
  - **Depends on:** `T-01`
  - **Goal:** Add `react-native-sse` (`OQ-01`), implement `attendanceSummaryHttpAdapter` (`GET /api/v1/workshops/{workshopId}/attendances/summary` validated with `zod`), and implement the authenticated SSE client (`GET /api/v1/stream/events` using `Authorization: Bearer <jwt>`, never query param) that emits validated `attendance.updated` events and reconnect callbacks.
  - **File scope:**
    - `apps/mobile/package.json` / `apps/mobile/package-lock.json`
    - `apps/mobile/src/features/attendance/services/attendanceSummaryService.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceSummaryHttpAdapter.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceSummaryHttpAdapter.test.ts`
    - `apps/mobile/src/features/attendance/services/attendanceStreamService.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceStreamClient.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceStreamClient.test.ts`
    - `apps/mobile/src/features/attendance/data/http/index.ts`
  - **Test-first:**
    - `attendanceSummaryHttpAdapter` calls `GET /api/v1/workshops/{workshopId}/attendances/summary`, parses valid `200` payloads (with/without optional `recentScans[].student`, `checkInPercentage: 0` and `150.00`), rejects malformed payloads, and propagates `ApiError` unchanged.
    - `attendanceStreamClient` attaches `Authorization: Bearer <jwt>` and `Accept: text/event-stream` headers (never puts token in URL), filters for `attendance.updated`, validates payload with `zod`, ignores unrelated/malformed events, tracks `connected`/`reconnecting`/`error` states, and cleans up cleanly on unsubscribe.
  - **AC covered:** `AC-001`, `AC-002`.
  - **Device check:** `DEV-003` (verify `react-native-sse` runtime compatibility on Expo Go SDK 58).

## Phase B — SQLite Summary Cache (Migration v4) & Bootstrap Wiring

- [x] **T-03: Add `mobile_attendance_summaries` (Migration v4) & wire services in bootstrap**
  - **Depends on:** `T-01`, `T-02`
  - **Goal:** Persist last-synced REST summary snapshots in SQLite per `(owner_user_id, workshop_id)` (`OQ-02`), update `database-schema.md` + `databaseMigrations.ts`, and inject `attendanceSummaryService`, `attendanceSummaryLocalStore`, and `attendanceStreamService` via `createAppServices` / `AttendanceProvider`.
  - **File scope:**
    - `docs/client/mobile/database-schema.md` (document Migration v4 `mobile_attendance_summaries`)
    - `apps/mobile/src/features/attendance/data/local/attendanceSchema.ts`
    - `apps/mobile/src/features/attendance/data/local/attendanceSummaryLocalStore.ts`
    - `apps/mobile/src/features/attendance/data/local/attendanceSummaryLocalStore.test.ts`
    - `apps/mobile/src/features/attendance/data/local/index.ts`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.ts`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.test.ts`
    - `apps/mobile/src/features/attendance/services/AttendanceProvider.tsx`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
  - **Test-first:**
    - Migration v4 creates `mobile_attendance_summaries` with PK `(owner_user_id, workshop_id)` without altering `mobile_public_keys` or `mobile_sync_queue`.
    - `saveSummary` and `getSummary` round-trip all summary fields + `recentScans` JSON + `fetchedAt`, overwrite on refresh, isolate strictly by `owner_user_id`, and return `null` when absent.
  - **AC covered:** `AC-003`, `AC-006`.
  - **Device check:** `DEV-003` (offline cold-start displays last cached baseline + timestamp).

## Phase C — Monitoring Orchestration Hook & Status UI (`MS-07`)

- [x] **T-04: `useAttendanceMonitoring` hook (coalescing, SSE lifecycle & 30s polling fallback)**
  - **Depends on:** `T-02`, `T-03`
  - **Goal:** Hydrate cached summary from SQLite immediately, fetch REST summary with single in-flight + coalesced follow-up refresh on `attendance.updated`, keep live event count separate from replica baseline (`OQ-04`), reload baseline on SSE reconnect, run 30s polling fallback when online and SSE is unavailable (`OQ-05`), and pause auto-refresh on `429`/`503` (`Retry-After`) or `401`/`403`/`404`.
  - **File scope:**
    - `apps/mobile/src/features/attendance/services/useAttendanceMonitoring.ts`
    - `apps/mobile/src/features/attendance/services/useAttendanceMonitoring.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14):**
    - Loads cached summary from SQLite on mount before REST returns.
    - Enforces at most one in-flight summary request; coalesces burst `attendance.updated` events into a single follow-up fetch.
    - Ignores `attendance.updated` events for other `workshopId` values.
    - Preserves higher live `checkedInCount` against a lagging replica summary (`OQ-04`).
    - Triggers REST reload on SSE reconnect; disconnects SSE and stops polling when offline or unmounted.
    - Enables 30s fallback polling only when `isOnline && active && sseState !== "connected"`; stops on `401`/`403`/`404` and respects `Retry-After` on `429`/`503`.
  - **AC covered:** `AC-002`, `AC-003`, `AC-004`.
  - **Device check:** `DEV-002`, `DEV-003`, `DEV-004`.

- [x] **T-05: `AttendanceStatusPanel` UI (`MS-07` dual KPIs & `recentScans`)**
  - **Depends on:** `T-04`
  - **Goal:** Build the `Status` tab panel per `ui-design.md` (`MS-07`, `MOB-UI-001`, `MOB-UI-005`, `MOB-UI-006`, `MOB-UI-008`, `MOB-UI-009`, `MOB-UI-010`, `MOB-UI-012`) with connection/freshness strip + `Refresh` CTA, side-by-side KPI cards (`Server Confirmed` vs `Local Pending` with explicit disclaimer + tap-to-queue), and `Recent Check-ins` list (0–10 rows, `OQ-03`).
  - **File scope:**
    - `apps/mobile/src/features/attendance/ui/AttendanceStatusPanel.tsx`
    - `apps/mobile/src/features/attendance/ui/AttendanceStatusPanel.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14):**
    - Renders dual KPI cards with `tabular-nums`: `Server Confirmed` (`checkedInCount`, `confirmedCount`/`capacity`, `checkInPercentage`, optional `Live` chip) and `Local Pending` (explicitly marked _not included in server total_; tappable to jump to `Queue`).
    - Renders `initial`/`loading`, `empty` (`0` / `0%` + empty `recentScans`), `offline` (`Offline — Showing last synced data` or no-cache notice), `error` (`Retry-After` + `Retry`), `permission` (`403` + `Back to Workshops`), and `session-expiry` (`401`) states.
    - Renders `recentScans` preferring `student.fullName` / `studentNumber` with fallback to short `registrationId` (`OQ-03`).
    - Verifies EN/VI copy, accessible labels/roles, and ≥ 44dp touch targets.
  - **AC covered:** `AC-003`, `AC-005`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-005`.

- [x] **T-06: Compose `statusSlot` in `WorkshopWorkspaceScreen` & full verification**
  - **Depends on:** `T-04`, `T-05`
  - **Goal:** Add optional `statusSlot?: ReactNode` to `WorkshopWorkspaceScreen`, wire `useAttendanceMonitoring` + `AttendanceStatusPanel` inside `src/app/workshops/[id].tsx` (activating SSE/polling only while `activeTab === "status"` and triggering a summary refresh after sync succeeds in `Queue`), preserve ESLint import boundaries, and run full verification.
  - **File scope:**
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.tsx`
    - `apps/mobile/src/app/workshops/[id].tsx`
  - **Test-first / Verification:**
    - Verify `WorkshopWorkspaceScreen` renders `statusSlot` when `Status` tab is selected.
    - Run from `apps/mobile/`: `npm run format:check`, `npm run verify` (`lint` + `typecheck` + `test`).
  - **AC covered:** `AC-001`–`AC-006`.
  - **Device check:** `DEV-001`–`DEV-005` (full Expo Go SDK 58 walkthrough: offline scan → `Local Pending` separate from `Server Confirmed`, sync → refresh without double-count, live SSE update & airplane-mode reconnect, `403`/`503`/`401` queue preservation, Light/Dark, EN/VI, font scale).

## Verification Matrix

| Requirement / Scenario                                         | Automated (Jest + RNTL v14) | Physical Device (Expo Go)       | Human Review       |
| -------------------------------------------------------------- | --------------------------- | ------------------------------- | ------------------ |
| `AC-001` REST summary adapter & `zod` validation               | `T-02`                      | `DEV-001`, `DEV-002`            | Contract alignment |
| `AC-002` Single in-flight, coalescing, SSE live vs replica lag | `T-01`, `T-02`, `T-04`      | `DEV-003` SSE & reconnect       | Real-time behavior |
| `AC-003` SQLite v4 cache & isolated `Local Pending`            | `T-03`, `T-04`, `T-05`      | `DEV-001`, `DEV-003` cold-start | Durability/honesty |
| `AC-004` RFC 7807 error mapping, `Retry-After` & polling       | `T-01`, `T-04`              | `DEV-004`                       | Error recovery     |
| `AC-005` Dual KPI UI, `recentScans`, EN/VI & Light/Dark        | `T-01`, `T-05`, `T-06`      | `DEV-001`, `DEV-002`, `DEV-005` | Visual sign-off    |
| `AC-006` Bootstrap wiring & ESLint import boundaries           | `T-03`, `T-06`              | `DEV-004`                       | Architecture check |
