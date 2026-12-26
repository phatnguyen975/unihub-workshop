# Capability: Assigned Workshop Attendance Status (`mobile-attendance-monitoring`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-06` (all Option A) on 2026-12-26.<br>
> **Mode:** Direct `INTEGRATION` (live `GET /api/v1/workshops/{workshopId}/attendances/summary` + SSE `GET /api/v1/stream/events` + durable `expo-sqlite` `mobile_sync_queue`; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [live-attendance-monitoring.md](../../../../contracts/http/features/live-attendance-monitoring.md) (`APPROVED`, created `2026-11-06`), [real-time-event-streaming-hub.md](../../../../contracts/http/features/real-time-event-streaming-hub.md) (`APPROVED`, last revised `2026-09-09`), [attendance-sync-reconciliation.md](../../../../contracts/http/features/attendance-sync-reconciliation.md) (`APPROVED`, last revised `2026-10-31`)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (`mobile_sync_queue` Migration v3; optional summary cache per `OQ-02`)<br>
> **Hard Prerequisite:** `mobile-attendance-sync` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #80)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-attendance-monitoring` (Logical Screen: `MS-07`, Journey: `MJ-05`).
- **Source Owner:** `attendance` (summary HTTP adapter, SSE stream consumer, monitoring hook, optional summary local store, and status UI inside `src/features/attendance/`; composed into `WorkshopWorkspaceScreen` via a new `statusSlot` prop in `src/app/workshops/[id].tsx` to satisfy ESLint import boundaries).
- **Primary Actor:** Authenticated Check-in `STAFF` only (`user.role === "STAFF"`).
- **Included:**
  - Replace the `Status` tab placeholder inside `WorkshopWorkspaceScreen` with the Assigned Workshop Attendance Status view (`MS-07`).
  - Render two side-by-side KPI cards (`MOB-UI-008`) with `tabular-nums`:
    - **Server Confirmed:** Provider-confirmed `VALID` check-in count (`checkedInCount`), `confirmedCount` / `capacity` context, `checkInPercentage`, and client-recorded last-fetched timestamp.
    - **Local Pending:** Unsent local scans from SQLite `mobile_sync_queue` (`PENDING + FAILED`), explicitly labelled as _not yet included in the server total_ to prevent double-counting.
  - Display connection and freshness state (live SSE indicator when connected, reconnecting state, or `Offline — Showing last synced data` banner with manual `Refresh` CTA).
  - Fetch the REST baseline on entering `Status` (and on manual refresh, reconnect, or after a sync completes in the same workspace); coalesce/throttle `attendance.updated` refreshes with at most one summary request in flight per workshop view.
  - Handle live vs replica divergence honestly (never overwrite a newer live `attendance.updated` count blindly with a lagging replica baseline).
  - Optionally render the `recentScans` preview (0–10 newest server-confirmed scans) per `OQ-03`.
  - Handle RFC 7807 errors (`400`, `401`, `403`, `404`, `429`, `500`, `503`), honoring `Retry-After` and keeping the local queue intact.
- **Out of Scope:** Organization-wide dashboards, student roster/registration management, QR scanning or sync mutations (owned by `mobile-ticket-capture` / `mobile-attendance-sync`), account/profile/session management (`mobile-account-settings`), notification inbox (`mobile-notifications`), and any backend/contract changes.
- **Auth UX vs Provider Enforcement:** Client scopes local counts strictly by `owner_user_id` and displays clear permission errors; backend Primary remains authoritative for `STAFF` role and `workshop_assignments`.

## Goals

1. Give authenticated `STAFF` a clear, glanceable view of confirmed vs locally pending attendance for one assigned workshop.
2. Prevent double-counting and offline dishonesty by visually separating server-confirmed totals from unsent device scans (`MOB-UI-008`).
3. Keep numbers fresh through multiplexed SSE (`attendance.updated`) and coalesced REST baseline refreshes, with resilient offline and reconnect fallback.
4. Preserve local queue data and last-known state across network drops, rate limits, `403`/`404` access loss, and `401` session expiry.

## Functional Requirements (FR)

- **FR-001 (Dual KPI Summary — `MS-07`):** Display two side-by-side KPI cards using `tabular-nums`:
  - **Server Confirmed:** `checkedInCount` (primary counter), `confirmedCount` / `capacity` ratio, `checkInPercentage` (formatted from server value without clamping above `100%`), and last-synced timestamp (client UTC clock recorded when the REST summary succeeds).
  - **Local Pending:** `pendingSync` (`PENDING + FAILED` from `mobile_sync_queue` scoped to `(owner_user_id, workshop_id)`), with explicit caption noting it is _not yet included in the server total_ and a quick action/tap target to jump to the `Queue` tab when `pendingSync > 0`.
- **FR-002 (REST Summary Fetch & Coalescing):** Call `GET /api/v1/workshops/{workshopId}/attendances/summary` when opening the `Status` tab, on manual `Refresh`, after SSE reconnect, and when a sync run completes inside the same workspace:
  - Validate the `200` `ApiEnvelope` with `zod`.
  - Allow at most **one summary request in flight** per workshop view; if an `attendance.updated` event arrives mid-flight, coalesce into a single follow-up refresh after completion.
  - Record client `fetchedAt` (ISO-8601 UTC) on success because the API does not return a summary `lastSyncedAt`.
- **FR-003 (Real-Time SSE Updates & Replica Lag Handling):** When online and authenticated (per `OQ-01`), subscribe to `GET /api/v1/stream/events` using `Authorization: Bearer <jwt>` (never a query parameter) and filter `attendance.updated` events by `payload.workshopId === workshopId`:
  - Keep live event state (`liveCheckedInCount`, `liveCapacity`, `liveLastSyncedAt`) separate from the replica REST baseline.
  - Schedule a coalesced REST summary refresh when `attendance.updated` arrives to update `confirmedCount`, `checkInPercentage`, and `recentScans`.
  - Do not blindly downgrade a higher live event `checkedInCount` when a lagging replica summary arrives later (per `OQ-04`).
  - On SSE reconnect, always reload the REST baseline (`Last-Event-ID` is only a hint, not replay).
  - Disconnect/clean up SSE cleanly on unmount, background logout, or `401`/`403`.
- **FR-004 (Offline, Fallback Polling & Manual Refresh):** Observe connectivity via `useNetworkStatus()`. When offline, disable automatic polling/SSE reconnect loops, show `Offline — Showing last synced data` (if a baseline exists) or an empty-offline notice (if none), while keeping `Local Pending` live from SQLite. Fallback polling when online and SSE is unavailable follows `OQ-05`.
- **FR-005 (Recent Scans Preview — Conditional on `OQ-03`):** If enabled, display the `recentScans` list (0–10 items, server order `checkedInAt DESC, id DESC`), showing optional `student.fullName` / `studentNumber` when present (fallback to short `registrationId`), and `checkedInAt` formatted via `Intl` with `tabular-nums`.
- **FR-006 (Accessibility, Localization & Theme Parity):** Full EN (default) / VI copy (`MOB-UI-006`), Light/Dark semantic tokens (`MOB-UI-001`, `MOB-UI-005`), `≥ 44×44 dp/pt` touch targets (`MOB-UI-009`), `fontVariant: ["tabular-nums"]`, and `accessibilityRole` / `accessibilityLabel` on refresh CTA, connection badge, KPI cards, and queue link (`MOB-UI-012`).

## Business Rules (BR)

- **BR-001 (Staff-Only & Assignment Scope):** Only authenticated `STAFF` with a Primary assignment to `workshopId` may read the summary. A `403` error must never wipe `mobile_sync_queue`.
- **BR-002 (No Double-Counting / Offline Honesty):** Never add `Local Pending` into `Server Confirmed` (`MOB-UI-008`). Keep server-confirmed baseline and device-local pending count visually and semantically distinct.
- **BR-003 (Zero-Denominator & Over-100% Percentage):** Preserve server boundary values as returned: `confirmedCount = 0` displays `0%` (even if `checkedInCount > 0`); `checkedInCount > confirmedCount` displays the observed percentage (e.g. `150%`) without clamping to `100%`.
- **BR-004 (Single Source for Local Queue):** `Local Pending` reads directly from `mobile_sync_queue` via `syncQueueLocalStore` (`owner_user_id === authenticatedUser.id`); never maintain a second mutable pending counter.
- **BR-005 (Non-Atomic / Replica Awareness):** Treat `confirmedCount`, `checkedInCount`, and `checkInPercentage` from a single summary response as one baseline snapshot. Do not infer that a completed `GET` has caught up with Primary writes or a just-finished sync.
- **BR-006 (Bearer Auth & Rate-Limit Respect):** Never send JWT tokens in SSE query strings. Honor `Retry-After` on `429` and `503` without busy-loop retries. A failed summary read must **never** masquerade as an empty (`0` confirmed / `0` checked in) dataset.

## Endpoint, Payload, SSE, Error Mapping & SQLite Schema

### 1. REST Endpoint Mapping

| Method & Path                                            | Auth / Headers                                                                 | Query / Body | Success Response                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------ | --------------------------------------------------- |
| `GET /api/v1/workshops/{workshopId}/attendances/summary` | `Authorization: Bearer <JWT>` (`STAFF`), `X-Correlation-ID`, `Accept-Language` | None         | `200 OK` — `ApiEnvelope<AttendanceSummaryResponse>` |

**`AttendanceSummaryResponse` (`data`):**

| Field               | Type               | Required | Notes                                                                                     |
| ------------------- | ------------------ | :------: | ----------------------------------------------------------------------------------------- |
| `workshopId`        | `string` (UUID)    |   Yes    | Authorized workshop ID.                                                                   |
| `capacity`          | `number` (int ≥ 0) |   Yes    | Primary configured capacity (`0` if absent).                                              |
| `confirmedCount`    | `number` (int ≥ 0) |   Yes    | Replica count of `CONFIRMED` registrations.                                               |
| `checkedInCount`    | `number` (int ≥ 0) |   Yes    | Replica count of `VALID` attendances.                                                     |
| `checkInPercentage` | `number` (≥ 0)     |   Yes    | `checkedInCount * 100 / confirmedCount` (`HALF_UP`, 2 decimals; `0` if denominator is 0). |
| `recentScans`       | `RecentScan[]`     |   Yes    | 0–10 newest `VALID` records ordered `checkedInAt DESC, id DESC`.                          |

**`RecentScan`:** `{ id: uuid, registrationId: uuid, checkedInAt: iso8601Utc, createdAt: iso8601Utc, student?: { id, fullName, studentNumber, email } }`. All four workshop states (`DRAFT`, `PUBLISHED`, `COMPLETED`, `CANCELED`) are accepted.

### 2. SSE Stream Mapping

| Method & Path               | Auth / Headers                                                                       | Event Name           | Payload Fields                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------ | -------------------- | -------------------------------------------------------------------------------- |
| `GET /api/v1/stream/events` | `Authorization: Bearer <JWT>`, `Accept: text/event-stream`, optional `Last-Event-ID` | `attendance.updated` | `{ workshopId: uuid, checkedInCount: int, capacity: int, lastSyncedAt: isoUtc }` |

- Dedicated `streamTier` quota: `10 / 60s`. Heartbeat `: ping` every 15s.
- Event envelope: `{ eventId, eventType, timestamp, payload }`. Validate with `zod` and ignore unrelated event types on this screen.
- Reuse a single authenticated SSE connection per active monitoring session (avoid opening duplicate streams on re-renders or rapid tab switches).

### 3. RFC 7807 Error Mapping

| Condition / HTTP Status                    | `error.type` URN                                    | UI & Data Behavior                                                                                  |
| ------------------------------------------ | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Network error / timeout (`status: 0`)      | `urn:unihub:error:network`                          | Show offline/connection banner + `Retry`; retain last valid baseline (if any) and local pending.    |
| `400 Bad Request`                          | `urn:unihub:error:bad-request`                      | Invalid workshop ID; show recoverable error with `Back to Workshops`.                               |
| `401 Unauthorized` (after refresh failure) | `urn:unihub:error:unauthorized`                     | Close SSE; show session-expired notice; redirect to Login; **preserve** local queue intact.         |
| `403 Forbidden`                            | `urn:unihub:error:forbidden`                        | Close SSE; show unassigned/non-`STAFF` card with `Back to Workshops`; **preserve** local queue.     |
| `404 Not Found`                            | `urn:unihub:error:not-found`                        | Close SSE; show workshop-unavailable card with `Back to Workshops`; **preserve** local queue.       |
| `429 Too Many Requests`                    | `urn:unihub:error:rate-limited`                     | Show rate-limit banner with `Retry-After` seconds; pause auto-refresh/polling during cooldown.      |
| `500` / `503 Service Unavailable`          | `urn:unihub:error:internal` / `service-unavailable` | Show temporary-unavailable notice with `Retry-After` hint + `Retry`; do not render fake `0` counts. |

### 4. Local SQLite Schema

- **Existing (reused as-is):** `mobile_sync_queue` (Migration v3 in [database-schema.md](../../../../docs/client/mobile/database-schema.md)) provides `Local Pending` (`PENDING + FAILED`) scoped by `(owner_user_id, workshop_id)`.
- **Optional Migration v4 (per `OQ-02`):** `mobile_attendance_summaries` to persist the last-synced REST summary across app kill/relaunch:
  - Columns: `owner_user_id TEXT`, `workshop_id TEXT`, `capacity INTEGER`, `confirmed_count INTEGER`, `checked_in_count INTEGER`, `check_in_percentage REAL`, `recent_scans_json TEXT`, `fetched_at TEXT` (PK: `(owner_user_id, workshop_id)`).
  - If `OQ-02` Option B is chosen, no migration is added and cached summary lives in `React Query` / hook memory only for the current session.

## Screen Flow and UI State Matrix (`MS-07`)

```text
/workshops/[id] (WorkshopWorkspaceScreen)
  ├── OfflineSyncBanner (tappable → switches to Queue tab)
  └── Segmented Tab: [Overview] | [Queue] | [Status (MS-07)]
        ├── Connection & Freshness Strip: [Live | Reconnecting | Offline · Updated HH:mm] + [Refresh]
        ├── Dual KPI Row (side-by-side, tabular-nums):
        │     ├── Card 1: Server Confirmed (checkedInCount, confirmed/capacity, checkInPercentage)
        │     └── Card 2: Local Pending (pendingSync, "Not included in server total" + link to Queue)
        └── Recent Confirmed Scans (0–10 rows, if enabled by OQ-03)
```

| State Family     | Trigger / Condition                                      | Expected UI Behavior                                                                                                              | Rule Refs              |
| ---------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `initial`        | Opening `Status` tab for selected workshop               | Read `Local Pending` from SQLite immediately; show cached summary if available while fetching REST summary.                       | `BR-004`, `FR-002`     |
| `loading`        | First REST fetch with no prior cached baseline           | Show loading indicator/skeleton inside Server Confirmed area; `Local Pending` still renders immediately from SQLite.              | `MOB-UI-010`           |
| `empty`          | `200 OK` with `confirmedCount = 0`, `checkedInCount = 0` | Show `0` / `0.00%` baseline honestly (not error) and concise empty message for `recentScans` (`No confirmed check-ins yet`).      | `BR-003`, `BR-005`     |
| `error`          | `400`/`500`/`503`/`429`/network failure                  | Show inline error banner with localized reason and `Retry-After` if present; preserve last baseline (or show retry card if none). | `BR-006`, `MOB-UI-010` |
| `retry`          | User taps `Refresh` / `Retry`                            | Triggers a single REST summary fetch (coalesced if in flight) and attempts SSE reconnect when online.                             | `FR-002`, `FR-004`     |
| `success`        | `200 OK` summary or matching `attendance.updated` event  | Update KPI cards with `tabular-nums`, freshness timestamp, and connection badge (`Live` / `Updated`).                             | `FR-001`, `FR-003`     |
| `offline`        | `!isOnline`                                              | Show `Offline — Showing last synced data` (or no-cache notice) + disable auto-SSE; `Local Pending` remains live from SQLite.      | `MOB-UI-004`, `BR-002` |
| `permission`     | `403 Forbidden` (unassigned staff / wrong role)          | Close SSE; display clear permission-denied card with `Back to Workshops`; preserve all local queue rows.                          | `BR-001`, `MOB-UI-010` |
| `session-expiry` | `401 Unauthorized` after refresh attempt fails           | Close SSE; show session-expired notice; redirect to Login without deleting `mobile_sync_queue`.                                   | `BR-001`, `MOB-UI-011` |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full dictionary parity for tab labels, KPI headings (`Server Confirmed` / `Đã xác nhận trên hệ thống`, `Local Pending` / `Chờ đồng bộ trên máy`), disclaimer copy (`Not included in server total` / `Chưa tính vào tổng hệ thống`), connection badges (`Live`, `Reconnecting`, `Offline`), `Refresh` / `Làm mới`, recent scans empty/header labels, and all RFC 7807 error messages.
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Semantic tokens only (`surface`, `line`, `tint`, `brand`, `success`/`successSurface`, `warning`/`warningSurface`, `danger`/`dangerSurface`). No raw hex values in feature screens.
- **Typography & Ergonomics (`MOB-UI-009`, `MOB-UI-012`):** `fontVariant: ["tabular-nums"]` on counters, percentages, and timestamps; touch targets ≥ 44×44 dp/pt; dynamic font scaling up to 130–150% without clipping KPI labels or `Refresh` button; respect `AccessibilityInfo.isReduceMotionEnabled()`.
- **Import Boundaries:** HTTP adapter, SSE client, optional summary store, error mapper, monitoring hook, and UI components live under `src/features/attendance/`. `WorkshopWorkspaceScreen` receives `statusSlot` via `src/app/workshops/[id].tsx`.

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`FR-002`):** `attendanceSummaryHttpAdapter` calls `GET /api/v1/workshops/{workshopId}/attendances/summary`, validates the `200` `ApiEnvelope` (including optional `recentScans[].student` and boundary percentages `0`, `150.00`) with `zod`, and rejects malformed payloads.
- **AC-002 (`FR-002`, `FR-003`):** Monitoring hook enforces at most one in-flight summary request per workshop view, coalesces burst `attendance.updated` events into a single follow-up refresh, ignores events for other workshops, preserves higher live event `checkedInCount` against lagging replica summary, and reloads baseline on SSE reconnect.
- **AC-003 (`BR-002`, `BR-004`):** `Local Pending` reflects `mobile_sync_queue` (`PENDING + FAILED`) scoped by `(owner_user_id, workshop_id)` and is never summed into `Server Confirmed`. Syncing in `Queue` updates `Local Pending` and triggers a summary refresh when online.
- **AC-004 (`BR-006`):** Summary error mapper maps `0` (network), `400`, `401`, `403`, `404`, `429`, `500`, and `503` (including `Retry-After`) to localized copy and recovery actions without turning failures into `0` counts.
- **AC-005 (`FR-001`, `FR-004`, `FR-005`, `FR-006`):** Status UI renders dual KPI cards, disclaimer text, connection/freshness states, `initial`/`loading`/`empty`/`error`/`offline`/`permission` states, optional `recentScans`, EN/VI parity, `tabular-nums`, and accessible roles.
- **AC-006 (Checks & Boundaries):** `npm run format:check`, `npm run lint`, `npm run typecheck`, and `npm test` all pass with zero errors.

