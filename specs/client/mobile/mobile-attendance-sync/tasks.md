# Task Plan: Attendance Queue and Reconciliation (`mobile-attendance-sync`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `COMPLETED` (2026-12-26 — `T-01`–`T-06` implemented, verified, and accepted)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contract:** [attendance-sync-reconciliation.md](../../../../contracts/http/features/attendance-sync-reconciliation.md) (`APPROVED`, last revised `2026-10-31`)<br>
> **Hard Prerequisite:** `mobile-ticket-capture` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #79)

## Dependency Order

- **Phase A — Sync Model, Error Mapper, Chunking & HTTP Adapter (TDD):** `T-01` → `T-02`.
- **Phase B — SQLite Queue Extensions & Bootstrap Wiring:** `T-03`.
- **Phase C — Sync Orchestration Hook & Queue UI (`MS-06`):** `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run verify` (`lint` + `typecheck` + `test`) and `npm run format:check`.

## Phase A — Sync Model, Error Mapper, Chunking & HTTP Adapter (TDD)

- [x] **T-01: Sync types, chunking helper, RFC 7807 error mapper & EN/VI copy**
  - **Depends on:** None
  - **Goal:** Define pure attendance sync models, filter/category helpers (`All`, `Pending`, `Synced`, `Issues`), batch chunker (max 500 entries, deduped `syncId`/`registrationId`), RFC 7807 error mapper (`0`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`), and full EN/VI dictionary keys.
  - **File scope:**
    - `apps/mobile/src/features/attendance/model/attendanceSyncTypes.ts`
    - `apps/mobile/src/features/attendance/model/attendanceSyncChunker.ts`
    - `apps/mobile/src/features/attendance/model/attendanceSyncChunker.test.ts`
    - `apps/mobile/src/features/attendance/model/attendanceSyncErrorMapper.ts`
    - `apps/mobile/src/features/attendance/model/attendanceSyncErrorMapper.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - Chunker splits 0 → `[]`, 1–500 → 1 chunk, 501 → 2 chunks (500 + 1), 1200 → 3 chunks (500 + 500 + 200), preserving immutable `syncId` and `scannedAt`.
    - Error mapper classifies `isNetworkError` (`status: 0`), `400`, `401` (session expired, preserve queue), `403` (unassigned / wrong role), `404`, `409` (in-flight with `retryAfterSeconds` vs payload mismatch), `422` (canceled/draft workshop vs validation), `429` (with `retryAfterSeconds`), `500`, `503` (with `retryAfterSeconds`), and distinguishes retryable transient failures (`markFailed: true`) from non-transient blockers.
    - EN/VI translation key parity passes for Queue tab, summary labels, filter chips, `Sync Now` / `Đồng bộ ngay`, per-row statuses (`PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`), empty/offline states, and error recovery notices.
  - **AC covered:** `AC-002`, `AC-004`, `AC-005`.
  - **Device check:** `DEV-002`, `DEV-004`, `DEV-005`.

- [x] **T-02: `attendanceSyncHttpAdapter` for `POST /api/v1/workshops/{workshopId}/attendances/sync`**
  - **Depends on:** `T-01`
  - **Goal:** Implement the service interface and live HTTP adapter that sends `Idempotency-Key` (UUIDv4), optional `deviceId`, and `entries[]` to the sync endpoint and strictly validates the `207 Multi-Status` outcome array with `zod`.
  - **File scope:**
    - `apps/mobile/src/features/attendance/services/attendanceSyncService.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceSyncHttpAdapter.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceSyncHttpAdapter.test.ts`
    - `apps/mobile/src/features/attendance/data/http/index.ts`
  - **Test-first:**
    - Sends `POST /api/v1/workshops/{workshopId}/attendances/sync` with `Idempotency-Key` header, `{ deviceId?, entries }` JSON body, and returns parsed `Array<{ syncId, status }>`.
    - Handles mixed `207` outcomes (`SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`) and all-invalid `207` arrays identically.
    - Rejects malformed response shapes (missing `syncId`, unknown `status`, count mismatch vs request entries) via `zod` validation.
    - Propagates `ApiError` unchanged (including `status`, `type`, `retryAfterSeconds`, `isNetworkError`).
  - **AC covered:** `AC-001`.
  - **Device check:** `DEV-001`, `DEV-002`.

## Phase B — SQLite Queue Extensions & Bootstrap Wiring

- [x] **T-03: Extend `syncQueueLocalStore` (Migration v3) & wire `X-Correlation-ID` + stable `deviceId` in bootstrap**
  - **Depends on:** `T-01`, `T-02`
  - **Goal:** Add queue listing, category counts (`pending`, `synced`, `issues`, `failed`, `needsSync`), eligible batch retrieval (`PENDING` + `FAILED`), and transactional per-chunk outcome/failure updates on `mobile_sync_queue` (staying on Migration v3 per `OQ-02`). Wire `createCorrelationId` (`expo-crypto`), stable `deviceId` (`SecureStore` per `OQ-04`), and `attendanceSyncService` into `createAppServices` / `AttendanceProvider`.
  - **File scope:**
    - `apps/mobile/src/shared/platform/secureStorage.ts` (add `deviceId` key)
    - `apps/mobile/src/shared/platform/deviceId.ts` (optional small helper to read/mint `mobile-<uuid>`)
    - `apps/mobile/src/shared/platform/deviceId.test.ts`
    - `apps/mobile/src/shared/platform/index.ts`
    - `apps/mobile/src/features/attendance/data/local/syncQueueLocalStore.ts`
    - `apps/mobile/src/features/attendance/data/local/syncQueueLocalStore.test.ts`
    - `apps/mobile/src/features/attendance/data/local/index.ts`
    - `apps/mobile/src/features/attendance/services/AttendanceProvider.tsx`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
  - **Test-first:**
    - `listQueueEntries(ownerUserId, workshopId)` returns rows ordered `scanned_at DESC, sync_id DESC`, strictly isolated by `owner_user_id`.
    - `listSyncCandidates(ownerUserId, workshopId)` returns only `PENDING` and `FAILED` rows (never `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`).
    - `getWorkshopCounts(ownerUserId, workshopId)` accurately computes `locallyRecorded`, `pendingSync` (`PENDING + FAILED` per `OQ-03`), `pending`, `synced`, `issues`, and `failed`.
    - `applySyncOutcomes(ownerUserId, workshopId, outcomes)` updates matching rows transactionally without touching unrelated rows or changing `sync_id`.
    - `markEntriesFailed(ownerUserId, workshopId, syncIds)` marks only the specified non-terminal rows as `FAILED`.
    - `getOrCreateDeviceId` returns existing stored ID or creates and persists `mobile-<uuid>` (≤ 100 chars).
  - **AC covered:** `AC-003`, `AC-006`.
  - **Device check:** `DEV-003`, `DEV-004`.

## Phase C — Sync Orchestration Hook & Queue UI (`MS-06`)

- [x] **T-04: `useAttendanceSync` hook & `OfflineSyncBanner` count update (`OQ-03`)**
  - **Depends on:** `T-02`, `T-03`
  - **Goal:** Orchestrate manual-first (`OQ-01`) chunked upload, concurrency guard, `Idempotency-Key` generation per chunk, fresh key on re-batch/payload-mismatch, transactional persistence per chunk, haptics (`Success` / `Warning` / `Error`), `Retry-After` handling, and live queue refresh.
  - **File scope:**
    - `apps/mobile/src/features/attendance/services/useAttendanceSync.ts`
    - `apps/mobile/src/features/attendance/services/useAttendanceSync.test.tsx`
    - `apps/mobile/src/features/attendance/services/useWorkshopQueueCounts.ts`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14):**
    - Does **not** auto-sync on mount or reconnect (`OQ-01`).
    - Chunks > 500 eligible rows, sends one chunk at a time with distinct `Idempotency-Key` per chunk, updates SQLite immediately after each chunk succeeds (partial progress survives if chunk 2 fails).
    - Prevents concurrent sync calls while `syncing === true`.
    - Transient failure (`status: 0`, `409` in-flight, `429`, `500`, `503`) marks that chunk's rows `FAILED`, keeps `syncId` intact, exposes error + `retryAfterSeconds`, and fires `Error` haptic.
    - Non-transient blocker (`401`, `403`, `404`, `422` canceled/draft) preserves all rows intact and surfaces recovery action.
    - Mixed `207` response fires `Warning` haptic; all-`SUCCESS` fires `Success` haptic; notifies `onCountsChanged` callback so `OfflineSyncBanner` updates immediately.
  - **AC covered:** `AC-002`, `AC-003`, `AC-004`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-003`, `DEV-004`.

- [x] **T-05: `AttendanceQueuePanel` UI (`MS-06`)**
  - **Depends on:** `T-04`
  - **Goal:** Build the Queue & Reconciliation panel per `ui-design.md` (`MS-06`, `MOB-UI-001`, `MOB-UI-005`, `MOB-UI-006`, `MOB-UI-008`, `MOB-UI-009`, `MOB-UI-010`, `MOB-UI-012`). Read-only terminal rows (no delete button per `OQ-06`).
  - **File scope:**
    - `apps/mobile/src/features/attendance/ui/AttendanceQueuePanel.tsx`
    - `apps/mobile/src/features/attendance/ui/AttendanceQueuePanel.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14):**
    - Renders summary counts (`Pending`, `Synced`, `Issues`) with `tabular-nums` and `Sync Now` button (48 pt height, disabled with helper text while offline, spinner + progress text while syncing).
    - Filter chips (`All`, `Pending`, `Synced`, `Issues`) filter the visible rows cleanly; shows clear empty state for empty queue or empty filter with reset action.
    - Each row displays short `registrationId`, localized timestamp (`tabular-nums`), and semantic icon + label status chip (`PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`).
    - Renders inline error/permission/session-expiry notice with recovery CTA while keeping rows visible and intact.
    - Renders transient sync result banner (`N synced, M issues`) after successful sync.
  - **AC covered:** `AC-005`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-005`.

- [x] **T-06: Compose `queueSlot`, `?tab=queue` deep-tab navigation (`OQ-05`) & final verification**
  - **Depends on:** `T-04`, `T-05`
  - **Goal:** Mount `AttendanceQueuePanel` inside `WorkshopWorkspaceScreen` via `queueSlot`, wire `OfflineSyncBanner` and `QrScannerScreen` counter pill (`onOpenQueue`) to jump directly to the `Queue` tab (`OQ-05`), preserve ESLint import boundaries, and run full checks.
  - **File scope:**
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.tsx` (add optional `queueSlot`, optional controlled/initial tab prop)
    - `apps/mobile/src/app/workshops/[id].tsx` (compose `AttendanceQueuePanel`, wire `OfflineSyncBanner` `onPress`, sync `useWorkshopQueueCounts`, accept `?tab=queue`)
    - `apps/mobile/src/app/workshops/[id]/scan.tsx` (wire `onOpenQueue` to navigate to `/workshops/${id}?tab=queue`)
  - **Test-first / Verification:**
    - Verify `WorkshopWorkspaceScreen` renders `queueSlot` when `Queue` tab is active and initializes to `queue` when `initialTab="queue"`.
    - Run from `apps/mobile/`: `npm run format:check`, `npm run verify` (`lint` + `typecheck` + `test`).
  - **AC covered:** `AC-001`–`AC-006`.
  - **Device check:** `DEV-001`–`DEV-005` (full Expo Go walkthrough: offline capture → online `Sync Now`, mixed `207` outcomes, disconnect/kill/relaunch retry, `401`/`403` queue preservation, banner & scanner pill → `Queue` tab, Light/Dark, EN/VI, font scale).

