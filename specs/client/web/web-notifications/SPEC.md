# Capability: In-App Notification Inbox

> **Capability:** `web-notifications`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum (`72d1160`)  
> **Approval:** Human approved `SPEC.md` revision 1 and decisions `D-01`–`D-06` on 2026-12-24.

## Actors and Preconditions

`web-notifications` (`WS-20`) implements the cross-role in-app notification inbox and header bell indicator for authenticated users (`STUDENT`, `STAFF`, and `ORGANIZER`).

- **Authenticated User (`STUDENT`, `STAFF`, or `ORGANIZER`):**
  - Sees a notification bell button with an unread badge count in the global header (`Shell.tsx`).
  - Can open a lightweight bell popover to preview the latest notifications, jump to the full `/notifications` inbox, mark an item as read, or mark all as read.
  - Can open `/notifications` to browse their complete notification history with `All` / `Unread` filter tabs, cursor pagination (`Load more`), single-item mark-as-read, bulk mark-all-as-read, and safe navigation to accessible deep-link targets.
- **Anonymous Visitor:** Does not see the notification bell in the header. Navigating directly to `/notifications` redirects through `web-access` (`/login?next=/notifications`) and returns after sign-in.
- **Cross-user isolation:** Users can only view and mark as read notifications that belong to their own account (`403 Forbidden` enforced server-side).

### Entry and Exit Points

- **Entry:**
  - Header bell button (`Shell.tsx`) available on all authenticated pages across `STUDENT`, `STAFF`, and `ORGANIZER`.
  - "View all notifications" link inside the bell popover navigating to `/notifications`.
  - Direct navigation to `/notifications`.
- **Exit:**
  - Clicking a notification item with a valid, role-accessible `actionUrl` / target marks it as read (if unread) and navigates safely to the target route (or opens nothing/no-op if no target exists).
  - Standard shell navigation (discover, tickets, staff portal, organizer workspace, account settings, sign out).

### Consumed Prerequisites

| Producer Capability       | Consumed Output                                                                             | Approved Revision / Evidence                                                |
| ------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `web-access`              | Session restoration, auth guard for `/notifications`, `?next=` redirect, `Shell.tsx` header | `SPEC.md` rev 1, accepted MOCK `72d1160`, accepted INTEGRATION (2026-12-15) |
| `web-ticket-wallet`       | Safe student ticket target routes (`/tickets`, `/tickets/:id`)                              | Accepted INTEGRATION (2026-12-18)                                           |
| `web-workshop-publishing` | Safe organizer workshop target routes (`/organizer/workshops`, `/organizer/workshops/:id`)  | Accepted INTEGRATION (2026-12-23)                                           |
| `web-staff-workshops`     | Safe staff workshop target routes (`/staff/workshops`, `/staff/workshops/:id`)              | Accepted INTEGRATION (2026-12-24)                                           |

### Reference Sources

| Source                                                                                                                                                       | Concern                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| [Product Overview](../../../../docs/product-overview.md) and [Product Features](../../../../docs/product-features.md)                                        | In-app notification inbox scope (`in-app-notification-management`)                              |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                      | `WS-20`, `notifications` source ownership, hard prerequisites                                   |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                    | Visual baseline, `WEB-UI-001`–`007`, `010`, `012`, `013`, responsive rules                      |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                      | `src/features/notifications/` boundaries, `src/app/` route composition, Tailwind conventions    |
| [In-App Notification Contract](../../../../contracts/http/features/in-app-notification-management.md)                                                        | Approved 4 REST endpoints under `/api/v1/notifications`, keyset cursor, SSE `notification.read` |
| [NotificationController.java](../../../../apps/backend/src/main/java/com/unihub/workshop/notifications/presentation/controllers/NotificationController.java) | Verified live controller for `unread-count`, list, `/{id}/read`, `/read-all`                    |
| [RealtimeEventType.java](../../../../apps/backend/src/main/java/com/unihub/workshop/shared/realtime/api/RealtimeEventType.java)                              | Verified event catalog defines `notification.new` and `notification.read`                       |
| [sse.ts](../../../../apps/web/src/shared/transport/sse.ts)                                                                                                   | Existing shared multiplexed SSE hub for live updates across route transitions                   |
| [Shell.tsx](../../../../apps/web/src/app/layouts/Shell.tsx)                                                                                                  | Global header `header-actions` container where the bell button and popover mount                |

### Decision Record (Confirm or Adjust Before Planning)

