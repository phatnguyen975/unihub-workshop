# Capability: Staff Notification Inbox (`mobile-notifications`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-06` (all Option A) on 2026-12-26.<br>
> **Mode:** Direct `INTEGRATION` (live `/api/v1/notifications*` + shared multiplexed SSE `GET /api/v1/stream/events` + durable `expo-sqlite` cache Migration v5; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [in-app-notification-management.md](../../../../contracts/http/features/in-app-notification-management.md) (`APPROVED`, last revised `2026-10-09`), [real-time-event-streaming-hub.md](../../../../contracts/http/features/real-time-event-streaming-hub.md) (`APPROVED`, last revised `2026-09-09`)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (existing v1–v4; optional `mobile_notifications` Migration v5 per `OQ-01`)<br>
> **Hard Prerequisites:** `mobile-access` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #76), `mobile-assigned-workshops` (`DONE` / `VERIFIED` / `ACCEPTED`)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-notifications` (Logical Screen: `MS-08`, Journey: `MJ-06`).
- **Source Owner:** `notifications` (notification HTTP adapter, optional SQLite cache store, notification hooks, unread badge state, and inbox UI inside `apps/mobile/src/features/notifications/`; wired into `src/bootstrap/` and `src/app/(tabs)/notifications.tsx` + `src/app/(tabs)/_layout.tsx` respecting ESLint import boundaries).
- **Primary Actor:** Authenticated Check-in `STAFF` only (`user.role === "STAFF"`).
- **Included:**
  - Replace the placeholder in `src/app/(tabs)/notifications.tsx` with the Staff Notification Inbox (`MS-08`).
  - Display unread notification badge on the `Notifications` bottom tab icon (`src/app/(tabs)/_layout.tsx`) driven by authoritative server `unreadCount` (`GET /api/v1/notifications/unread-count`, inbox response, mark-read responses, and optional SSE `notification.new` / `notification.read`).
  - List notifications ordered newest-first (`createdAt DESC, id DESC`) with keyset cursor pagination (`size=20`), pull-to-refresh, optional `All` / `Unread` filter (`OQ-04`), and visual distinction for unread items (`tint` background + `brand` dot + bold title — never color alone).
  - Support `Mark as read` (single notification on tap or explicit action) and `Mark all read` in the header.
  - Navigate safely from a permitted workshop notification to `/workshops/[id]` (Workshop Check-in Workspace); display an informative inline notice when the workshop is unassigned (`403`/`404`), offline without cached workshop data, or when the notification is non-workshop.
  - Handle offline/stale state honestly and preserve any local attendance queue (`mobile_sync_queue`) on errors or session expiry.
  - Handle RFC 7807 errors (`400`, `401`, `403`, `404`, `422`, `429`, `500`, `503`), honoring `Retry-After`.
- **Out of Scope:** Push notifications (FCM/APNs/Expo Push), notification preferences/channel settings, creating/deleting notifications, student/organizer notification views, and any backend/contract modifications.
- **Auth UX vs Provider Enforcement:** Client scopes cached notifications by `owner_user_id` and blocks non-`STAFF` access at `mobile-access`; backend remains authoritative for user isolation (`BR-01`) and `workshop_assignments`.

## Goals

1. Let authenticated `STAFF` view, filter, and triage workshop/account notifications quickly from the `Notifications` tab with accurate unread badge counts.
2. Provide safe, idempotent `mark read` / `mark all read` flows and safe navigation into assigned Workshop Check-in Workspaces (`MJ-06`).
3. Keep unread counts and inbox state resilient across intermittent connectivity, SSE disconnects, keyset pagination edge cases, `403`/`404` access loss, and `401` session expiry.

## Functional Requirements (FR)

- **FR-001 (Inbox List & Visual Read State — `MS-08`):** Fetch and display notifications from `GET /api/v1/notifications?size=20` (with optional `cursor` and `isRead`):
  - Validate the `200` `ApiEnvelope` with `zod`, accounting for `@JsonInclude(NON_NULL)` (omitted `readAt`, `actionUrl`, `cursor.nextCursor`, and nullable payload fields).
  - Distinguish unread items using `tint` background, a compact `brand` dot, and `bodyStrong` title (`MOB-UI-001`, accessible state `unread`/`read`).
  - Format event copy in EN/VI from `eventKey` + `payload` (with safe fallback for unknown `eventKey`, per `OQ-05`), and format `createdAt` using `Intl` with `tabular-nums`.
- **FR-002 (Unread Count Badge — Tab Shell):** Display the authoritative `unreadCount` as a compact badge on the `Notifications` tab when `unreadCount > 0` (hide badge when `0`; cap display at `99+` if `> 99`). Fetch `GET /api/v1/notifications/unread-count` per `OQ-06` and sync `unreadCount` from every inbox, `PATCH .../read`, and `PATCH .../read-all` response.
- **FR-003 (Cursor Pagination & Filter):** Support loading additional pages via `cursor.nextCursor` when `cursor.hasMore === true`, plus pull-to-refresh resetting to page 1. If the `All` / `Unread` filter (`OQ-04`) changes, reset `cursor` immediately and reload page 1. If the server returns `400` for an invalid/mismatched cursor, clear the cursor and reload page 1 once.
- **FR-004 (Mark Single Notification as Read):** Call `PATCH /api/v1/notifications/{id}/read` when the user taps an unread notification (or explicit mark-read action). Update the item's `isRead`, `readAt`, and global `unreadCount` from the server response. If already read (`isRead === true`), do not emit a redundant mutation.
- **FR-005 (Mark All Notifications as Read):** Provide a `Mark all read` action in the header (disabled when `unreadCount === 0`, offline, or submitting). Call `PATCH /api/v1/notifications/read-all`, then mark visible items as read and set `unreadCount = 0`. Handle the idempotent no-op response (`updatedCount === 0`) cleanly without error.
- **FR-006 (Safe Workshop Navigation — `MJ-06`):** When a notification is tapped:
  - Resolve `workshopId` safely (priority per `OQ-05`: `payload.workshopId` if valid UUID, else fallback parse from `actionUrl`).
  - Verify workshop access before/when navigating:
    - If `isOnline === false`: check `workshopsLocalStore.getCachedById(ownerUserId, workshopId)`. Navigate to `/workshops/${workshopId}` only if cached; otherwise show an inline notice (`Workshop unavailable offline — connect to load`).
    - If `isOnline === true`: navigate to `/workshops/${workshopId}` if cached or allowed by detail fetch; if the workshop returns `403`/`404` or is unassigned, show an inline notice (`This workshop is no longer assigned to you`) instead of crashing.
  - Non-workshop notifications (e.g. `USER_STATUS_CHANGED` without `workshopId`) only mark as read and show no broken link.
- **FR-007 (Real-Time SSE Sync — Conditional on `OQ-02` / `OQ-03`):** When online and authenticated, handle `notification.new` and `notification.read` events over `GET /api/v1/stream/events` using `Authorization: Bearer <jwt>` (never a query param):
  - On `notification.new`: handle per `OQ-03` (recommended: update badge/invalidate & refetch REST baseline so item schema matches `NotificationResponse`).
  - On `notification.read`: if `payload.all === true`, mark loaded items read and set `unreadCount = 0`; otherwise mark matching `payload.id` read and set `unreadCount = payload.unreadCount`.
  - On SSE reconnect: reload REST baseline (`unread-count` and active inbox page if visible) because `Last-Event-ID` is only a hint, not replay.
  - Disconnect/clean up cleanly on logout, unmount (if screen-scoped), or `401`/`403`.
- **FR-008 (Offline Honesty, Accessibility, Localization & Theme Parity):** Observe connectivity via `useNetworkStatus()`. When offline, disable `Mark all read` / mutations with clear inline feedback (never pretend a local toggle is server-confirmed), show cached notifications if available (`OQ-01`), support EN (default) / VI (`MOB-UI-006`), Light/Dark semantic tokens (`MOB-UI-001`, `MOB-UI-005`), `≥ 44×44 dp/pt` touch targets (`MOB-UI-009`), `tabular-nums`, and accessible labels/roles (`MOB-UI-012`).

## Business Rules (BR)

- **BR-001 (Per-User Isolation):** Every cached notification row (if SQLite cache is enabled) and in-memory query key is scoped strictly to `owner_user_id === authenticatedUser.id`. Logging out or switching accounts must never display the previous user's notifications or unread badge.
- **BR-002 (Idempotent Read Transitions):** `isRead` only transitions `false → true`. Repeated `PATCH .../read` or `PATCH .../read-all` calls return `200 OK` and must be treated as success.
- **BR-003 (Server-Authoritative Unread Count):** Always trust `unreadCount` from REST responses or `notification.read` SSE payload rather than counting only loaded pagination items.
- **BR-004 (Offline & Failure Honesty):** When offline or a mark-read request fails, do not leave an item appearing permanently server-confirmed as read without server `200 OK`. Failed `GET` requests must never masquerade as an empty inbox.
- **BR-005 (Safe Workshop Entry & No Data Loss):** Navigating from a notification never clears `mobile_sync_queue`, `mobile_assigned_workshops`, or other local caches. `403`/`404` on a notification or target workshop displays an actionable notice and keeps the user safely inside the app.
- **BR-006 (Bearer Auth & Rate-Limit Respect):** Never send JWT tokens in SSE URL query params. Honor `Retry-After` on `429` / `503` without busy-loop retries.
- **BR-007 (No Sensitive Payload Leakage):** Do not render raw JSON dumps, internal `idempotencyKey`, HTTP status codes, or stack traces in user-facing copy.

## Endpoint, Payload, SSE, Error Mapping & SQLite Schema

### 1. REST Endpoint Mapping

| Method & Path                            | Auth / Headers                                                                 | Params / Body                         | Success Response                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------- | ------------------------------------------------------- |
| `GET /api/v1/notifications`              | `Authorization: Bearer <JWT>` (`STAFF`), `X-Correlation-ID`, `Accept-Language` | `?cursor=<b64>&size=20&isRead=<bool>` | `200 OK` — `ApiEnvelope<NotificationsPageData>`         |
| `GET /api/v1/notifications/unread-count` | `Authorization: Bearer <JWT>` (`STAFF`), `X-Correlation-ID`, `Accept-Language` | None                                  | `200 OK` — `ApiEnvelope<{ unreadCount }>`               |
| `PATCH /api/v1/notifications/{id}/read`  | `Authorization: Bearer <JWT>` (`STAFF`), `X-Correlation-ID`                    | Path `id: uuid`                       | `200 OK` — `ApiEnvelope<{ notification, unreadCount }>` |
| `PATCH /api/v1/notifications/read-all`   | `Authorization: Bearer <JWT>` (`STAFF`), `X-Correlation-ID`                    | None                                  | `200 OK` — `ApiEnvelope<{ updatedCount, unreadCount }>` |

**`NotificationItem` (`data.items[]` / `data.notification`):**

| Field       | Type                      | Required | Notes                                                                                                   |
| ----------- | ------------------------- | :------: | ------------------------------------------------------------------------------------------------------- |
| `id`        | `string` (UUID)           |   Yes    | Notification record ID.                                                                                 |
| `eventKey`  | `string`                  |   Yes    | e.g. `STAFF_ASSIGNED_TO_WORKSHOP`, `WORKSHOP_RESCHEDULED`, `WORKSHOP_CANCELLED`, `USER_STATUS_CHANGED`. |
| `payload`   | `Record<string, unknown>` |   Yes    | Event-specific JSON; nullable attributes omitted; `idempotencyKey` stripped.                            |
| `isRead`    | `boolean`                 |   Yes    | `false` (unread) or `true` (read).                                                                      |
| `readAt`    | `string` (ISO-8601)       |    No    | **Omitted** when `isRead === false`.                                                                    |
| `actionUrl` | `string` (URL)            |    No    | **Omitted** when `null`.                                                                                |
| `createdAt` | `string` (ISO-8601)       |   Yes    | Creation timestamp in UTC (`Z`).                                                                        |

**`NotificationsPageData`:** `{ items: NotificationItem[], unreadCount: int ≥ 0, cursor: { nextCursor?: string, hasMore: boolean } }`.

### 2. SSE Event Mapping (`GET /api/v1/stream/events`)

| Event Name          | Payload Fields                                                                   | Notes                                                                                 |
| ------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `notification.new`  | `{ id: uuid, title: string, type: string, linkUrl?: string, createdAt: isoUtc }` | Differs from REST `NotificationItem` (no `eventKey`/`payload`/`isRead`). See `OQ-03`. |
| `notification.read` | `{ id?: uuid, all: boolean, unreadCount: int ≥ 0, readAt: isoUtc }`              | `id` is omitted when `all === true`. Multi-device badge and read-state sync.          |

- Dedicated `streamTier` quota: `10 / 60s`. Heartbeat `: ping` every 15s.
- Event envelope: `{ eventId, eventType, timestamp, payload }`. Validate with `zod` and ignore malformed/unrelated events.

### 3. RFC 7807 Error Mapping

| Condition / HTTP Status                    | `error.type` URN                                    | UI & Data Behavior                                                                                                      |
| ------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Network error / timeout (`status: 0`)      | `urn:unihub:error:network`                          | Show offline/connection banner + `Retry`; retain cached list (if any); keep mutations disabled.                         |
| `400 Bad Request`                          | `urn:unihub:error:bad-request`                      | Invalid/mismatched cursor or UUID; reset cursor & retry page 1 once for list; show inline error otherwise.              |
| `401 Unauthorized` (after refresh failure) | `urn:unihub:error:unauthorized`                     | Close SSE; clear active user UI state; redirect to Login with session-expired notice; **preserve** `mobile_sync_queue`. |
| `403 Forbidden`                            | `urn:unihub:error:forbidden`                        | Show permission/ownership error notice; keep list usable for owned items; do not crash.                                 |
| `404 Not Found`                            | `urn:unihub:error:not-found`                        | Remove stale item on `mark read` or show unavailable notice; refresh list.                                              |
| `422 Unprocessable Content`                | `urn:unihub:error:validation`                       | Invalid `size`; clamp client `size` to `20` and show recoverable error message.                                         |
| `429 Too Many Requests`                    | `urn:unihub:error:rate-limited`                     | Show rate-limit banner with `Retry-After` seconds; pause auto-refresh/SSE reconnect during cooldown.                    |
| `500` / `503 Service Unavailable`          | `urn:unihub:error:internal` / `service-unavailable` | Show temporary-unavailable notice with `Retry-After` hint + `Retry`; do not render fake empty inbox.                    |

### 4. Local SQLite Schema (Optional Migration v5 — per `OQ-01`)

If `OQ-01` Option A is approved, add Migration v5 to `database-schema.md` and `databaseMigrations.ts`:

- **Table `mobile_notifications`:**
  - `id TEXT NOT NULL` (PK with `owner_user_id`)
  - `owner_user_id TEXT NOT NULL` (PK with `id`)
  - `event_key TEXT NOT NULL`
  - `payload_json TEXT NOT NULL`
  - `is_read INTEGER NOT NULL DEFAULT 0` (`0` = false, `1` = true)
  - `read_at TEXT NULL`
  - `action_url TEXT NULL`
  - `created_at TEXT NOT NULL`
  - `last_synced_at TEXT NOT NULL`
  - **Index:** `idx_mobile_notifications_owner_created` on `(owner_user_id, created_at DESC, id DESC)`.
- **Table `mobile_notification_meta`** (or single row per `owner_user_id`):
  - `owner_user_id TEXT PRIMARY KEY NOT NULL`
  - `unread_count INTEGER NOT NULL DEFAULT 0`
  - `last_synced_at TEXT NOT NULL`

If `OQ-01` Option B is approved, no SQLite migration is added; notifications use `React Query` in-memory cache only.

## Screen Flow and UI State Matrix (`MS-08`)

```text
Tab 2: Notifications (MS-08) — Tab icon shows compact unread badge when unreadCount > 0
  ├── Header: "Notifications" title + "Mark all read" ghost/text action
  ├── Filter Chips (per OQ-04): [All] | [Unread (N)]
  ├── Offline / Stale Banner (when !isOnline or using cached data)
  ├── Notification List (FlatList, pull-to-refresh, Load more footer)
  │     └── Row: [Unread brand dot] + Event title + Concise summary + Timestamp (tabular-nums)
  │           └── Tap → Mark read (if unread & online) → Safe navigate to /workshops/[id] (if permitted)
  └── Inline Feedback Banner / Toast (offline warning, unassigned workshop, mark-all result, errors)
```

| State Family     | Trigger / Condition                                     | Expected UI Behavior                                                                                                               | Rule Refs              |
| ---------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `initial`        | Entering `Notifications` tab                            | Show cached items immediately (if any) and trigger REST fetch for page 1 + `unreadCount`.                                          | `FR-001`, `FR-002`     |
| `loading`        | First fetch with no prior cached items                  | Show loading spinner / skeleton rows without blocking bottom tab bar.                                                              | `MOB-UI-010`           |
| `empty`          | `200 OK` with `items: []`                               | Show clear empty card (`No notifications yet` / `No unread notifications` + `Clear filter` if filtered to `Unread`).               | `BR-004`, `MOB-UI-010` |
| `error`          | `400`/`403`/`404`/`422`/`429`/`500`/`503`/network error | Show inline error banner with localized copy & `Retry-After` if present; retain cached items (or retry card if empty).             | `BR-004`, `BR-006`     |
| `retry`          | User taps `Retry` or pulls to refresh                   | Resets cursor to page 1 and fetches fresh REST baseline.                                                                           | `FR-003`               |
| `success`        | List loaded, item marked read, or mark-all succeeded    | Update rows, badge, and brief confirmation banner for `Mark all read`.                                                             | `FR-004`, `FR-005`     |
| `offline`        | `!isOnline`                                             | Show `Offline — Showing cached notifications` (or no-cache notice); disable `Mark all read`; block uncached workshop navigation.   | `MOB-UI-004`, `BR-004` |
| `permission`     | `403` on notification action or unassigned workshop tap | Show actionable inline notice (`This workshop is no longer assigned to you` / permission denied) without crashing or wiping cache. | `BR-005`, `MOB-UI-010` |
| `session-expiry` | `401` after refresh failure                             | Stop SSE; clear user notification UI/badge; redirect to Login with session-expired notice; **preserve** `mobile_sync_queue`.       | `BR-001`, `MOB-UI-011` |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full dictionary parity in `src/shared/i18n/translations.ts` for header title, `Mark all read` / `Đánh dấu đã đọc tất cả`, filter chips (`All`/`Tất cả`, `Unread`/`Chưa đọc`), empty/offline/error messages, `eventKey` templates (`STAFF_ASSIGNED_TO_WORKSHOP`, `WORKSHOP_RESCHEDULED`, `WORKSHOP_CANCELLED`, `USER_STATUS_CHANGED`, and generic fallback), and accessibility labels.
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Semantic tokens only (`canvas`, `surface`, `tint`, `brand`, `ink`, `muted`, `line`, `warning`/`warningSurface`, `danger`/`dangerSurface`). No raw hex colors in feature screens.
- **Ergonomics & Accessibility (`MOB-UI-009`, `MOB-UI-012`):** Touch targets ≥ 44×44 dp/pt; `fontVariant: ["tabular-nums"]` on timestamps and counts; `accessibilityRole="button"`, `accessibilityLabel`, and `accessibilityState` (read/unread, selected filter, disabled) on rows and actions; respect `AccessibilityInfo.isReduceMotionEnabled()` and dynamic font scaling up to 130–150%.
- **Import Boundaries:** Feature code lives in `src/features/notifications/` (exposing public components/hooks via `index.ts` and adapters via `data/{http,local}/index.ts`). If `OQ-02` Option A (shared SSE hub) is chosen, extract generic SSE connection management cleanly into `src/shared/transport/` or `src/bootstrap/` without cross-feature imports between `attendance` and `notifications`.

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`FR-001`, `FR-002`):** `notificationsHttpAdapter` calls all 4 REST endpoints, sends query params (`cursor`, `size`, `isRead`), validates `200` `ApiEnvelope` with `zod` (including omitted `readAt`, `actionUrl`, `cursor.nextCursor`), and rejects malformed payloads.
- **AC-002 (`FR-003`):** Pagination appends items without duplicate IDs, resets cursor on filter change or pull-to-refresh, and auto-recovers once from `400` invalid cursor.
- **AC-003 (`FR-004`, `FR-005`, `BR-002`, `BR-003`):** `markRead` updates item and authoritative `unreadCount` from server response (skips call when already read); `markAllRead` sets `unreadCount = 0` and handles `updatedCount = 0` idempotently.
- **AC-004 (`FR-006`, `BR-005`):** Notification tap resolves `workshopId` safely (`payload.workshopId` → `actionUrl` fallback), navigates to `/workshops/[id]` when permitted/cached, shows inline notice when offline without cache, and ignores navigation safely for non-workshop events.
- **AC-005 (`FR-007`):** SSE handlers update badge/state correctly for `notification.new` and `notification.read` (`all: false` & `all: true`), ignore malformed events, and reload REST baseline on reconnect.
- **AC-006 (`BR-004`, `BR-006`):** Error mapper maps `0`, `400`, `401`, `403`, `404`, `422`, `429` (`Retry-After`), `500`, `503` to localized copy without masking errors as empty inbox; failed mark-read does not falsely persist `isRead = true`.
- **AC-007 (`FR-008`):** `NotificationsScreen` renders `initial`/`loading`/`empty`/`error`/`offline`/`permission`/`success` states, `All`/`Unread` filter, EN/VI parity, `tabular-nums`, and accessible roles/labels; tab badge hides at `0` and caps at `99+`.
- **AC-008 (Checks & Boundaries):** `npm run format:check`, `npm run lint`, `npm run typecheck`, and `npm test` all pass with zero errors.

