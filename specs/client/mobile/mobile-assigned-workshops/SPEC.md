# Capability: Assigned Workshop Selection (`mobile-assigned-workshops`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-05` (all Option A) on 2026-12-25.<br>
> **Mode:** Direct `INTEGRATION` (HTTP adapters against approved contract + durable `expo-sqlite` local cache; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contract:** [mobile-offline-checkin.md](../../../../contracts/http/features/mobile-offline-checkin.md) (`APPROVED`)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (`mobile_assigned_workshops` extended per `OQ-01`)<br>
> **Hard Prerequisite:** `mobile-access` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #76)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-assigned-workshops` (Logical Screen: `MS-03`, Journeys: `MJ-01`, `MJ-02`, `MJ-06`).
- **Source Owner:** `features/workshops` (plus minimal reusable `src/shared/platform/` SQLite & network primitives and `src/app/` routes).
- **Primary Actor:** Authenticated Check-in `STAFF` only.
- **Included (this branch also bundles minor `mobile-access` optimizations):**
  - Assigned workshop list with keyset cursor pagination, search (`q`), status/date filter chips, pull-to-refresh, and offline SQLite cache.
  - Assigned workshop detail / workspace entry screen showing schedule (`timezone`), location, capacity, speakers, and placeholder segments for `Overview & Prep`, `Queue`, and `Status`.
  - Scoped `mobile-access` polish tasks (`MA-FX-01`–`MA-FX-06`) executed first on the same branch (without changing `mobile-access` status in `feature-delivery.md`).
- **Out of Scope:** Downloading RSA public keys / offline readiness checks (`mobile-offline-preparation`), camera/QR scanning (`mobile-ticket-capture`), sync queue replay (`mobile-attendance-sync`), attendance counters/SSE (`mobile-attendance-monitoring`), organizer admin assignment APIs (`/api/v1/admin/workshops/...`), and public catalog browsing (`/api/v1/workshops`).
- **Auth UX vs Provider Enforcement:** Mobile filters and cache scoping protect UX and multi-account hygiene; backend JWT verification and `STAFF` assignment lookup remain authoritative.

## Goals

1. Let authenticated `STAFF` quickly find, filter, inspect, and select workshops they are assigned to — online or from a durable, account-scoped SQLite cache when offline.
2. Clearly communicate offline/stale cache state with the last successful sync timestamp (`lastSyncedAt`) and handle revoked/missing assignments (`404`) gracefully without crashing.
3. Establish the Selected Workshop workspace navigation container (`Overview & Prep`, `Queue`, `Status` per `ui-design.md`) ready for `mobile-offline-preparation` and downstream capabilities.
4. Land the reusable `expo-sqlite` database runner and `expo-network` connectivity observer in `src/shared/platform/` once, cleanly separated from feature queries.

## Functional Requirements (FR)

- **FR-001 (Assigned Workshop List):** Fetch assigned workshops via `GET /api/v1/workshops/assigned` with keyset cursor pagination (`size = 20`). Sort order is server-defined (`startsAt ASC, id ASC`). Support infinite scroll (`onEndReached`) when `cursor.hasMore === true` and pull-to-refresh.
- **FR-002 (Search & Filter Chips):** Provide a debounced search bar (`q`, trimmed, max 200 chars; empty treated as absent) and compact filter chips: `Upcoming` (default: `status=PUBLISHED` & `from=<startOfTodayISO>`), `Today` (`status=PUBLISHED`, `from`/`to` local day bounds), `Published` (`status=PUBLISHED`), `Completed` (`status=COMPLETED`), and `All` (no status/date filter). Changing any filter or search keyword resets `cursor` to `null`. (`OQ-03` = A.)
- **FR-003 (Durable Offline Cache):** Persist fetched assigned workshops into local SQLite (`mobile_assigned_workshops`) scoped by `owner_user_id` (`state.user.id`). When fetching the **unfiltered first page** (`All` with no `q`, or full sync of `PUBLISHED`+`COMPLETED` without `q`), replace that user's cached snapshot atomically inside a transaction and update `lastSyncedAt`. Filtered/searched requests MUST NOT wipe the user's cached snapshot. (`OQ-02` = A.)
- **FR-004 (Offline Fallback & Staleness):** On network failure (`isNetworkError: true`) or `503 Service Unavailable`, load cached workshops for the active `owner_user_id` from SQLite (applying local keyword/status/date filtering in memory or SQL) and display a persistent warning banner with `lastSyncedAt`. If the cache is empty, render an actionable offline/empty state with manual `Retry`.
- **FR-005 (Assigned Workshop Detail & Workspace Entry):** Selecting a workshop opens the pushed Workshop Check-in Workspace screen (`/(workshops)/[id]` or `src/app/workshops/[id].tsx`). Immediately render cached summary data if available while calling `GET /api/v1/workshops/assigned/{workshopId}` to hydrate `capacity`, `timezone`, full `description`, and `speakers[]`. Present 3 segmented sub-views per `ui-design.md`: `Overview & Prep` (renders full workshop detail + readiness placeholder for `mobile-offline-preparation`), `Queue` (placeholder), and `Status` (placeholder). (`OQ-04` = A.)
- **FR-006 (Assignment Loss / `404` Recovery):** When detail returns `404 Not Found` (workshop unassigned, missing, `DRAFT`, or `CANCELED`), remove that row from the current user's `mobile_assigned_workshops` cache (without touching `mobile_sync_queue`), display a clear access-loss/unavailable state, and offer a `Back to Workshops` action that refreshes the list.
- **FR-007 (Account Isolation):** All SQLite reads and snapshot replacements filter strictly by `owner_user_id = currentStaffUserId`. Switching accounts on the same device MUST never expose another staff member's cached workshops.
- **FR-008 (Bilingual & Theme Support):** Render all `MS-03` labels, filter chips, empty/error/offline states, date/time formatting (using workshop `timezone` when provided, falling back to device timezone), and workspace tabs in EN (default) and VI (`MOB-UI-006`). Support System, Light, and Dark themes using semantic tokens only (`MOB-UI-001`, `MOB-UI-005`).

## Business Rules (BR)

- **BR-001 (Staff-Only Access):** Only `user.role === "STAFF"` may invoke `/api/v1/workshops/assigned*`. A `403` indicates role mismatch and displays a clear forbidden state.
- **BR-002 (Query Constraints):** `size` in `[1, 100]` (app uses `20`), `q` max 200 chars, `status` strictly `PUBLISHED` or `COMPLETED` (never send `CANCELED`), `from <= to` in ISO-8601 UTC (`Z`).
- **BR-003 (Cursor Filter Binding):** Never reuse a `nextCursor` across different `(q, status, from, to)` combinations. If the server returns `400` for cursor mismatch/malformed cursor, discard the cursor and reload page 1 cleanly once.
- **BR-004 (Cache Integrity):** Never delete or mutate `mobile_sync_queue` or `mobile_public_keys` when refreshing or clearing `mobile_assigned_workshops`.
- **BR-005 (Offline Honesty):** Cached workshop rows never display as "Ready Offline" until `mobile-offline-preparation` actually verifies keys/data. During `mobile-assigned-workshops`, cards show neutral/status badges (`Published`, `Completed`) and an offline cache banner when stale.
- **BR-006 (Timezone Display):** Display workshop `startsAt` / `endsAt` formatted with `Intl.DateTimeFormat` using the workshop's IANA `timezone` (fallback: device local timezone) and show the timezone abbreviation/label clearly.
- **BR-007 (Anti-Enumeration `404`):** Do not speculate whether a `404` detail response means deleted, `CANCELED`, `DRAFT`, or revoked — state simply that the workshop is unavailable or no longer assigned to this account.
- **BR-008 (Rate Limit & Fail-Closed Respect):** On `429` or `503`, surface `Retry-After` seconds when supplied; never auto-retry in a tight loop.

## Endpoint, Payload, Error Mapping & SQLite Schema

### HTTP Endpoint Mapping

| Operation       | Method & Path                                 |  Auth  | Query / Path Params                                   | Success Response (`data`)                                                                                                                      |
| --------------- | --------------------------------------------- | :----: | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| List Assigned   | `GET /api/v1/workshops/assigned`              | Bearer | `cursor?`, `size=20`, `status?`, `from?`, `to?`, `q?` | `200`: `{ items: StaffAssignedWorkshopDto[], cursor: { nextCursor, hasMore } }`                                                                |
| Assigned Detail | `GET /api/v1/workshops/assigned/{workshopId}` | Bearer | `workshopId` (UUID)                                   | `200`: `StaffAssignedWorkshopDetailResponse` (adds `capacity`, `speakers[]` with `id, name, bio?, avatarUrl?, linkedinUrl?, email, sortOrder`) |

**Note on `@JsonInclude(NON_NULL)`:** Nullable fields (`description`, `coverImageUrl`, `timezone`, `nextCursor`, speaker `bio`/`avatarUrl`/`linkedinUrl`) may be omitted from JSON rather than `null`. Zod schemas MUST accept `.nullish()`.

### RFC 7807 Error Mapping

| HTTP / `error.type`                                | Operations  | Client Behavior & User-Facing Feedback                                                                         |
| -------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `400 urn:unihub:error:bad-request`                 | List        | If `cursor` was sent, clear cursor and reload page 1 once; otherwise show validation/filter error + `Retry`.   |
| `400 urn:unihub:error:bad-request`                 | Detail      | Invalid workshop identifier; show recoverable error + `Back to Workshops`.                                     |
| `401 urn:unihub:error:unauthorized`                | List/Detail | Handled by single-flight refresh in `httpClient`; if refresh fails, `mobile-access` redirects to Login.        |
| `403 urn:unihub:error:forbidden`                   | List/Detail | Show forbidden notice explaining only assigned Check-in `STAFF` may access these workshops.                    |
| `404 urn:unihub:error:not-found`                   | Detail      | Evict workshop from current user's cache; show unavailable/unassigned state + `Back to Workshops` (`FR-006`).  |
| `429 urn:unihub:error:rate-limited`                | List/Detail | Show warning notice with `Retry-After` seconds if present; keep cached list visible when available.            |
| `503 urn:unihub:error:service-unavailable`         | List/Detail | Keep cached SQLite data visible with stale banner + `Retry-After` hint and manual `Retry`.                     |
| `500 urn:unihub:error:internal`                    | List/Detail | Show unexpected error banner + manual `Retry`; preserve existing cached list on screen.                        |
| Network error (`isNetworkError: true`, status `0`) | List/Detail | Load SQLite cache for `owner_user_id` with offline banner & `lastSyncedAt` (or offline empty state + `Retry`). |

### Local SQLite Schema (`mobile_assigned_workshops` — Migration v1)

Extends the base definition in [database-schema.md](../../../../docs/client/mobile/database-schema.md) to support offline `MS-03` card rendering and multi-account isolation (`OQ-01` = A):

| Column              | Type | Constraints                        | Notes                                                 |
| ------------------- | ---- | ---------------------------------- | ----------------------------------------------------- |
| `id`                | TEXT | NOT NULL (PK with `owner_user_id`) | Workshop UUID                                         |
| `owner_user_id`     | TEXT | NOT NULL (PK with `id`)            | Authenticated `STAFF` user ID (`state.user.id`)       |
| `title`             | TEXT | NOT NULL                           | Workshop title                                        |
| `slug`              | TEXT | NOT NULL DEFAULT ''                | Workshop slug (for offline search matching)           |
| `description`       | TEXT | NULL                               | Optional description                                  |
| `cover_image_url`   | TEXT | NULL                               | Optional cover image URL                              |
| `location`          | TEXT | NOT NULL                           | Venue / room display string                           |
| `starts_at`         | TEXT | NOT NULL                           | ISO-8601 UTC start timestamp                          |
| `ends_at`           | TEXT | NOT NULL                           | ISO-8601 UTC end timestamp                            |
| `timezone`          | TEXT | NULL                               | IANA timezone (e.g. `Asia/Ho_Chi_Minh`)               |
| `status`            | TEXT | NOT NULL                           | `PUBLISHED` or `COMPLETED`                            |
| `organization_name` | TEXT | NOT NULL                           | Organizing entity name                                |
| `assigned_at`       | TEXT | NOT NULL                           | ISO-8601 UTC assignment timestamp                     |
| `last_synced_at`    | TEXT | NOT NULL                           | ISO-8601 UTC when this row was cached from the server |

- **Index:** `idx_assigned_workshops_owner_starts` on `(owner_user_id, starts_at ASC, id ASC)`.
- **Future note:** `docs/client/mobile/database-schema.md` should be updated to reflect these added columns once this spec is approved.

## Screen Flow and UI State Matrix (`MS-03`)

```text
(tabs)/workshops  (AssignedWorkshopListScreen)
  ├── Header: Title + Offline/Stale Banner (when offline or using cached data)
  ├── Search Input (debounced 300ms, max 200 chars, clear button)
  ├── Filter Chips: [Upcoming] [Today] [Published] [Completed] [All]
  ├── Workshop Card (tap) ──► /workshops/[id]  (WorkshopWorkspaceScreen)
  │                              ├── Header: Back + Title + Status Badge
  │                              ├── Segmented Tabs: [Overview & Prep] [Queue] [Status]
  │                              │     ├── Overview & Prep: schedule w/ timezone, location,
  │                              │     │   capacity, organization, description, speakers[],
  │                              │     │   offline-prep placeholder card
  │                              │     ├── Queue: placeholder (mobile-attendance-sync)
  │                              │     └── Status: placeholder (mobile-attendance-monitoring)
  │                              └── On 404: Unavailable / Access Lost view + Back to Workshops
  └── Pull-to-refresh / Infinite Scroll (load next page via cursor)
```

| State Family     | Screen / Trigger                           | Expected UI Behavior                                                                                               | Rule Refs                  |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| `initial`        | List mount                                 | Render header, search bar, filter chips, and cached list immediately (if present) while refreshing in background.  | `MOB-UI-003`, `MOB-UI-004` |
| `loading`        | First load (no cache) / Detail / Next page | Skeleton/spinner cards on initial load; compact footer spinner for pagination; non-blocking refresh indicator.     | `MOB-UI-010`               |
| `empty`          | No assigned workshops / No search match    | Distinct copy for "No workshops assigned yet" vs "No workshops match filters" (with `Clear Filters` button).       | `MOB-UI-010`               |
| `invalid-input`  | Search > 200 chars                         | Enforce `maxLength={200}` on search input; show subtle helper if trimmed query reaches limit.                      | `BR-002`                   |
| `error`          | `400` / `403` / `429` / `500` / `503`      | Non-destructive inline banner keeping cached cards visible when present; localized message + `Retry-After` hint.   | `MOB-UI-010`, `BR-008`     |
| `retry`          | Recoverable API / network failure          | Manual `Retry` button + pull-to-refresh; cursor mismatch `400` auto-recovers once by reloading page 1.             | `BR-003`, `MOB-UI-010`     |
| `success`        | List loaded / Detail hydrated              | Cards sorted by `startsAt ASC`; detail shows full metadata, `capacity`, `timezone`, and ordered `speakers[]`.      | `BR-006`, `FR-005`         |
| `offline`        | Network down / `isOfflineRestored`         | Slim warning banner: offline + `lastSyncedAt` timestamp; browse cached workshops & cached detail summary normally. | `MOB-UI-004`, `BR-005`     |
| `permission`     | `403` role error / `404` unassigned        | Clear access-lost / forbidden view with `Back to Workshops` action; never leak protected data or crash.            | `BR-001`, `BR-007`         |
| `session-expiry` | `401` after failed refresh                 | Delegated to `mobile-access` `onSessionExpired` handler; clears auth tokens, preserves SQLite cache, opens Login.  | `BR-004`, `MOB-UI-011`     |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full parity across list/detail/filter/empty/error/offline copy and placeholder sub-tabs.
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Semantic theme tokens only; status pills pair icon + text + semantic surface (`Published`, `Completed`, `Offline`).
- **Ergonomics & Accessibility (`MOB-UI-009`, `MOB-UI-012`):** Min 44 pt touch targets on filter chips, search clear button, cards, and segmented tabs; `tabular-nums` on times/counts; `SafeAreaView` insets; Android hardware Back pops workspace cleanly back to `(tabs)/workshops`.

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`MA-FX-01`–`MA-FX-06`):** All bundled `mobile-access` optimization tests pass (404 forgot-password mapping, `Retry-After` display, live `Accept-Language` locale, Change email + 60s resend cooldown, login error clear on edit, temp-pw `400` CTA + `BackHandler`, `expo-network` auto-revalidation).
- **AC-002 (`FR-001`, `BR-002`):** `workshopsHttpAdapter` calls `GET /api/v1/workshops/assigned` with correct query params (`cursor`, `size=20`, `status`, `from`, `to`, `q`) and parses `.nullish()` fields with Zod.
- **AC-003 (`FR-002`, `BR-003`):** Changing search or filter chip resets `cursor` to `null` and passes matching params; `400` cursor mismatch reloads page 1 once without looping.
- **AC-004 (`FR-003`, `FR-007`, `BR-004`):** `workshopsLocalStore` persists rows scoped by `owner_user_id`; unfiltered refresh replaces only that user's rows; filtered query does NOT wipe cache; switching user IDs isolates cached lists; `mobile_sync_queue` is untouched.
- **AC-005 (`FR-004`, `BR-005`, `BR-008`):** On network error or `503`, list falls back to SQLite cache showing offline/stale banner with `lastSyncedAt`; empty cache shows actionable offline state + `Retry`.
- **AC-006 (`FR-005`, `FR-006`, `BR-007`):** Selecting a workshop renders cached summary immediately and fetches detail (`capacity`, `timezone`, `speakers[]`); `404` evicts the cached row and shows access-loss view with `Back to Workshops`.
- **AC-007 (`FR-008`, `BR-006`):** Dates format with workshop `timezone` (fallback local); EN/VI key parity passes; Light/Dark renders with semantic tokens.