| ID   | Proposed Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Status    | Gap Resolved |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------ |
| D-01 | **Direct integration mode:** Build directly with React + Tailwind CSS v4 against the live `/api/v1/notifications` API (`INTEGRATION` mode). Skip deterministic mock build and plain HTML prototype stages.                                                                                                                                                                                                                                                                                                                          | Confirmed | User request |
| D-02 | **Dual surface UI (Header bell popover + `/notifications` page):** Place a bell icon button with unread badge (`99+` cap) in `Shell.tsx` `header-actions` for all authenticated roles. Clicking opens an accessible popover showing the 5 latest notifications, quick mark-read / mark-all-read, and a link to `/notifications` (full page with `All` / `Unread` tabs and keyset **Load more**).                                                                                                                                    | Confirmed | Gap #3       |
| D-03 | **Realtime sync via existing SSE hub (`notification.read` + `notification.new`):** Subscribe to the shared multiplexed SSE hub (`src/shared/transport/sse.ts`) while authenticated to handle `notification.read` (sync unread badge and read state across tabs) and `notification.new` (refresh unread count / prepend or show subtle refresh cue). Keep HTTP polling/refetch on bell open and focus as a resilient fallback when SSE disconnects.                                                                                  | Confirmed | Gap #1       |
| D-04 | **Client-side `eventKey` → localized copy mapper:** Because the backend returns `eventKey` + dynamic `payload` (no pre-rendered `title`/`body`), map known `eventKey` values (`WORKSHOP_REGISTERED`, `WORKSHOP_RESCHEDULED`, `WORKSHOP_CANCELED`, `REGISTRATION_CANCELED`, `STAFF_ASSIGNED_TO_WORKSHOP`, `STAFF_REVOKED_FROM_WORKSHOP`, `USER_PROVISIONED`, `USER_STATUS_CHANGED`, `FILE_COMPLETED`, `FILE_REJECTED`) to concise EN/VI titles and summaries using `payload` fields, with a clean generic fallback for unknown keys. | Confirmed | Gap #2       |
| D-05 | **Safe deep-link resolution (`actionUrl`):** Parse `actionUrl` / `payload` safely on the client. Only navigate to allowlisted internal paths matching the current user's role (e.g., `/workshops/:slug`, `/tickets/:id`, `/organizer/workshops/:id`, `/staff/workshops/:id`, `/account/settings`). Never auto-navigate to arbitrary external origins (`http://` / `javascript:`). If an item has no safe target, clicking it still marks it as read without navigating.                                                             | Confirmed | Gap #2       |
| D-06 | **Module ownership & backend policy:** Place client code under `src/features/notifications/` (`model/`, `services/`, `data/http/`, `ui/`, `index.ts`). Update `access.ts` so `/notifications` allows any authenticated role (`STUDENT`, `STAFF`, `ORGANIZER`). No backend changes are required initially; only add backend fixes if live integration reveals missing fields or bugs (e.g. `notification.new` publishing).                                                                                                           | Confirmed | Architecture |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                                                                                                            |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | Provide authenticated route `/notifications` accessible to `STUDENT`, `STAFF`, and `ORGANIZER`. Anonymous visitors redirect to `/login?next=/notifications`.                                                                                                                                                      |
| FR-002 | Render a notification bell icon button in `Shell.tsx` `header-actions` for all authenticated users, displaying the unread count badge from `GET /api/v1/notifications/unread-count` (hidden when `0`, capped visually at `99+`).                                                                                  |
| FR-003 | Clicking the bell opens an accessible popover showing up to `5` latest notifications (`GET /api/v1/notifications?size=5`), unread visual indicator, **Mark all read** button (disabled when `unreadCount === 0`), and **View all** link to `/notifications`. Dismisses on `Escape`, outside click, or navigation. |
| FR-004 | On `/notifications`, provide `All` and `Unread` filter tabs (mapping to omitted `isRead` vs `isRead=false`), display `unreadCount`, and support keyset pagination via **Load more** when `cursor.hasMore` is `true` without duplicate IDs.                                                                        |
| FR-005 | Clicking an unread notification or its **Mark as read** action calls `PATCH /api/v1/notifications/{id}/read`, updates the item's `isRead`/`readAt` state and `unreadCount` monotonically (idempotent).                                                                                                            |
| FR-006 | Clicking **Mark all as read** calls `PATCH /api/v1/notifications/read-all`, marks all visible items as read, and sets `unreadCount` to `0` (in `Unread` tab, refreshes/clears the list gracefully).                                                                                                               |
| FR-007 | Map each notification's `eventKey` + `payload` to localized EN/VI title, concise summary, category icon, and relative/formatted timestamp (`createdAt`). Fall back gracefully for unknown `eventKey` values or missing optional `payload` fields.                                                                 |
| FR-008 | Resolve `actionUrl` safely (`D-05`) per role before navigating. Clicking a notification with a safe target marks it read (if unread) and navigates to that internal route.                                                                                                                                        |
| FR-009 | Subscribe to the shared SSE hub (`src/shared/transport/sse.ts`) for `notification.read` and `notification.new` while authenticated (`D-03`). Sync badge count and read state across open tabs; degrade cleanly to HTTP fetch on disconnect.                                                                       |
| FR-010 | Provide clear states for loading, empty inbox (`No notifications yet`), empty unread filter (`You're all caught up`), `400` bad cursor (reset to page 1), `401` login redirect, `403`/`404` graceful item error, `429`/`500`/offline retry banner (`role="alert"`).                                               |
| FR-011 | Support English (`EN` default) and Vietnamese (`VI`) via `useLocale` and `Intl` date formatting. Support Light and Dark themes with semantic tokens and responsive layout (`320`–`1440 px`).                                                                                                                      |