### Physical-Device Verification Checklist (Expo Go SDK 58)

- **DEV-001 (Inbox & Tab Badge):** Sign in as `STAFF` → verify `Notifications` tab badge matches server `unreadCount`; open inbox → verify unread visual cues (`tint` + dot + bold title), timestamps, and pull-to-refresh.
- **DEV-002 (Mark Read / Mark All Read & Pagination):** Tap an unread notification → verify badge decrements and state persists after refresh; tap `Mark all read` → verify badge disappears; scroll/tap `Load more` if > 20 items exist.
- **DEV-003 (Safe Workshop Navigation):** Tap an assigned workshop notification → verify navigation to `/workshops/[id]`; tap an unassigned/non-workshop notification → verify informative inline feedback (no crash).
- **DEV-004 (Offline / Reconnect / SSE):** Toggle airplane mode → verify offline banner, cached items (if `OQ-01` A), disabled `Mark all read`, and blocked uncached workshop tap; reconnect → verify recovery reload and live update when a notification is triggered/read from web.
- **DEV-005 (Light/Dark, EN/VI, Session Expiry):** Check both Light/Dark themes, switch EN ↔ VI, test `401` expiry preserves `mobile_sync_queue`, and verify font scaling up to 130–150% without clipping.

## Approved Decisions (`OQ-01`–`OQ-06`)

