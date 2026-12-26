# Capability: Attendance Queue and Reconciliation (`mobile-attendance-sync`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-06` (all Option A) on 2026-12-26.<br>
> **Mode:** Direct `INTEGRATION` (live `POST /api/v1/workshops/{workshopId}/attendances/sync` + durable `expo-sqlite` queue; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contract:** [attendance-sync-reconciliation.md](../../../../contracts/http/features/attendance-sync-reconciliation.md) (`APPROVED`, last revised `2026-10-31`)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (`mobile_sync_queue` Migration v3)<br>
> **Hard Prerequisite:** `mobile-ticket-capture` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #79)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-attendance-sync` (Logical Screen: `MS-06`, Journey: `MJ-04`).
- **Source Owner:** `attendance` (HTTP sync adapter, queue store extensions, sync orchestration hook, queue UI & summary header inside `src/features/attendance/`; composed into `WorkshopWorkspaceScreen` via `queueSlot` in `src/app/workshops/[id].tsx` to satisfy ESLint import boundaries).
- **Primary Actor:** Authenticated Check-in `STAFF` only (`user.role === "STAFF"`).
- **Included:**
  - Replace the `Queue` tab placeholder inside `WorkshopWorkspaceScreen` with the real Attendance Queue and Reconciliation view (`MS-06`).
  - Display segmented summary counts (`Pending`, `Synced`, `Issues`) with `tabular-nums`, filter chips (`All`, `Pending`, `Synced`, `Issues` — covering `PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`), and a prominent `Sync Now` CTA (disabled with helper text when offline, loading spinner when syncing).
  - Batch upload eligible local rows (`PENDING` and `FAILED`) in chunks of at most **500 entries** per request to `POST /api/v1/workshops/{workshopId}/attendances/sync`, generating `Idempotency-Key` (UUIDv4) per batch and preserving each entry's original `syncId` across every retry.
  - Deterministically parse `207 Multi-Status` per-entry outcomes (`SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`) and persist them transactionally inside `mobile_sync_queue` without rolling back unrelated rows or losing captures on network interruption/relaunch.
  - Handle RFC 7807 transport and business errors (`400`, `401`, `403`, `404`, `409`, `415`, `422`, `429`, `500`, `503`), honoring `Retry-After` and keeping the local queue intact.
  - Refresh `useWorkshopQueueCounts` / `OfflineSyncBanner` immediately after sync transitions and keep queue rows honest (`MOB-UI-008`).
- **Out of Scope:** Live SSE attendance counter / server-confirmed summary dashboard (`mobile-attendance-monitoring`), account/profile/session revocation (`mobile-account-settings`), notification inbox (`mobile-notifications`), and any backend/contract modifications.
- **Auth UX vs Provider Enforcement:** Client checks keep the queue isolated per `owner_user_id` and surface clear errors; backend remains authoritative for `STAFF` role, `workshop_assignments`, workshop lifecycle (`PUBLISHED`/`COMPLETED`), and ticket reconciliation.

## Goals

1. Let authenticated `STAFF` inspect durable offline check-in captures and their per-item reconciliation status inside the selected workshop.
2. Upload and reconcile pending scans safely under intermittent venue networks without losing records, duplicating check-ins, or changing replay `syncId`.
3. Separate terminal server outcomes (`SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`) from client-side retryable states (`PENDING`, `FAILED`) with clear visual badges and recovery actions.
4. Preserve all local queue records across network drops, `401`/`403`/`404`/`422`/`429`/`503` failures, and app kill/relaunch.

## Functional Requirements (FR)

- **FR-001 (Queue Read & Filtering — `MS-06`):** Query `mobile_sync_queue` scoped strictly by `(owner_user_id, workshop_id)` sorted by `scanned_at DESC` (with `sync_id DESC` tie-breaker). Render:
  - Summary header with `tabular-nums` counts: `Pending` (`PENDING`), `Synced` (`SUCCESS`), `Issues` (`ALREADY_USED` + `INVALID_TICKET` + `FAILED`).
  - Filterable queue rows displaying short `registrationId`, scan timestamp (`Intl` formatted with `tabular-nums`), and semantic status chip (icon + label + surface color): `PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`.
- **FR-002 (Chunked Batch Upload & Idempotency):** When syncing, select all rows eligible for upload (`PENDING` and `FAILED`) for `(owner_user_id, workshop_id)`. Split into chunks of `1 ≤ size ≤ 500` entries:
  - Generate a UUIDv4 `Idempotency-Key` header per chunk (`expo-crypto`). If retrying the **exact same unchanged chunk** after a transient failure, reuse or rotate per `OQ-02` / `OQ-03`; if the entry set changes (re-batching), always mint a fresh `Idempotency-Key`.
  - Include `X-Correlation-ID`, `Accept-Language`, `Content-Type: application/json`, and optional `deviceId` (per `OQ-04`, max 100 chars).
  - Never modify or regenerate any entry's `syncId` or `scannedAt` (must remain ISO-8601 UTC ending in `Z`).
- **FR-003 (Transactional `207` Reconciliation):** Validate the `207 Multi-Status` payload with `zod` (`Array<{ syncId: uuid; status: "SUCCESS" | "ALREADY_USED" | "INVALID_TICKET" }>`). Update matching rows for `(owner_user_id, workshop_id, sync_id)` inside a single SQLite transaction per chunk:
  - Never abort the batch or roll back `SUCCESS` rows because other entries returned `ALREADY_USED` or `INVALID_TICKET`.
  - Ignore/stop retrying terminal rows (`SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`) on subsequent syncs.
  - Refresh summary counts and `OfflineSyncBanner` immediately after each chunk commits (so partial progress survives if a later chunk fails).
- **FR-004 (Retry, Concurrency Guard & Reconnect Behavior):** Prevent concurrent sync runs for the same `(owner_user_id, workshop_id)` (disable trigger button while `syncing === true`). On transient network/`409` in-flight/`429`/`503`/`500` failures, mark affected rows `FAILED` (preserving `syncId` and counting `PENDING + FAILED` in `OfflineSyncBanner`), surface `Retry-After` guidance when provided, and allow retry once eligible. Sync is **manual-first** even when the device is already online during scanning (`OQ-01`): QR capture always persists locally as `PENDING` first (never blocking the camera on network I/O), and staff taps `Sync Now` in the `Queue` tab to upload.
- **FR-005 (Navigation Wiring):** Connect `OfflineSyncBanner` on `WorkshopWorkspaceScreen` and the live counter pill in `QrScannerScreen` (`onOpenQueue`) to jump directly to the `Queue` tab (per `OQ-05`).
- **FR-006 (Haptics, Accessibility & Bilingual Theme Support):** Fire subtle haptic feedback on sync completion (`Success` when all sent entries succeed, `Warning` when mixed/partial issues remain, `Error` on request failure). Render full EN (default) / VI parity (`MOB-UI-006`) using semantic Light/Dark tokens (`MOB-UI-001`, `MOB-UI-005`), `≥ 44×44 dp/pt` touch targets (`MOB-UI-009`), and `accessibilityRole`/`accessibilityLabel` (`MOB-UI-012`).

## Business Rules (BR)

- **BR-001 (Staff-Only & Assignment Scope):** Only authenticated `STAFF` sessions assigned to `workshopId` may upload sync batches. Non-`STAFF` or unassigned `403` errors must **never** delete or wipe local queue rows.
- **BR-002 (Stable Replay Identity):** Each scan's `syncId` (UUIDv4 created during capture) is immutable across retries, re-batches, and app restarts.
- **BR-003 (Two-Layer Idempotency Compliance):** Request-level `Idempotency-Key` protects identical whole-batch retries; per-entry `syncId` protects scans across re-batches. Never send duplicate `syncId` or duplicate `registrationId` inside a single request body.
- **BR-004 (No Silent Data Loss):** Network drops, timeouts, `401` expiry, `403` revocation, `404` missing workshop, `422` canceled/draft workshop, `429` rate limit, `500`, or `503` failures must preserve all local rows. Manual deletion of terminal records follows `OQ-06`.
- **BR-005 (Offline Honesty):** Only server-returned `SUCCESS` may be displayed as confirmed by server (`Synced` / `Đã đồng bộ`). `PENDING` and `FAILED` must never be counted as synced (`MOB-UI-008`).
- **BR-006 (Account Isolation):** All SQLite reads, updates, and outgoing sync batches filter strictly by `owner_user_id === authenticatedUser.id`. Never transmit another staff user's captures.
- **BR-007 (Single Durable Queue):** All counts, filters, and retry candidates read directly from `mobile_sync_queue` in SQLite; never maintain an independent mutable in-memory queue.

## Endpoint, Payload, Error Mapping & SQLite Schema

### Endpoint Mapping

| Method & Path                                          | Auth / Headers                                                                                                                               | Request Body                                                                                  | Success Response                                                                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/workshops/{workshopId}/attendances/sync` | `Authorization: Bearer <JWT>` (`STAFF`), `Idempotency-Key` (UUIDv4), `X-Correlation-ID`, `Accept-Language`, `Content-Type: application/json` | `{ deviceId?: string (≤100), entries: Array<{ syncId, registrationId, scannedAt }> (1–500) }` | `207 Multi-Status` — `ApiEnvelope<Array<{ syncId: string; status: "SUCCESS" \| "ALREADY_USED" \| "INVALID_TICKET" }>>` |

> **Transport Note:** `createHttpClient` in `src/shared/transport/httpClient.ts` already accepts `207` (`response.ok === true`), parses `ApiEnvelope<T>`, attaches `Authorization` + `Accept-Language`, refreshes JWT once on `401`, and extracts `Retry-After`. `createAppServices.ts` currently omits `createCorrelationId`, which must be wired (per `OQ-04`).

### Per-Entry `207` Outcome Mapping

| Server `status`  | Stored `sync_status` | UI Tone   | Meaning                                                                | Retryable? |
| ---------------- | -------------------- | --------- | ---------------------------------------------------------------------- | :--------: |
| `SUCCESS`        | `SUCCESS`            | `success` | Persisted on server (or safe replay of same `syncId`).                 |     No     |
| `ALREADY_USED`   | `ALREADY_USED`       | `warning` | Already checked in under another `syncId`, invalidated, or lost race.  |     No     |
| `INVALID_TICKET` | `INVALID_TICKET`     | `danger`  | Registration missing, not `CONFIRMED`, or belongs to another workshop. |     No     |

### RFC 7807 Error Mapping

| Condition / HTTP Status                    | `error.type` URN                                    | Local Queue Impact           | User-Facing Action / Message                                                                |
| ------------------------------------------ | --------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| Network error / timeout (`status: 0`)      | `urn:unihub:error:network`                          | Keep retryable (per `OQ-03`) | Show offline/connection error + `Retry Sync` CTA.                                           |
| `400 Bad Request`                          | `urn:unihub:error:bad-request`                      | Keep unchanged               | Client request error; show concise message + `Retry`.                                       |
| `401 Unauthorized` (after refresh failure) | `urn:unihub:error:unauthorized`                     | **Preserve all rows intact** | Show session-expired recovery prompt; redirect to Login (`BR-004`).                         |
| `403 Forbidden`                            | `urn:unihub:error:forbidden`                        | **Preserve all rows intact** | Show `You are not assigned to this workshop` (or non-`STAFF`) with `Back to Workshops`.     |
| `404 Not Found`                            | `urn:unihub:error:not-found`                        | **Preserve all rows intact** | Show `Workshop not found or no longer available` with `Back to Workshops`.                  |
| `409 Conflict` (in-flight / `Retry-After`) | `urn:unihub:error:conflict`                         | Keep retryable (per `OQ-03`) | Show `Sync already in progress — retry in {N}s` (`Retry-After` hint).                       |
| `409 Conflict` (payload mismatch)          | `urn:unihub:error:conflict`                         | Keep retryable               | Mint a fresh `Idempotency-Key` on next manual retry; show recoverable conflict notice.      |
| `422 Unprocessable Content`                | `urn:unihub:error:validation`                       | **Preserve all rows intact** | Distinguish canceled/draft workshop vs batch validation error; show actionable message.     |
| `429 Too Many Requests`                    | `urn:unihub:error:rate-limited`                     | Keep retryable (per `OQ-03`) | Show rate-limit notice with `Retry-After` seconds; disable rapid spam taps during cooldown. |
| `500` / `503 Service Unavailable`          | `urn:unihub:error:internal` / `service-unavailable` | Keep retryable (per `OQ-03`) | Show server temporarily unavailable notice with `Retry-After` hint + `Retry`.               |

### Local SQLite Schema (`mobile_sync_queue`)

Baseline schema is Migration v3 in [database-schema.md](../../../../docs/client/mobile/database-schema.md):

| Column            | Type | Constraints  | Notes                                                             |
| ----------------- | ---- | ------------ | ----------------------------------------------------------------- |
| `sync_id`         | TEXT | PK, NOT NULL | UUIDv4 generated at capture; immutable across retries.            |
| `owner_user_id`   | TEXT | NOT NULL     | Authenticated `STAFF` user ID for account isolation.              |
| `workshop_id`     | TEXT | NOT NULL     | Selected workshop UUID.                                           |
| `registration_id` | TEXT | NOT NULL     | Registration UUID from verified QR payload.                       |
| `scanned_at`      | TEXT | NOT NULL     | ISO-8601 UTC capture timestamp.                                   |
| `sync_status`     | TEXT | NOT NULL     | `PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`. |

- **Constraint & Index:** `UNIQUE (owner_user_id, workshop_id, registration_id)` and `idx_sync_queue_owner_workshop_status` on `(owner_user_id, workshop_id, sync_status)`.
- **Optional Migration v4:** See `OQ-02` for whether to add `last_error`, `attempt_count`, and `synced_at` columns.

## Screen Flow and UI State Matrix (`MS-06`)

```text
/workshops/[id] (WorkshopWorkspaceScreen)
  ├── OfflineSyncBanner (tappable → switches to Queue tab)
  └── Segmented Tab: [Overview] | [Queue (MS-06)] | [Status]
        ├── Summary Header: Pending (N) | Synced (M) | Issues (K) + [Sync Now]
        ├── Filter Chips: All | Pending | Synced | Issues
        └── Queue List (FlatList / scrollable rows, tabular-nums, icon + status chip)
```

| State Family     | Trigger / Condition                                                         | Expected UI Behavior                                                                                                                | Rule Refs              |
| ---------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `initial`        | Opening `Queue` tab for selected workshop                                   | Query `mobile_sync_queue` for `(owner_user_id, workshop_id)`; show summary counts and rows.                                         | `BR-006`, `BR-007`     |
| `loading`        | Initial SQLite read or active batch sync request                            | Show concise spinner on `Sync Now` (preserve button width) and subtle progress text (`Syncing X/Y…`); disable duplicate taps.       | `FR-004`, `MOB-UI-010` |
| `empty`          | Zero rows in queue (or zero rows matching active filter)                    | Clear empty state copy (`No scans recorded yet` / `No items match this filter`) with CTA to `Reset filter` or `Start QR Check-in`.  | `MOB-UI-010`           |
| `error`          | RFC 7807 `400`/`403`/`404`/`409`/`422`/`429`/`500`/`503` or network failure | Persistent inline error banner with concise localized reason, `Retry-After` if present, and clear recovery CTA (`Retry` / `Back`).  | `BR-004`, `MOB-UI-010` |
| `retry`          | Tapping `Sync Now` / `Retry Failed` after transient error                   | Re-uploads eligible `PENDING`/`FAILED` rows using immutable `syncId` values; updates each row as chunks finish.                     | `FR-002`, `BR-002`     |
| `success`        | Chunk returns `207`                                                         | Update rows immediately (`SUCCESS` / `ALREADY_USED` / `INVALID_TICKET`); show transient summary banner (e.g., `3 synced, 1 issue`). | `FR-003`, `MOB-UI-008` |
| `offline`        | `!isOnline`                                                                 | Disable `Sync Now` with concise helper text (`Connect to the internet to sync`); local queue remains fully inspectable.             | `MOB-UI-004`, `BR-005` |
| `permission`     | `403 Forbidden` (unassigned staff / wrong role)                             | Show clear permission-denied card with `Back to Workshops`; **preserve** all local rows intact.                                     | `BR-001`, `BR-004`     |
| `session-expiry` | `401 Unauthorized` after refresh attempt fails                              | Show session-expired notice; redirect to Login **without** clearing `mobile_sync_queue`.                                            | `BR-004`, `MOB-UI-011` |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full dictionary parity for tab header, summary labels (`Pending` / `Chờ đồng bộ`, `Synced` / `Đã đồng bộ`, `Issues` / `Vấn đề`), filter chips, `Sync Now` / `Đồng bộ ngay`, per-row status labels, empty states, offline helper copy, and localized error messages.
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Use semantic theme tokens only (`surface`, `line`, `tint`, `success`/`successSurface`, `warning`/`warningSurface`, `danger`/`dangerSurface`); verify contrast in both themes independently.
- **Typography & Ergonomics (`MOB-UI-009`, `MOB-UI-012`):** `fontVariant: ["tabular-nums"]` on counters and timestamps; touch targets ≥ 44×44 dp/pt (`Sync Now` 48 pt); dynamic font scaling up to 130–150% without clipping; respect `AccessibilityInfo.isReduceMotionEnabled()`.
- **Import Boundaries:** HTTP adapter (`attendanceSyncHttpAdapter.ts`), queue store extensions, sync hook, and queue screen/UI live under `src/features/attendance/`. `WorkshopWorkspaceScreen` receives `queueSlot` via `src/app/workshops/[id].tsx`.

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`FR-002`, `BR-003`):** `attendanceSyncHttpAdapter` sends `POST /api/v1/workshops/{workshopId}/attendances/sync` with `Idempotency-Key`, `X-Correlation-ID`, `Content-Type`, and optional `deviceId`; validates `207` `ApiEnvelope` with `zod`; rejects malformed payloads.
- **AC-002 (`FR-002`, `FR-003`):** Batch orchestrator chunks > 500 eligible rows into slices ≤ 500 with distinct `Idempotency-Key` per chunk, preserves every entry's `syncId` & `scannedAt`, never sends duplicate `syncId`/`registrationId` in one chunk, and prevents concurrent sync runs.
- **AC-003 (`FR-003`, `BR-004`, `BR-006`):** `syncQueueLocalStore` lists rows scoped by `(owner_user_id, workshop_id)`, filters by status category, computes `pending` / `synced` / `issues` counts accurately, applies mixed `207` outcomes transactionally, and isolates data across accounts.
- **AC-004 (`FR-004`):** Error mapper handles `0` (network), `400`, `401`, `403`, `404`, `409` (in-flight vs conflict), `422` (workshop canceled/draft vs validation), `429`, `500`, and `503` (including `Retry-After`) while keeping local rows intact and retryable.
- **AC-005 (`FR-001`, `FR-005`, `FR-006`):** Queue UI renders summary header, filter chips, `Sync Now` (disabled offline / spinner syncing), empty/loading/error/success/offline/permission states, EN/VI parity, `tabular-nums`, and accessible roles.
- **AC-006 (Checks & Boundaries):** `npm run format:check`, `npm run lint`, `npm run typecheck`, and `npm test` all pass.

### Physical-Device Verification Checklist (Expo Go)

- **DEV-001 (End-to-End Online Sync):** Capture 2–3 QR scans offline → reconnect network → open `Queue` tab → tap `Sync Now` → verify `PENDING` transitions to `SUCCESS`, summary updates (`Synced: N`), and `OfflineSyncBanner` clears.
- **DEV-002 (Mixed Outcomes & Honesty):** Sync a queue containing a valid ticket, a duplicate (already checked in elsewhere), and an invalid ticket → verify `SUCCESS`, `ALREADY_USED`, and `INVALID_TICKET` badges render distinctly with haptics and no rollback.
- **DEV-003 (Interruption & Kill / Relaunch):** Disconnect mid-sync (or stop backend) → verify error banner & retryable rows remain; force-close & relaunch Expo Go → reconnect → tap `Retry` → verify same `syncId` replays cleanly with zero duplicate attendance on server.
- **DEV-004 (Permission / Canceled / Auth Expiry):** Trigger `401` expiry or unassigned `403` → verify user sees actionable notice and **no** local rows are deleted.
- **DEV-005 (Navigation, Light/Dark, EN/VI & Accessibility):** Tap `OfflineSyncBanner` and scanner counter pill → jumps to `Queue` tab. Verify Light/Dark themes, EN/VI toggle, pull/refresh feel, and 130–150% font scale.

## Approved Decisions (`OQ-01`–`OQ-06`)

All decisions below were approved as **Option A** on 2026-12-26:

- **`OQ-01` (Trigger đồng bộ — Manual vs Auto-reconnect):**
  - **Option A (Selected):** **Manual-first (`Sync Now`)** — kể cả khi thiết bị đang **online** lúc quét hay khi mới chuyển từ offline sang online, app không tự động bắn request sync ngầm. QR scan luôn lưu cục bộ `PENDING` trước để giữ tốc độ quét tối đa và tránh nghẽn camera; staff chủ động bấm `Sync Now` ở tab `Queue` (hoặc bấm `OfflineSyncBanner` / counter pill để nhảy sang `Queue`). _Vì sao:_ Tránh tốn quota/rate-limit bất ngờ, tránh xung đột khi sóng chập chờn và đảm bảo hành vi nhất quán, dễ kiểm chứng trên thiết bị thực.
  - **Option B:** Tự động sync ngầm khi `isOnline` chuyển `false → true` (hoặc ngay sau khi quét lúc online). _Trade-off:_ Tiện hơn nhưng phức tạp hơn (lifecycle, retry backoff, tránh conflict giữa auto-sync và manual-sync, khó debug trên Expo Go).
- **`OQ-02` (SQLite Migration — Giữ `v3` hay thêm `v4` metadata):**
  - **Option A (Selected):** Giữ nguyên schema **`mobile_sync_queue` Migration v3** theo đúng `database-schema.md` hiện tại; thông tin lỗi lần sync gần nhất và `Retry-After` hiển thị ở state của phiên (không cần thêm migration mới). _Vì sao:_ Nhỏ gọn, zero schema delta, khớp 100% tài liệu persistence đã duyệt.
  - **Option B:** Thêm **Migration v4** bổ sung `last_error TEXT`, `attempt_count INTEGER`, `synced_at TEXT` (và tùy chọn `idempotency_key TEXT`). _Trade-off:_ Giữ lịch sử lỗi/giờ sync qua relaunch tốt hơn nhưng cần cập nhật `database-schema.md` và `databaseMigrations.ts`.
- **`OQ-03` (Xử lý trạng thái khi lỗi transport / `5xx` / `429`):**
  - **Option A (Selected):** Chuyển các row trong chunk bị lỗi tạm thời sang **`FAILED`** và **tính cả `PENDING + FAILED` vào `OfflineSyncBanner`**, đồng thời `Sync Now` / `Retry Failed` sẽ gửi lại cả `PENDING` và `FAILED` với `syncId` cũ. _Vì sao:_ Đúng blueprint `MS-06` trong `ui-design.md` (phân biệt rõ item chưa gửi bao giờ `PENDING` và item đã thử gửi nhưng lỗi `FAILED`) và không giấu mất số lượng bản ghi cần retry.
  - **Option B:** Giữ nguyên **`PENDING`** khi lỗi tạm thời (chỉ show banner lỗi ở đầu tab). _Trade-off:_ Đơn giản hơn vì ít chuyển trạng thái, nhưng mất dấu hiệu trực quan từng row đã fail trong list.
- **`OQ-04` (`deviceId` & `X-Correlation-ID`):**
  - **Option A (Selected):** Bổ sung `createCorrelationId` (dùng `expo-crypto` `randomUUID()`) vào `createAppServices.ts` cho toàn app (đáp ứng chuẩn header của contract); đồng thời sinh **1 `deviceId` ổn định** (`mobile-<uuid>`, max ≤ 100 chars) lưu trong `SecureStore` để gửi kèm mỗi batch sync. _Vì sao:_ Giúp truy vết server log và phân biệt thiết bị check-in rất dễ mà chỉ cần vài dòng code.
  - **Option B:** Chỉ gắn `X-Correlation-ID` riêng trong `attendanceSyncHttpAdapter` và bỏ qua `deviceId` (contract cho phép `nullable`). _Trade-off:_ Thay đổi tối thiểu ở bootstrap, nhưng mất thông tin thiết bị trên bản ghi attendance server.
- **`OQ-05` (Điều hướng thẳng vào tab `Queue`):**
  - **Option A (Selected):** Hỗ trợ mở thẳng tab `Queue` qua route param (ví dụ `/workshops/[id]?tab=queue` hoặc callback/state điều khiển tab) khi bấm `OfflineSyncBanner` ở Workspace và khi bấm counter pill `Locally Recorded | Pending Sync` ở `QrScannerScreen`. _Vì sao:_ Khớp đúng `ui-design.md` (`MS-05` & `MOB-UI-004`).
  - **Option B:** Chỉ quay về tab mặc định `Overview` rồi staff tự bấm sang tab `Queue`. _Trade-off:_ Ít chạm file `scan.tsx`/`[id].tsx` hơn nhưng thêm 1 thao tác thừa cho staff.
- **`OQ-06` (Xóa thủ công các bản ghi terminal khỏi queue local):**
  - **Option A (Selected):** **Chỉ-đọc (không cho xóa)** các bản ghi `SUCCESS` / `ALREADY_USED` / `INVALID_TICKET` trong phạm vi `mobile-attendance-sync` để giữ bằng chứng đối soát cục bộ và đơn giản hóa UI. _Vì sao:_ An toàn, tránh staff xóa nhầm trước khi kiểm tra số liệu ở `mobile-attendance-monitoring`.
  - **Option B:** Thêm nút `Clear synced` (xóa chỉ `SUCCESS`, có confirm dialog, **cấm** xóa `PENDING`/`FAILED`). _Trade-off:_ Gọn danh sách nếu workshop rất lớn (>1000 vé), nhưng thêm dialog xác nhận và rủi ro UX.