### Physical-Device Verification Checklist (Expo Go)

- **DEV-001 (Dual KPI & Honesty):** Scan 1–2 tickets offline → open `Status` tab → verify `Local Pending` increments while `Server Confirmed` remains unchanged and clearly separated.
- **DEV-002 (Sync → Status Consistency):** Sync pending scans in `Queue` → return to `Status` → verify `Local Pending` drops to `0` and `Server Confirmed` updates after refresh/SSE event without double-counting.
- **DEV-003 (Live SSE & Reconnect):** Keep `Status` open on device → trigger a check-in sync from another device or API → verify live `Live` badge updates counter and refreshes baseline; toggle airplane mode off/on → verify `Offline` banner and recovery reload.
- **DEV-004 (Permission / Error / Auth Expiry):** Test unassigned `403`, backend stopped (`503`/network), and expired session (`401`) → verify actionable UI and preserved local queue.
- **DEV-005 (Light/Dark, EN/VI & Accessibility):** Inspect both Light/Dark themes, switch EN ↔ VI, test manual `Refresh` ergonomics, and verify 130–150% font scale without clipping.

## Approved Decisions (`OQ-01`–`OQ-06`)

All decisions below were approved as **Option A** on 2026-12-26:

- **`OQ-01` (Real-time SSE Transport — Expo Go SDK 58):**
  - **Option A (Selected):** Cài `react-native-sse` (theo đúng khuyến nghị trong contract [real-time-event-streaming-hub.md](../../../../contracts/http/features/real-time-event-streaming-hub.md), hỗ trợ custom `Authorization: Bearer` header và event framing chuẩn trên Expo Go SDK 58) để nhận `attendance.updated` live; kèm cơ chế reconnect & reload REST baseline khi rớt mạng.
  - **Option B:** Không cài thêm package; chỉ dùng REST summary + manual `Refresh` (+ polling fallback). _Trade-off:_ Gọn dependency hơn nhưng mất cập nhật live real-time qua SSE.
