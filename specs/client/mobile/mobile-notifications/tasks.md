# Task Plan: Staff Notification Inbox (`mobile-notifications`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `COMPLETED` (2026-12-26 — `T-01`–`T-06` implemented, SQLite transaction fix & UI polish verified, and accepted on Expo Go)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [in-app-notification-management.md](../../../../contracts/http/features/in-app-notification-management.md) (`APPROVED`), [real-time-event-streaming-hub.md](../../../../contracts/http/features/real-time-event-streaming-hub.md) (`APPROVED`)<br>
> **Hard Prerequisites:** `mobile-access` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #76), `mobile-assigned-workshops` (`DONE` / `VERIFIED` / `ACCEPTED`)

## Dependency Order

- **Phase A — Models, Formatters, Error Mapper, HTTP Adapter & Shared SSE Hub (TDD):** `T-01` → `T-02`.
- **Phase B — SQLite Notification Cache (Migration v5) & Bootstrap Wiring:** `T-03`.
- **Phase C — Unread Badge & Inbox Hooks, UI (`MS-08`) & Route/Tab Integration:** `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run format:check` and `npm run verify` (`lint` + `typecheck` + `test`).

## Phase A — Models, Formatters, Error Mapper, HTTP Adapter & Shared SSE Hub (TDD)