## Verification Matrix

| Requirement / Scenario                                          | Automated (Jest + RNTL v14) | Physical Device (Expo Go)       | Human Review       |
| --------------------------------------------------------------- | --------------------------- | ------------------------------- | ------------------ |
| `AC-001` HTTP adapter `207` & headers (`Idempotency-Key`, etc.) | `T-02`                      | `DEV-001`, `DEV-002`            | Contract alignment |
| `AC-002` Chunking ≤ 500, immutable `syncId`, no concurrency     | `T-01`, `T-04`              | `DEV-003` replay safety         | Idempotency        |
| `AC-003` SQLite queue read/filter/outcomes & isolation          | `T-03`, `T-04`              | `DEV-002`, `DEV-003` relaunch   | Durability         |
| `AC-004` RFC 7807 error mapping & `Retry-After`                 | `T-01`, `T-04`              | `DEV-003`, `DEV-004`            | Error recovery     |
| `AC-005` Queue UI, offline honesty, EN/VI & Light/Dark          | `T-01`, `T-05`, `T-06`      | `DEV-001`, `DEV-002`, `DEV-005` | Visual sign-off    |
| `AC-006` Bootstrap wiring & ESLint import boundaries            | `T-03`, `T-06`              | `DEV-004`                       | Architecture check |