All decisions below were approved as **Option A** on 2026-12-26:

- **`OQ-01` (Offline cache storage — SQLite Migration v5 vs In-Memory):**
  - **Option A (Recommended):** Add SQLite Migration v5 (`mobile_notifications` + `mobile_notification_meta`, scoped by `owner_user_id`) matching `mobile_assigned_workshops` and `mobile_attendance_summaries`. _Pro:_ Survives offline kill/relaunch with real `lastSyncedAt` and unread badge. _Con:_ Small schema/migration delta.
  - **Option B:** Use `React Query` in-memory cache only (no SQLite migration). _Pro:_ Zero DB delta. _Con:_ Empty inbox/no badge after offline cold-start.
- **`OQ-02` (SSE connection strategy — Shared Multiplexed Hub vs Dedicated vs Polling):**
  - **Option A (Recommended):** Extract a lightweight shared multiplexed SSE client in `src/shared/transport/` (or `src/bootstrap/`) subscribed by both `attendance` (`attendance.updated`) and `notifications` (`notification.new`, `notification.read`). _Pro:_ Matches backend contract (1 socket per user), respects `streamTier` (`10 / 60s`), zero duplicate streams. _Con:_ Small refactor to `attendanceStreamClient`.
  - **Option B:** Open a separate SSE client inside `src/features/notifications/` only while viewing the inbox. _Pro:_ Zero changes to `attendance`. _Con:_ Two concurrent sockets when monitoring + inbox overlap; risks hitting `streamTier` limit.
  - **Option C:** No SSE for notifications; rely on REST fetch on tab focus + pull-to-refresh + app foreground. _Pro:_ Simplest implementation. _Con:_ No real-time badge sync across web/mobile.