### Physical-Device Verification Checklist (Expo Go)

- **DEV-001 (Visual & Themes):** Inspect Assigned Workshops list, filter chips, cards, and Workspace detail in Light and Dark themes on a physical device (`MOB-UI-001`, `MOB-UI-005`).
- **DEV-002 (EN/VI & Font Scale):** Switch EN ↔ VI (confirm `Accept-Language` & translated labels) and verify readability at 130–150% font scaling (`MOB-UI-006`, `MOB-UI-012`).
- **DEV-003 (Live Backend Flows):** Load real assigned workshops, test search/filter chips, pull-to-refresh, infinite scroll, open detail (speakers/timezone/capacity), and test `mobile-access` OTP reset & Change email optimizations.
- **DEV-004 (Offline SQLite Durability):** Load workshops online → enable Airplane Mode → force-close & relaunch Expo Go → confirm cached workshops still appear with offline banner + `lastSyncedAt` and detail summary opens gracefully.
- **DEV-005 (Navigation & Back):** Verify push transition to `/workshops/[id]`, segmented tab switching (`Overview & Prep` / `Queue` / `Status`), and Android hardware Back / iOS swipe back.

## Approved Decisions (`OQ-01`–`OQ-05`)

All decisions below were approved as **Option A** on 2026-12-25:

- **`OQ-01` (SQLite `mobile_assigned_workshops` schema extension):**
  - **Option A (Selected):** Extend table with `owner_user_id` (composite PK with `id`), `slug`, `description`, `cover_image_url`, `ends_at`, `timezone`, `status`, `organization_name`, `assigned_at`, `last_synced_at` via SQLite migration v1. Enables full offline `MS-03` card rendering and multi-account isolation.
  - **Option B:** Keep strictly the 4 columns in `database-schema.md` (loses `status`, `endsAt`, `timezone`, `organizationName`, and account scoping offline).
- **`OQ-02` (Cache replacement strategy):**
  - **Option A (Selected):** Replace cache rows for `owner_user_id` transactionally **only** on unfiltered page-1 / full snapshot fetches; filtered/searched queries never wipe the base cache.
  - **Option B:** Upsert every fetched row without deleting removed assignments (risks keeping revoked workshops forever offline).
- **`OQ-03` (Filter chips on `MS-03`):**
  - **Option A (Selected):** Single horizontal chip row: `Upcoming` (default), `Today`, `Published`, `Completed`, `All` — maps directly to `status`/`from`/`to` on `GET /api/v1/workshops/assigned`.
  - **Option B:** Two stacked rows (lifecycle chips + date chips).
- **`OQ-04` (Workspace detail placeholders):**
  - **Option A (Selected):** Build the 3-segment Workspace container (`Overview & Prep` with full workshop detail + readiness placeholder, `Queue` placeholder, `Status` placeholder) so `mobile-offline-preparation` plugs straight in without refactoring routes.
  - **Option B:** Simple standalone detail screen without segmented tabs.
- **`OQ-05` (`mobile-access` optimization scope on this branch):**
  - **Option A (Selected):** Implement `MA-FX-01`–`MA-FX-06` as the first tasks in `tasks.md` on `feat/mobile-assigned-workshops`, update content of `mobile-access/SPEC.md` & `tasks.md`, and keep `mobile-access` statuses unchanged in `feature-delivery.md`.
  - **Option B:** Split `mobile-access` fixes into a separate branch later.