## Business Rules (BR)

| ID     | Rule                                                                                                                                             | Source                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| BR-001 | Only authenticated users can access `/notifications` and call `/api/v1/notifications*`. Cross-user notifications return `403 Forbidden`.         | Contract §3, `web-access` |
| BR-002 | Read transitions are monotonic (`false` → `true`). Repeated mark-read calls are idempotent and must not throw errors or decrement `unreadCount`. | Contract §5               |
| BR-003 | `unreadCount` always reflects the server's authoritative total unread count, independent of the active `All` / `Unread` filter tab or cursor.    | Contract §3               |
| BR-004 | Keyset pagination cursors are bound to the active `isRead` filter; switching tabs invalidates the previous cursor and reloads from page 1.       | Contract §3               |
| BR-005 | Never render raw HTML from `payload` or navigate to untrusted external URLs (`javascript:`, arbitrary origins).                                  | Security hygiene, `D-05`  |

## User Flow and UI State Matrix

| Scenario | Screen / Entry                                      | Expected Behavior                                                                                                                                     | Rule References       |
| -------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| WN-01    | Authenticated user loads any page                   | Bell icon renders in `Shell.tsx` and fetches `unread-count`; badge shows count when `> 0` (`99+` cap).                                                | WEB-UI-001/002/004    |
| WN-02    | User opens bell popover                             | Fetches latest 5 items, displays unread dots, localized copy, timestamp, **Mark all read**, and **View all**. Closes on `Escape` / outside click.     | WEB-UI-004/005/006    |
| WN-03    | User opens `/notifications` and switches tabs       | Loads `All` or `Unread` with cursor reset; shows loading state, items list, or tailored empty state.                                                  | WEB-UI-005/006        |
| WN-04    | User clicks **Load more**                           | Appends next cursor page without duplicate IDs; disables button during fetch.                                                                         | WEB-UI-005            |
| WN-05    | User marks one item or all items read               | Calls `PATCH`, updates item visual state and header badge immediately; `Unread` tab updates appropriately.                                            | WEB-UI-005            |
| WN-06    | User clicks notification with safe internal target  | Marks as read (if unread) and navigates to allowed internal route; unsafe/missing URL does not navigate.                                              | WEB-UI-005, BR-005    |
| WN-07    | Another tab emits SSE `notification.read` / `.new`  | Badge and list state sync automatically without full page reload; SSE disconnect degrades to HTTP refresh.                                            | WEB-UI-005, `D-03`    |
| WN-08    | Errors (`400`, `401`, `403`, `429`, `500`, offline) | `400` resets cursor; `401` redirects to `/login?next=...`; recoverable errors show `role="alert"` with **Retry**. EN/VI, Light/Dark, `320`–`1440 px`. | WEB-UI-001/003/005/12 |

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                           | Coverage                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| AC-001 | Given an authenticated user, when the header renders, then the bell icon and authoritative unread badge (`0` hidden, `>99` as `99+`) display.                 | FR-002, WN-01 · Unit/component     |
| AC-002 | Given the bell popover is opened, then up to 5 latest items load, `Escape`/outside click dismisses it, and **View all** navigates to `/notifications`.        | FR-003, WN-02 · Unit/component     |
| AC-003 | Given `/notifications`, when switching `All` / `Unread` tabs or clicking **Load more**, then cursors reset on tab change and next pages append without dupes. | FR-004, WN-03/04 · Unit/component  |
| AC-004 | Given unread notifications, when marking one or all read, then `PATCH` is called, items update, and the header badge stays in sync.                           | FR-005/006, WN-05 · Unit/component |
| AC-005 | Given any known or unknown `eventKey` and `actionUrl`, then safe localized EN/VI copy renders and only allowlisted internal routes navigate.                  | FR-007/008, WN-06 · Unit/component |
| AC-006 | Given SSE `notification.read` or `notification.new`, then badge and list state sync cleanly without reload; disconnected SSE does not break HTTP flows.       | FR-009, WN-07 · Unit/component     |
| AC-007 | Given empty, error (`400`/`401`/`403`/`429`/`500`/offline), EN/VI, Light/Dark, or `320`–`1440 px` viewport, then UI responds cleanly with zero overflow.      | FR-010/011, WN-08 · Visual/manual  |

## Out of Scope and Dependencies

- **Out of Scope:** Email/push notification preferences, deleting/archiving notifications, admin broadcast composer, deterministic mock build, and plain HTML prototype.
- **Next Step:** After human confirms `SPEC.md` revision 1 and decisions `D-01`–`D-06`, proceed to `specs/client/web/web-notifications/tasks.md` (plan).