- **`OQ-03` (Handling `notification.new` SSE payload mismatch):**
  - **Option A (Recommended):** Treat `notification.new` as an invalidation trigger — increment/refresh `unread-count` and refetch REST page 1 (coalesced) so all items always conform to the authoritative REST `NotificationItem` schema (`eventKey`, `payload`, `isRead`, `actionUrl`). _Pro:_ Zero schema drift or broken localization. _Con:_ One extra lightweight REST GET per incoming notification.
  - **Option B:** Optimistically prepend a synthetic item mapped from `{ id, title, type, linkUrl, createdAt }` until next refresh. _Pro:_ Instant row appearance. _Con:_ Temporary mismatch with REST `payload` fields.
- **`OQ-04` (Inbox filter & pagination UX):**
  - **Option A (Recommended):** Compact `All` / `Unread` filter chips (`isRead` query param) + `size = 20` with `Load more` button (and/or `onEndReached` infinite scroll) + pull-to-refresh. _Pro:_ Direct match with contract and fast triage on phone. _Con:_ Slightly more list state logic to test.
  - **Option B:** Single `All` list only (no filter chips), `size = 20` + pull-to-refresh. _Pro:_ Simpler UI. _Con:_ Harder for staff to find unread items in a long inbox.
- **`OQ-05` (`eventKey` EN/VI copy & `workshopId` extraction):**
  - **Option A (Recommended):** Provide localized EN/VI title+body templates for core staff events (`STAFF_ASSIGNED_TO_WORKSHOP`, `WORKSHOP_RESCHEDULED`, `WORKSHOP_CANCELLED`, `USER_STATUS_CHANGED`) with a clean generic fallback for unknown `eventKey`; resolve `workshopId` from `payload.workshopId` (UUID check) first, then fallback regex extraction from `actionUrl` (`/workshops/<uuid>`). _Pro:_ Clear UX without crashing on new backend events. _Con:_ Unknown events show generic formatted title/key.
  - **Option B:** Show only `payload.workshopTitle` or raw `eventKey` fallback without per-event templates. _Pro:_ Minimal dictionary entries. _Con:_ Less friendly copy for staff.
- **`OQ-06` (Unread badge refresh lifecycle):**
  - **Option A (Recommended):** Fetch `GET /api/v1/notifications/unread-count` once when entering the authenticated tab shell, on app foreground resume, and on SSE reconnect; keep in sync with inbox/mark-read responses. _Pro:_ Accurate badge on `Workshops`/`Account` tabs without opening `Notifications`. _Con:_ One tiny GET on login/foreground.
  - **Option B:** Fetch unread count only after the user opens the `Notifications` tab. _Pro:_ Zero startup call. _Con:_ Tab badge stays hidden until first manual visit.
