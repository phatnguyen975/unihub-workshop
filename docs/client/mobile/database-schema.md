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