- [x] **T-01: Notification types, `eventKey` formatter, `workshopId` extractor, RFC 7807 error mapper & EN/VI copy**
  - **Depends on:** None
  - **Goal:** Define pure client models (`NotificationItem`, `NotificationsPage`, `NotificationFilter`, `NotificationReadResult`, `MarkAllReadResult`, `NotificationNewEvent`, `NotificationReadEvent`), helper that formats localized title/body for core staff `eventKey` values with safe fallback and extracts `workshopId` (`payload.workshopId` → `actionUrl` regex fallback per `OQ-05`), RFC 7807 error mapper (`0`, `400`, `401`, `403`, `404`, `422`, `429`, `500`, `503`), and full EN/VI dictionary entries.
  - **File scope:**
    - `apps/mobile/src/features/notifications/model/notificationTypes.ts`
    - `apps/mobile/src/features/notifications/model/notificationFormatter.ts`
    - `apps/mobile/src/features/notifications/model/notificationFormatter.test.ts`
    - `apps/mobile/src/features/notifications/model/notificationErrorMapper.ts`
    - `apps/mobile/src/features/notifications/model/notificationErrorMapper.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - `resolveNotificationWorkshopId` extracts valid UUID from `payload.workshopId` first, falls back to `/workshops/<uuid>` in `actionUrl`, and returns `null` for non-workshop/malformed values.
    - Formatter handles `STAFF_ASSIGNED_TO_WORKSHOP`, `WORKSHOP_RESCHEDULED`, `WORKSHOP_CANCELLED`, `USER_STATUS_CHANGED`, and unknown `eventKey` without leaking raw JSON or `idempotencyKey` (`BR-007`).
    - Error mapper maps `0`, `400`, `401`, `403`, `404`, `422`, `429` (`retryAfterSeconds`), `500`, and `503` (`retryAfterSeconds`) to localized keys and recovery flags (`BR-004`, `BR-006`).
    - EN/VI translation key parity covers inbox header, `Mark all read`, filter chips (`All`/`Unread`), empty/offline/error/permission copy, event templates, and accessibility labels.
  - **AC covered:** `AC-004`, `AC-006`, `AC-007`.
  - **Device check:** `DEV-003`, `DEV-005`.

- [x] **T-02: Shared multiplexed SSE hub (`shared/transport/`) & `notificationsHttpAdapter`**
  - **Depends on:** `T-01`
  - **Goal:** Extract a reusable multiplexed SSE client into `src/shared/transport/sseStreamClient.ts` (`OQ-02` Option A — single authenticated `GET /api/v1/stream/events` socket per user with `Authorization: Bearer <jwt>`, never query param) and refactor `attendanceStreamClient` to consume it with zero behavior regression. Implement `notificationsHttpAdapter` for all 4 REST endpoints with `zod` validation respecting `@JsonInclude(NON_NULL)`.
  - **File scope:**
    - `apps/mobile/src/shared/transport/sseStreamClient.ts`
    - `apps/mobile/src/shared/transport/sseStreamClient.test.ts`
    - `apps/mobile/src/shared/transport/index.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceStreamClient.ts`
    - `apps/mobile/src/features/attendance/data/http/attendanceStreamClient.test.ts`
    - `apps/mobile/src/features/notifications/services/notificationsService.ts`
    - `apps/mobile/src/features/notifications/data/http/notificationsHttpAdapter.ts`
    - `apps/mobile/src/features/notifications/data/http/notificationsHttpAdapter.test.ts`
    - `apps/mobile/src/features/notifications/data/http/index.ts`
  - **Test-first:**
    - `sseStreamClient` opens one underlying `EventSource` for multiple listeners (`attendance.updated`, `notification.new`, `notification.read`), attaches `Authorization: Bearer <jwt>`, tracks `connecting`/`connected`/`reconnecting`/`error`, tears down cleanly on `401`/`403` or last unsubscribe, and passes existing `attendanceStreamClient` tests.
    - `notificationsHttpAdapter` calls `GET /api/v1/notifications` (with `cursor`, `size`, `isRead`), `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/{id}/read`, and `PATCH /api/v1/notifications/read-all`; validates omitted `readAt`, `actionUrl`, `cursor.nextCursor` cleanly; rejects malformed envelopes; propagates `ApiError` unchanged.
  - **AC covered:** `AC-001`, `AC-005`.
  - **Device check:** `DEV-004` (verify single SSE socket delivers both attendance & notification events on Expo Go SDK 58).

## Phase B — SQLite Notification Cache (Migration v5) & Bootstrap Wiring

- [x] **T-03: Add `mobile_notifications` & `mobile_notification_meta` (Migration v5) and wire bootstrap**
  - **Depends on:** `T-01`, `T-02`
  - **Goal:** Implement Migration v5 (`OQ-01` Option A) storing cached notifications and server-authoritative `unread_count` per `owner_user_id`, update `database-schema.md` + `databaseMigrations.ts`, and inject `notificationsService`, `notificationsLocalStore`, and the shared SSE hub into `createAppServices` / `NotificationsProvider` / `AppProviders`.
  - **File scope:**
    - `docs/client/mobile/database-schema.md` (document Migration v5)
    - `apps/mobile/src/features/notifications/data/local/notificationsSchema.ts`
    - `apps/mobile/src/features/notifications/data/local/notificationsLocalStore.ts`
    - `apps/mobile/src/features/notifications/data/local/notificationsLocalStore.test.ts`
    - `apps/mobile/src/features/notifications/data/local/index.ts`
    - `apps/mobile/src/features/notifications/services/NotificationsProvider.tsx`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.ts`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.test.ts`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
  - **Test-first:**
    - Migration v5 creates `mobile_notifications` (PK `(owner_user_id, id)`, index `(owner_user_id, created_at DESC, id DESC)`) and `mobile_notification_meta` (PK `owner_user_id`) without touching v1–v4 tables.
    - `notificationsLocalStore` round-trips items + nullable `read_at`/`action_url` + `unreadCount` + `lastSyncedAt`, filters `all`/`unread`, updates single/all read states, and isolates strictly by `owner_user_id` (`BR-001`).
  - **AC covered:** `AC-003`, `AC-008`.
  - **Device check:** `DEV-004` (offline cold-start retains cached inbox & badge).

## Phase C — Unread Badge & Inbox Hooks, UI (`MS-08`) & Route/Tab Integration

- [x] **T-04: `useNotificationsUnreadCount` & `useNotificationsInbox` hooks**
  - **Depends on:** `T-02`, `T-03`
  - **Goal:** Build hooks orchestrating badge count lifecycle (`OQ-06`: auth shell mount, foreground resume, SSE reconnect, `notification.new` coalesced invalidation per `OQ-03`, `notification.read` multi-device sync) and inbox lifecycle (SQLite hydration, cursor pagination, `All`/`Unread` filter reset, single retry on `400` invalid cursor, idempotent `markRead` / `markAllRead`, offline guards, `Retry-After` handling).
  - **File scope:**
    - `apps/mobile/src/features/notifications/services/useNotificationsUnreadCount.ts`
    - `apps/mobile/src/features/notifications/services/useNotificationsUnreadCount.test.tsx`
    - `apps/mobile/src/features/notifications/services/useNotificationsInbox.ts`
    - `apps/mobile/src/features/notifications/services/useNotificationsInbox.test.tsx`
    - `apps/mobile/src/features/notifications/index.ts`
  - **Test-first (RNTL v14):**
    - Unread count hook fetches on authenticated mount, refreshes on `AppState` foreground resume and SSE reconnect, coalesces `notification.new` into REST refetch (`OQ-03`), updates directly on `notification.read` (`all: false` & `all: true`), and resets cleanly when `ownerUserId` changes/logs out.
    - Inbox hook hydrates cache immediately, appends cursor pages without duplicate IDs, resets cursor on filter switch/refresh, auto-recovers once from `400` invalid cursor, skips `markRead` when already read, handles `updatedCount = 0` on `markAllRead`, and never flips `isRead = true` when offline or request fails (`BR-004`).
  - **AC covered:** `AC-002`, `AC-003`, `AC-005`, `AC-006`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-004`.