- **`OQ-02` (Lưu cache summary offline qua lần tắt/mở app):**
  - **Option A (Selected):** Thêm bảng SQLite `mobile_attendance_summaries` (**Migration v4**, cập nhật `database-schema.md`) lưu snapshot REST cuối cùng theo `(owner_user_id, workshop_id)` để khi offline cold-start / relaunch vẫn hiển thị được `Offline — Showing last synced data` kèm timestamp thật.
  - **Option B:** Giữ summary trong bộ nhớ (`React Query` / hook state) cho phiên hiện tại thôi; không thêm migration SQLite. _Trade-off:_ Zero schema delta, nhưng sau khi kill/relaunch lúc offline sẽ chỉ thấy `Local Pending` và thông báo chưa có dữ liệu máy chủ.
- **`OQ-03` (Hiển thị danh sách `recentScans` trên tab `Status`):**
  - **Option A (Selected):** Hiển thị thêm khối **Recent Check-ins** (tối đa 10 lượt mới nhất từ `summary.recentScans`) ngay dưới 2 KPI cards, dùng `student.fullName` / `studentNumber` nếu backend trả về (fallback sang short `registrationId`) và `checkedInAt` theo `tabular-nums`.
  - **Option B:** Chỉ hiển thị 2 KPI cards + trạng thái kết nối/freshness, bỏ qua `recentScans`. _Trade-off:_ UI tối giản hơn nhưng bỏ phí dữ liệu hữu ích mà API summary đã trả về.
