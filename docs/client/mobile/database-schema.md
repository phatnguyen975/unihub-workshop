# Mobile Persistence Design

These tables live only in the React Native mobile app's local SQLite database and are not part of the PostgreSQL backend.

## Table: `mobile_assigned_workshops`

**Table Description & UX Context:** Caches the workshops assigned to each authenticated `STAFF` user so they can browse and select an event while offline without leaking data across accounts.

**Schema Definition Table (Migration v1):**

| Column Name       | Data Type | Constraints                         | Description/UX Logic                                |
| :---------------- | :-------- | :---------------------------------- | :-------------------------------------------------- |
| id                | TEXT      | PK (with `owner_user_id`), NOT NULL | Workshop identifier (UUIDv4 as text).               |
| owner_user_id     | TEXT      | PK (with `id`), NOT NULL            | Authenticated `STAFF` user ID for cache isolation.  |
| title             | TEXT      | NOT NULL                            | Workshop title for offline selection.               |
| slug              | TEXT      | NOT NULL DEFAULT ''                 | Workshop slug for offline keyword search.           |
| description       | TEXT      | NULL                                | Optional workshop description.                      |
| cover_image_url   | TEXT      | NULL                                | Optional cover image URL.                           |
| location          | TEXT      | NOT NULL                            | Location display string.                            |
| starts_at         | TEXT      | NOT NULL                            | Start time in ISO8601 UTC format.                   |
| ends_at           | TEXT      | NOT NULL                            | End time in ISO8601 UTC format.                     |
| timezone          | TEXT      | NULL                                | Optional IANA timezone (e.g. `Asia/Ho_Chi_Minh`).   |
| status            | TEXT      | NOT NULL                            | Lifecycle status: `PUBLISHED` or `COMPLETED`.       |
| organization_name | TEXT      | NOT NULL                            | Organizing entity name.                             |
| assigned_at       | TEXT      | NOT NULL                            | Assignment timestamp in ISO8601 UTC format.         |
| last_synced_at    | TEXT      | NOT NULL                            | Last successful cache sync timestamp (ISO8601 UTC). |

**Index:** `idx_assigned_workshops_owner_starts` on `(owner_user_id, starts_at ASC, id ASC)`.

## Table: `mobile_public_keys`

**Table Description & UX Context:** Stores the backend's asymmetric public keys to verify student QR codes offline (Zero-Trust).

**Schema Definition Table:**

| Column Name    | Data Type | Constraints  | Description/UX Logic                  |
| :------------- | :-------- | :----------- | :------------------------------------ |
| key_id         | TEXT      | PK, NOT NULL | Key identifier used for rotation.     |
| public_key_pem | TEXT      | NOT NULL     | PEM-encoded public key material.      |
| issued_at      | TEXT      | NOT NULL     | Issuance timestamp in ISO8601 format. |

## Table: `mobile_sync_queue`

**Table Description & UX Context:** Offline queue for attendance scans; records are stored immediately upon scan and synced in bulk when connectivity returns, isolated per authenticated `STAFF` user (`OQ-02` in `mobile-ticket-capture`).

**Schema Definition Table (Migration v3):**

| Column Name     | Data Type | Constraints  | Description/UX Logic                                                          |
| :-------------- | :-------- | :----------- | :---------------------------------------------------------------------------- |
| sync_id         | TEXT      | PK, NOT NULL | UUIDv4 generated on device.                                                   |
| owner_user_id   | TEXT      | NOT NULL     | Authenticated `STAFF` user ID for account isolation.                          |
| workshop_id     | TEXT      | NOT NULL     | Workshop identifier from QR context.                                          |
| registration_id | TEXT      | NOT NULL     | Registration identifier extracted from QR.                                    |
| scanned_at      | TEXT      | NOT NULL     | Scan timestamp in ISO8601 format.                                             |
| sync_status     | TEXT      | NOT NULL     | Sync state: `PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`. |

**Constraint:** `UNIQUE (owner_user_id, workshop_id, registration_id)` to prevent duplicate local captures atomically.