- [x] **T-05: `NotificationsInboxScreen` & reusable row/filter UI (`MS-08`)**
  - **Depends on:** `T-04`
  - **Goal:** Implement `MS-08` UI per `ui-design.md` (`MOB-UI-001`, `MOB-UI-004`, `MOB-UI-005`, `MOB-UI-006`, `MOB-UI-009`, `MOB-UI-010`, `MOB-UI-012`): header with `Mark all read`, `All`/`Unread` filter chips (`OQ-04`), offline/stale banner, `FlatList` with pull-to-refresh + `Load more`, unread visual cues (`tint` + `brand` dot + `bodyStrong`), and inline feedback for unassigned/offline workshop taps.
  - **File scope:**
    - `apps/mobile/src/features/notifications/ui/NotificationRow.tsx`
    - `apps/mobile/src/features/notifications/ui/NotificationFilterChips.tsx`
    - `apps/mobile/src/features/notifications/screens/NotificationsInboxScreen.tsx`
    - `apps/mobile/src/features/notifications/screens/NotificationsInboxScreen.test.tsx`
    - `apps/mobile/src/features/notifications/index.ts`
  - **Test-first (RNTL v14):**
    - Renders `initial`/`loading`, `empty` (all vs unread + `Clear filter`), `error` (`Retry-After` + `Retry`), `offline` (cached banner + disabled `Mark all read`), `permission` (unassigned notice), `session-expiry`, and `success` states.
    - Distinguishes unread vs read rows semantically (`accessibilityState`, dot, title weight), displays `tabular-nums` timestamps, handles EN/VI parity, and enforces ≥ 44dp touch targets.
    - Triggers `onNotificationPress` with resolved `workshopId` (or `null` for non-workshop items).
  - **AC covered:** `AC-004`, `AC-007`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-003`, `DEV-005`.

- [x] **T-06: Wire `src/app/(tabs)/notifications.tsx` & tab badge in `src/app/(tabs)/_layout.tsx`, then verify**
  - **Depends on:** `T-04`, `T-05`
  - **Goal:** Replace the placeholder route with `NotificationsInboxScreen`, wire safe workshop navigation checking `workshopsLocalStore.getCachedById` (when offline) and `/workshops/[id]` (when online/permitted), attach the live `tabBarBadge` (`undefined` when `0`, `"99+"` when `> 99`) in `TabsLayout`, keep ESLint import boundaries clean, and run full verification.
  - **File scope:**
    - `apps/mobile/src/app/(tabs)/notifications.tsx`
    - `apps/mobile/src/app/(tabs)/_layout.tsx`
  - **Test-first / Verification:**
    - Verify `src/app/` contains routing/composition only with no forbidden imports.
    - Run from `apps/mobile/`: `npm run format:check` and `npm run verify` (`lint` + `typecheck` + `test`).
  - **AC covered:** `AC-001`–`AC-008`.
  - **Device check:** `DEV-001`–`DEV-005` (Expo Go SDK 58 live check: tab badge on login/foreground, inbox read cues & pull-to-refresh, mark read / mark all read / `Load more`, safe workshop & non-workshop tap, airplane-mode offline cache & SSE reconnect sync with web, `401` expiry preserving `mobile_sync_queue`, Light/Dark, EN/VI, font scale).

## Verification Matrix

| Requirement / Scenario                                        | Automated (Jest + RNTL v14) | Physical Device (Expo Go)       | Human Review       |
| ------------------------------------------------------------- | --------------------------- | ------------------------------- | ------------------ |
| `AC-001` REST adapters (4 endpoints) & `zod` non-null schema  | `T-02`                      | `DEV-001`, `DEV-002`            | Contract alignment |
| `AC-002` Cursor pagination, `All`/`Unread` filter & `400` fix | `T-04`, `T-05`              | `DEV-002`                       | UX behavior        |
| `AC-003` SQLite v5 cache & idempotent mark-read / read-all    | `T-03`, `T-04`              | `DEV-002`, `DEV-004` cold-start | Durability/honesty |
| `AC-004` Safe workshop navigation & `eventKey` formatter      | `T-01`, `T-05`, `T-06`      | `DEV-003`                       | Navigation safety  |
| `AC-005` Shared multiplexed SSE hub (`notification.*` events) | `T-02`, `T-04`              | `DEV-004` SSE & reconnect       | Real-time sync     |
| `AC-006` RFC 7807 error mapping & `Retry-After`               | `T-01`, `T-04`              | `DEV-004`, `DEV-005`            | Error recovery     |
| `AC-007` `MS-08` states, tab badge, EN/VI & Light/Dark        | `T-01`, `T-05`, `T-06`      | `DEV-001`, `DEV-005`            | Visual sign-off    |
| `AC-008` Bootstrap wiring & ESLint import boundaries          | `T-03`, `T-06`              | `DEV-004`                       | Architecture check |