- **`OQ-04` (Xử lý khi live SSE `checkedInCount` khác replica `summary.checkedInCount`):**
  - **Option A (Selected):** Khi `attendance.updated.payload.checkedInCount > summary.checkedInCount`, ưu tiên hiển thị số live ở KPI **Server Confirmed** (kèm nhãn nhỏ `Live`), đồng thời giữ `confirmedCount` / `checkInPercentage` theo baseline replica gần nhất để không trộn lẫn số liệu giả tạo (đúng mục §6 của contract).
  - **Option B:** Luôn chỉ hiển thị số từ REST summary mới nhất, dùng SSE đơn thuần làm trigger gọi lại REST. _Trade-off:_ Nhất quán giữa count và percentage nhưng có thể chậm hơn khi replica lag.
- **`OQ-05` (Polling fallback khi SSE lỗi nhưng máy vẫn online):**
  - **Option A (Selected):** Khi `isOnline === true` và SSE đang mất kết nối/lỗi, tự động polling nhẹ mỗi **30 giây** (dừng ngay khi SSE kết nối lại, khi rời tab `Status`, hoặc khi gặp `429`/`503` tôn trọng `Retry-After`).
  - **Option B:** Không tự polling fallback; chỉ cho bấm `Refresh` thủ công khi SSE lỗi. _Trade-off:_ Tiết kiệm request hơn nhưng số liệu đứng yên nếu SSE bị proxy/mạng chặn.
- **`OQ-06` (Thứ tự thực thi & Artifact):**
  - **Option A (Selected):** Đi thẳng **direct `INTEGRATION`** — tạo `tasks.md` ngắn gọn, triển khai tuần tự, chạy full `format:check` / `lint` / `typecheck` / `test`, rồi kiểm tra thực tế trên Expo Go SDK 58 (không tạo `MOCK`/HTML prototype).
  - **Option B:** Dừng lại ở `SPEC.md` cho tới khi backend/SSE trên môi trường dev được xác nhận thêm. _Trade-off:_ An toàn hơn nhưng chậm tiến độ nếu backend đã sẵn sàng.