**Index:** `idx_sync_queue_owner_workshop_status` on `(owner_user_id, workshop_id, sync_status)`.

## Table: `mobile_attendance_summaries`

**Table Description & UX Context:** Caches the last successfully fetched REST attendance summary per `(owner_user_id, workshop_id)` so `MS-07` can display `Offline — Showing last synced data` with its real timestamp after an app kill/relaunch while offline (`OQ-02` in `mobile-attendance-monitoring`).

**Schema Definition Table (Migration v4):**

| Column Name         | Data Type | Constraints                                   | Description/UX Logic                                        |
| :------------------ | :-------- | :-------------------------------------------- | :---------------------------------------------------------- |
| owner_user_id       | TEXT      | PK (with `workshop_id`), NOT NULL             | Authenticated `STAFF` user ID for cache isolation.          |
| workshop_id         | TEXT      | PK (with `owner_user_id`), NOT NULL           | Workshop identifier (UUIDv4 as text).                       |
| capacity            | INTEGER   | NOT NULL                                      | Configured capacity from Primary workshop context.          |
| confirmed_count     | INTEGER   | NOT NULL                                      | Replica count of `CONFIRMED` registrations.                 |
| checked_in_count    | INTEGER   | NOT NULL                                      | Replica count of `VALID` attendance records.                |
| check_in_percentage | REAL      | NOT NULL                                      | Server-calculated check-in percentage (no upper clamp).     |
| recent_scans_json   | TEXT      | NOT NULL                                      | JSON array of up to 10 `RecentScan` preview items.          |
| fetched_at          | TEXT      | NOT NULL                                      | Client UTC ISO-8601 timestamp when summary was fetched.     |

## Table: `mobile_notifications`

**Table Description & UX Context:** Caches the staff notification inbox per `owner_user_id` so `MS-08` can show cached items and unread state after an app kill/relaunch while offline (`OQ-01` in `mobile-notifications`).

**Schema Definition Table (Migration v5):**

| Column Name    | Data Type | Constraints                         | Description/UX Logic                                |
| :------------- | :-------- | :---------------------------------- | :-------------------------------------------------- |
| id             | TEXT      | PK (with `owner_user_id`), NOT NULL | Notification identifier (UUIDv4 as text).           |
| owner_user_id  | TEXT      | PK (with `id`), NOT NULL            | Authenticated `STAFF` user ID for cache isolation.  |
| event_key      | TEXT      | NOT NULL                            | Business event key (e.g. `WORKSHOP_RESCHEDULED`).   |
| payload_json   | TEXT      | NOT NULL                            | Serialized event payload JSON (no `idempotencyKey`).|
| is_read        | INTEGER   | NOT NULL DEFAULT 0                  | `0` = unread, `1` = read.                           |
| read_at        | TEXT      | NULL                                | Server read timestamp in ISO-8601 UTC when read.    |
| action_url     | TEXT      | NULL                                | Optional deep-link URL.                             |
| created_at     | TEXT      | NOT NULL                            | Notification creation timestamp in ISO-8601 UTC.    |
| last_synced_at | TEXT      | NOT NULL                            | Last successful cache sync timestamp (ISO-8601 UTC).|

**Index:** `idx_mobile_notifications_owner_created` on `(owner_user_id, created_at DESC, id DESC)`.

## Table: `mobile_notification_meta`

**Table Description & UX Context:** Stores the server-authoritative total `unread_count` per `owner_user_id` so the `Notifications` tab badge displays accurately while offline (`OQ-01` in `mobile-notifications`).

**Schema Definition Table (Migration v5):**

| Column Name    | Data Type | Constraints  | Description/UX Logic                                 |
| :------------- | :-------- | :----------- | :--------------------------------------------------- |
| owner_user_id  | TEXT      | PK, NOT NULL | Authenticated `STAFF` user ID for cache isolation.   |
| unread_count   | INTEGER   | NOT NULL     | Server-authoritative unread notification count (`≥0`).|
| last_synced_at | TEXT      | NOT NULL     | Last successful sync timestamp (ISO-8601 UTC).       |
