# Capability: Staff Profile and Security (`mobile-account-settings`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-06` (all Option A) on 2026-12-26.<br>
> **Mode:** Direct `INTEGRATION` (live `/api/v1/users/me*`, `/api/v1/auth/sessions*`, `/api/v1/auth/logout` + `expo-secure-store` preferences + `mobile_sync_queue` read-only pending count; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [user-profile-management.md](../../../../contracts/http/features/user-profile-management.md) (`APPROVED`, last revised `2026-09-08`), [active-session-management.md](../../../../contracts/http/features/active-session-management.md) (`APPROVED`, last revised `2026-09-07`), [authentication-and-session-management.md](../../../../contracts/http/features/authentication-and-session-management.md) (`APPROVED`, last revised `2026-09-05`)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (no new SQLite migration required; read-only count from existing `mobile_sync_queue` v3 and optional lookup from `mobile_assigned_workshops` v1; preferences persisted in `expo-secure-store`)<br>
> **Hard Prerequisites:** `mobile-access` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #76)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-account-settings` (Logical Screen: `MS-02`, Journey: `MJ-07`).
- **Source Owner:** `identity` (per [feature-delivery.md](../../../../docs/client/mobile/feature-delivery.md); module placement decision tracked in `OQ-04`).
- **Primary Actor:** Authenticated Check-in `STAFF` only (`user.role === "STAFF"`).
- **Included:**
  - Replace the placeholder in `src/app/(tabs)/account.tsx` with Staff Profile and Security (`MS-02`), plus focused sub-views/screens (e.g. Edit Profile, Change Password, Active Sessions) reachable from `Account`.
  - View and refresh own profile (`GET /api/v1/users/me`), displaying avatar (fallback cobalt initials circle), `fullName`, `email` (read-only), `STAFF` badge, `phoneNumber`, and organization display (`OQ-03`).
  - Edit mutable personal fields (`fullName`, `phoneNumber`) via `PATCH /api/v1/users/me`, including clearing `phoneNumber` with `null`.
  - Upload/replace avatar via `POST /api/v1/users/me/avatar` (`multipart/form-data`, `expo-image-picker`; source options per `OQ-05`).
  - Change password while authenticated via `POST /api/v1/users/me/password` (verifies `currentPassword`, enforces password policy, preserves current session, revokes other sessions).
  - Manage Active Sessions: paginated list (`GET /api/v1/auth/sessions`), highlight `isCurrentSession`, revoke a single remote session (`DELETE /api/v1/auth/sessions/{id}`), and revoke all other sessions (`DELETE /api/v1/auth/sessions`) with explicit confirmation (`MOB-UI-011`). Current-session revoke option tracked in `OQ-02`.
  - Local Preferences (`MOB-UI-005`, `MOB-UI-006`): Appearance (`System` / `Light` / `Dark`) and Language (`English` / `Tiếng Việt`) persisted across app relaunches in `expo-secure-store` (wiring fix tracked in `OQ-06`).
  - Sign Out with **unsent queue guard** (`MOB-UI-011`): query total `PENDING` + `FAILED` scans across all workshops for the authenticated `owner_user_id` in `mobile_sync_queue`; warn and follow `OQ-01` without ever silently deleting unsent local scans.
  - Handle offline/stale state honestly and map RFC 7807 errors (`400`, `401`, `404`, `422`, `429`, `500`, `503`), honoring `Retry-After`.
- **Out of Scope:** Self-registration, email/role/organization changes (immutable), account deletion, MFA/SSO, organization management, student/organizer profile UI, modifying server contracts or backend code, and automatic deletion of unsent offline queue rows.
- **Auth UX vs Provider Enforcement:** Client restricts the app to `STAFF` and isolates local caches/queues by `owner_user_id`. Backend remains authoritative for JWT validation, password verification, Redis fail-closed blacklist revocation, and session ownership.

## Goals

1. Give authenticated `STAFF` a reliable, accessible mobile control surface to inspect/update their profile and avatar without leaving the app.
2. Let staff manage account security (password change, active sessions inspection/revocation) safely with clear confirmation dialogs and honest Redis `503` / network error feedback.
3. Ensure theme/language preferences persist across relaunches and Sign Out never silently drops unsent offline attendance captures.

## Functional Requirements (FR)

- **FR-001 (Profile Overview & Refresh — `MS-02`):** Display authenticated user profile from `AuthProvider` and refresh from `GET /api/v1/users/me` when online (pull-to-refresh and on-screen load):
  - Validate the `200` `ApiEnvelope` with `zod`, accounting for `@JsonInclude(NON_NULL)` (omitted `phoneNumber`, `avatarUrl`, `lastLoginAt`, `organizationId`, `studentRecordId`).
  - Show circular avatar (`avatarUrl` if present, otherwise cobalt circle with user initials), `fullName`, `email`, `STAFF` role pill, `phoneNumber` (or localized placeholder), and organization display per `OQ-03`.
  - When offline, display the cached profile snapshot with an explicit offline badge (never hide the account tab or pretend fresh server data was fetched).
- **FR-002 (Edit Profile — `PATCH /api/v1/users/me`):** Provide an Edit Profile form (inline sheet or pushed screen) using `react-hook-form` + `zod`:
  - Editable fields only: `fullName` (required if sent, trimmed non-blank, max 200 chars) and `phoneNumber` (optional; if non-empty must match `^\+?[0-9]{8,15}$`, max 20 chars; clearing an existing value sends `phoneNumber: null`).
  - Never include immutable fields (`email`, `role`, `id`, `avatarUrl`, `organizationId`, `studentRecordId`) in the `PATCH` payload.
  - Disable submit when offline, submitting, or when no field value changed from the current profile.
  - On `200 OK`, update `AuthProvider` user state and `secureStorage` `cachedUser` from the returned full profile, show brief success confirmation, and navigate back cleanly.
- **FR-003 (Avatar Upload — `POST /api/v1/users/me/avatar`):** Allow tapping the avatar (or `Change photo` button) to select an image via `expo-image-picker` (source options per `OQ-05`):
  - Handle photo/camera permission states explicitly (`denied` → show rationale + `Open Settings` / `Back`).
  - Validate client-side before upload: non-empty asset, allowed MIME/extension (`image/jpeg`, `image/jpg`, `image/png`, `image/webp`), and file size ≤ `5,242,880` bytes (5 MB). Reject invalid/oversized files locally with clear inline feedback.
  - Upload as `multipart/form-data` with part name `file` (updating `httpClient.ts` so `FormData` is not `JSON.stringify`'d and boundary `Content-Type` is managed by `fetch`).
  - On `200 OK`, update `AuthProvider` user state and `cachedUser` (if `avatarUrl` is cached), show success confirmation. Keep the previous avatar intact on failure.
- **FR-004 (Preferences — Appearance & Language):**
  - Provide segmented controls for **Appearance** (`System` / `Light` / `Dark`) and **Language** (`English` / `Tiếng Việt`).
  - Apply immediately in-session and persist to `expo-secure-store` under `SECURE_STORAGE_KEYS.theme` and `SECURE_STORAGE_KEYS.locale` so choices survive app kill/relaunch (requires `OQ-06` wiring fix in `AppProviders.tsx` + `ThemeProvider.tsx`).
  - Changing preferences must work fully **offline** without network requests.
- **FR-005 (Change Password — `POST /api/v1/users/me/password`):** Provide a Change Password screen with `currentPassword`, `newPassword`, and `confirmPassword` fields (reusing `PasswordInputField` and `evaluatePasswordPolicy` from `features/auth`):
  - Display live password checklist (8–255 chars, uppercase, lowercase, digit, special char, differs from `currentPassword`).
  - Verify `confirmPassword === newPassword` client-side; send only `{ currentPassword, newPassword }` to the server.
  - Disable submit while offline or submitting.
  - On `200 OK`, keep the current session active (per contract), clear password inputs, show success banner/toast, and return to Account.
  - On `422`, map `validationErrors` to clear field-level messages (e.g. incorrect current password, same as current, weak password).
  - On `503` (Redis fail-closed), show localized temporary-unavailable notice with `Retry-After` guidance; never imply the password changed.
- **FR-006 (Active Sessions List & Revocation — `/api/v1/auth/sessions*`):** Provide an Active Sessions screen listing active, non-expired, non-revoked sessions:
  - Fetch `GET /api/v1/auth/sessions?size=20` with optional `cursor`. Support pull-to-refresh and `Load more` when `cursor.hasMore === true`. Auto-reset cursor once on `400` malformed cursor.
  - Display each session with `deviceInfo` (fallback localized label when omitted), `ipAddress` (if present), `createdAt` formatted with `Intl` (`tabular-nums`), and a `Current device` badge when `isCurrentSession === true`.
  - Provide per-row revoke (`DELETE /api/v1/auth/sessions/{id}`) for remote sessions (handling of `isCurrentSession` per `OQ-02`), requiring an explicit confirmation dialog before calling the API (`MOB-UI-011`).
  - Provide `Revoke all other sessions` (`DELETE /api/v1/auth/sessions`) when at least one non-current session exists (disabled offline or while mutating), requiring explicit confirmation.
  - On `204 No Content`, remove the revoked session(s) from the list and refresh baseline. On `404` for single-session revoke, treat as already revoked, remove the stale row, and inform the user.
  - On `503` (Redis fail-closed), keep list unchanged and show `Retry-After` guidance.
- **FR-007 (Sign Out & Unsent Queue Guard — `MOB-UI-011`):**
  - Before calling `signOut()`, read the total count of unsent scans (`sync_status IN ('PENDING', 'FAILED')`) across **all** workshops for `owner_user_id` from `mobile_sync_queue` (new read-only `countPendingForUser(ownerUserId)` method in `syncQueueLocalStore.ts`).
  - If `pendingSyncCount === 0`: show a brief sign-out confirmation (or proceed directly per standard confirmation flow) and call `signOut()`.
  - If `pendingSyncCount > 0`: show a clear warning confirmation dialog stating the exact number of unsent local scans and follow `OQ-01` (preserving all SQLite queue rows untouched for that `owner_user_id`).
  - Sign Out clears auth tokens/in-memory queries via `AuthProvider.signOut()`; **never** clears `mobile_sync_queue`, `mobile_assigned_workshops`, `mobile_public_keys`, `mobile_attendance_summaries`, or `mobile_notifications` rows belonging to the user.
- **FR-008 (Offline Honesty, Accessibility, Localization & Theme Parity):** Observe connectivity via `useNetworkStatus()`. Disable server mutations (Save Profile, Upload Avatar, Change Password, Revoke Session(s)) when offline with clear inline helper copy. Support EN (default) / VI (`MOB-UI-006`), Light/Dark semantic tokens (`MOB-UI-001`, `MOB-UI-005`), ≥ `44×44 dp/pt` touch targets (`MOB-UI-009`), `tabular-nums`, keyboard avoidance + safe areas, and accessible labels/roles (`MOB-UI-012`).

## Business Rules (BR)

- **BR-001 (Self-Service & Per-User Isolation):** All profile and session endpoints act strictly on the authenticated JWT subject (`sub`). Client cache and unsent-queue counts are always scoped to `owner_user_id === authenticatedUser.id`.
- **BR-002 (Immutable Identity Fields):** `email`, `role`, `id`, `organizationId`, and `studentRecordId` are read-only on mobile. `PATCH /api/v1/users/me` never sends `avatarUrl` or other immutable fields.
- **BR-003 (Zero Silent Queue Loss):** Logging out, revoking the current session, or encountering `401` session expiry **must never** delete or transmit `mobile_sync_queue` rows. Unsent data stays isolated under its original `owner_user_id`.
- **BR-004 (Fail-Closed Security Honesty):** When Redis-backed security operations (`POST /api/v1/users/me/password`, `DELETE /api/v1/auth/sessions*`) return `503 Service Unavailable`, the client must never optimistically claim success or drop sessions from the UI.
- **BR-005 (Explicit Confirmation for Risky Actions):** Revoking a session, revoking all other sessions, and signing out with `pendingSyncCount > 0` always require explicit user confirmation (`MOB-UI-011`).
- **BR-006 (Client Pre-Validation Matches Contract):** Avatar size/MIME checks, `fullName` length, `phoneNumber` regex, and password strength rules mirror the approved HTTP contracts; server `422` remains authoritative.
- **BR-007 (No Sensitive Data in UI/Logs):** Never render raw JSON dumps, JWT/refresh tokens, password values, internal HTTP status codes, or stack traces in user-facing copy.

## Endpoint, Payload, Error Mapping & Local Persistence

### 1. REST Endpoint Mapping

| Method & Path                       | Auth / Headers                                        | Request Payload / Params                                          | Success Response                       |
| ----------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------- |
| `GET /api/v1/users/me`              | `Bearer <JWT>`, `X-Correlation-ID`, `Accept-Language` | None                                                              | `200 OK` — `ApiEnvelope<UserProfile>`  |
| `PATCH /api/v1/users/me`            | `Bearer <JWT>`, `Content-Type: application/json`      | `{ fullName?: string, phoneNumber?: string \| null }` (≥ 1 field) | `200 OK` — `ApiEnvelope<UserProfile>`  |
| `POST /api/v1/users/me/avatar`      | `Bearer <JWT>`, `multipart/form-data`                 | Part `file` (JPEG/JPG/PNG/WebP, ≤ 5 MB)                           | `200 OK` — `ApiEnvelope<UserProfile>`  |
| `POST /api/v1/users/me/password`    | `Bearer <JWT>`, `Content-Type: application/json`      | `{ currentPassword: string, newPassword: string }`                | `200 OK` — `ApiEnvelope<void>`         |
| `GET /api/v1/auth/sessions`         | `Bearer <JWT>`, `X-Correlation-ID`, `Accept-Language` | `?cursor=<b64>&size=20`                                           | `200 OK` — `ApiEnvelope<SessionsPage>` |
| `DELETE /api/v1/auth/sessions/{id}` | `Bearer <JWT>`, `X-Correlation-ID`                    | Path `id: uuid`                                                   | `204 No Content`                       |
| `DELETE /api/v1/auth/sessions`      | `Bearer <JWT>`, `X-Correlation-ID`                    | None                                                              | `204 No Content`                       |
| `POST /api/v1/auth/logout`          | `Bearer <JWT>`, `Content-Type: application/json`      | `{ refreshToken?: string }`                                       | `204 No Content`                       |

- **`UserProfile`:** `{ id, email, fullName, role, phoneNumber?, avatarUrl?, lastLoginAt?, organizationId?, studentRecordId? }` (nullable fields omitted when `null`).
- **`ActiveSession`:** `{ id: uuid, deviceInfo?: string, ipAddress?: string, createdAt: isoUtc, isCurrentSession: boolean }`.
- **`SessionsPage`:** `{ items: ActiveSession[], cursor: { nextCursor?: string, hasMore: boolean } }`.

### 2. RFC 7807 Error Mapping

| Condition / HTTP Status                    | `error.type` URN                                    | UI & Data Behavior                                                                                                      |
| ------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Network error / timeout (`status: 0`)      | `urn:unihub:error:network`                          | Show offline/connection banner + `Retry`; keep cached profile/sessions visible; mutations remain unchanged.             |
| `400 Bad Request`                          | `urn:unihub:error:bad-request`                      | Invalid cursor (`GET /sessions` resets cursor once), missing `file`, malformed JSON/UUID, or missing `sid` claim.       |
| `401 Unauthorized` (after refresh failure) | `urn:unihub:error:unauthorized`                     | Redirect to Login with session-expired notice; **preserve** `mobile_sync_queue`.                                        |
| `404 Not Found`                            | `urn:unihub:error:not-found`                        | On `DELETE /sessions/{id}`: remove stale row, inform session already ended, refresh list.                               |
| `422 Unprocessable Content`                | `urn:unihub:error:validation`                       | Display localized field-level `validationErrors` (`fullName`, `phoneNumber`, `file`, `currentPassword`, `newPassword`). |
| `429 Too Many Requests`                    | `urn:unihub:error:rate-limited`                     | Show rate-limit banner honoring `Retry-After` seconds; pause automatic retries.                                         |
| `500` / `503 Service Unavailable`          | `urn:unihub:error:internal` / `service-unavailable` | Show temporary-unavailable notice with `Retry-After` hint + `Retry`; no optimistic state change (fail-closed).          |

### 3. Local Storage & SQLite Usage

- **No new SQLite tables or migrations.**
- **Existing SQLite read-only queries:**
  - `mobile_sync_queue`: add `countPendingForUser(ownerUserId)` (`SELECT COUNT(*) FROM mobile_sync_queue WHERE owner_user_id = ? AND sync_status IN ('PENDING', 'FAILED')`) for the Sign Out guard.
  - `mobile_assigned_workshops` (optional per `OQ-03`): look up first `organization_name` for `owner_user_id` if available.
- **`expo-secure-store`:**
  - `SECURE_STORAGE_KEYS.theme` (`"system" | "light" | "dark"`)
  - `SECURE_STORAGE_KEYS.locale` (`"en" | "vi"`)
  - `SECURE_STORAGE_KEYS.cachedUser` (extend optional `phoneNumber`, `avatarUrl`, `lastLoginAt` fields so offline profile view remains accurate).

## Screen Flow and UI State Matrix (`MS-02`)

```text
Tab 3: Account (MS-02)
  ├── Offline Status Banner (when !isOnline or offline-restored session)
  ├── Profile Header Card: Avatar (tap to update) + Full Name + Email + STAFF pill + Org label
  │     └── Secondary Action: "Edit Profile" → [Push/Modal] Edit Profile Screen
  ├── Preferences Card (works offline):
  │     ├── Appearance: [System] | [Light] | [Dark]
  │     └── Language: [English] | [Tiếng Việt]
  ├── Security Card:
  │     ├── "Change Password" → [Push] Change Password Screen
  │     ├── "Active Sessions" → [Push] Active Sessions Screen
  │     │     ├── Current session row (Current device badge)
  │     │     ├── Remote session rows ("Revoke" with confirm dialog)
  │     │     ├── "Load more" (when hasMore === true)
  │     │     └── "Revoke all other sessions" (with confirm dialog)
  │     └── "Sign Out" (danger button; unsent queue guard dialog if pendingSyncCount > 0)
```

| State Family     | Trigger / Condition                                     | Expected UI Behavior                                                                                             | Rule Refs              |
| ---------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `initial`        | Opening `Account` tab                                   | Show cached profile immediately, load fresh `GET /users/me` when online, fetch `pendingSyncCount` from SQLite.   | `FR-001`, `FR-007`     |
| `loading`        | Fetching profile/sessions or submitting mutation        | Show inline spinner / button loading state preserving button width; never block tab bar or preferences.          | `MOB-UI-010`           |
| `empty`          | No remote sessions (only current) / empty `phoneNumber` | Show calm helper copy (`No other active sessions` / `Not provided`) with no broken layout.                       | `MOB-UI-010`           |
| `error`          | `400`/`404`/`422`/`429`/`500`/`503`/network failure     | Show localized inline error banner (`validationErrors` per field on `422`, `Retry-After` hint on `429`/`503`).   | `BR-004`, `BR-006`     |
| `retry`          | User taps `Retry` or pulls to refresh                   | Re-fetch profile (`GET /users/me`) or reset sessions cursor to page 1.                                           | `FR-001`, `FR-006`     |
| `success`        | Profile/avatar/password/session revoke succeeds         | Show concise non-blocking confirmation banner; update in-memory & cached state immediately.                      | `FR-002`–`FR-006`      |
| `offline`        | `!isOnline`                                             | Show offline badge/banner; Preferences still work; disable Save Profile, Avatar Upload, Change Password, Revoke. | `MOB-UI-004`, `FR-008` |
| `permission`     | Photo library / camera permission denied on avatar pick | Show clear rationale dialog/inline message with `Open Settings` (`Linking.openSettings()`) and dismiss action.   | `FR-003`, `MOB-UI-010` |
| `session-expiry` | `401` after refresh failure (or current-session revoke) | Clear tokens/UI state, redirect to Login with session-expired notice; **preserve** `mobile_sync_queue`.          | `BR-003`, `MOB-UI-011` |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full parity in `src/shared/i18n/translations.ts` for all Account labels, form errors, avatar picker/permission copy, password policy checklist, session list/confirmation dialogs, unsent-queue Sign Out warning, offline helper text, and accessibility labels.
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Semantic theme tokens only (`canvas`, `surface`, `tint`, `brand`, `onBrand`, `ink`, `muted`, `line`, `fieldLine`, `success`/`successSurface`, `warning`/`warningSurface`, `danger`/`dangerSurface`). No raw hex colors in feature screens.
- **Ergonomics & Accessibility (`MOB-UI-009`, `MOB-UI-012`):** `≥ 44×44 dp/pt` hit targets (`48 pt` primary CTAs), `KeyboardAvoidingView` + `keyboardShouldPersistTaps="handled"` on Edit Profile & Change Password forms, `tabular-nums` on timestamps and pending counts, `accessibilityRole`/`accessibilityLabel`/`accessibilityState` on segmented controls, rows, and buttons, and safe scaling up to 130–150% font scale.
- **Platform Notes:** Respect Android hardware Back button and iOS edge-swipe on pushed sub-screens; update `app.json` only if needed for `expo-image-picker` permission descriptions. Keep `src/app/` limited to thin Expo Router route wrappers.

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`FR-001`, `FR-002`):** HTTP adapter calls `GET /users/me`, `PATCH /users/me` (with only mutable fields; allows `phoneNumber: null`), validates `200` `ApiEnvelope` with `zod` (omitted nullable fields), and rejects immutable fields client-side before sending.
- **AC-002 (`FR-003`):** `httpClient` supports `FormData` without `JSON.stringify` or overriding `Content-Type`; avatar upload validates ≤ 5 MB and allowed MIME/extensions before uploading and preserves previous avatar on failure.
- **AC-003 (`FR-004`):** `ThemeProvider` syncs hydrated preference after mount; changing Appearance (`system`/`light`/`dark`) and Language (`en`/`vi`) persists values to `secureStorage` and works offline.
- **AC-004 (`FR-005`, `BR-004`):** Change Password form enforces password policy checklist + confirmation match, sends `{ currentPassword, newPassword }`, keeps current session on `200 OK`, maps `422` field errors, and surfaces `503` `Retry-After` without clearing/changing state.
- **AC-005 (`FR-006`, `BR-004`, `BR-005`):** Active Sessions adapter/hook handles cursor pagination, `400` invalid-cursor reset, single revoke (`204` & `404`), bulk revoke (`204`), `503` fail-closed error, and confirmation dialogs before mutation.
- **AC-006 (`FR-007`, `BR-003`):** `syncQueueLocalStore.countPendingForUser(ownerUserId)` sums `PENDING` + `FAILED` strictly for that user across multiple workshops; Sign Out dialog warns with exact count when `> 0` and preserves all `mobile_sync_queue` rows on Sign Out.
- **AC-007 (`FR-008`):** `Account` and sub-screens render `initial`/`loading`/`empty`/`error`/`offline`/`permission`/`success` states, EN/VI parity, semantic tokens, `tabular-nums`, and accessible roles/labels.
- **AC-008 (Checks & Boundaries):** `npm run format:check`, `npm run lint`, `npm run typecheck`, and `npm test` all pass with zero errors and no ESLint import-boundary violations.

### Physical-Device Verification Checklist (Expo Go SDK 58)

- **DEV-001 (Profile & Edit):** View profile with initials fallback / real avatar, edit `fullName` and `phoneNumber` (including clearing phone number), pull-to-refresh, and verify update persists.
- **DEV-002 (Avatar Picker & Permission):** Pick valid JPEG/PNG/WebP under 5 MB → verify new avatar renders; test permission denied → verify rationale + `Open Settings`; verify oversized/unsupported file is rejected cleanly.
- **DEV-003 (Preferences Persistence):** Switch Appearance (`System`/`Light`/`Dark`) and Language (`EN`/`VI`), force-close & relaunch Expo Go → verify both choices persist.
- **DEV-004 (Change Password & Active Sessions):** Verify wrong current password error (`422`), valid password change keeps current session active, view paginated sessions list, revoke a remote session with confirmation, and revoke all other sessions.
- **DEV-005 (Offline & Sign Out Guard):** Toggle airplane mode → verify mutations disabled while Theme/Language still toggle; with unsent scan(s) in `mobile_sync_queue`, tap Sign Out → verify warning count appears, confirm sign-out, log back in as same `STAFF`, and confirm pending queue is still intact.

## Approved Decisions (`OQ-01`–`OQ-06`)

All decisions below were approved as **Option A** on 2026-12-26:

- **`OQ-01` (Sign Out behavior when `pendingSyncCount > 0`):**
  - **Option A (Recommended):** Show warning confirmation modal displaying exact unsent scan count across all workshops, with **"Go to Workshops"** (primary/safe) and **"Sign out anyway (keep local queue)"** (destructive/confirm). Signing out preserves all `mobile_sync_queue` rows untouched for `owner_user_id`. _Pro:_ Prevents accidental logout while never trapping staff if they must switch accounts/shift. _Con:_ Requires one extra read query + modal.
  - **Option B:** Hard-block Sign Out whenever `pendingSyncCount > 0` until all scans are synced. _Pro:_ Zero risk of forgotten unsent scans. _Con:_ Can trap staff whose token expires or who need to hand over a shared device offline.
- **`OQ-02` (Revoking the current session from Active Sessions list):**
  - **Option A (Recommended):** Highlight `isCurrentSession` with a `Current device` badge and **hide** the per-row Revoke button on it (users use the main **Sign Out** button which includes the unsent-queue guard). Only remote sessions show `Revoke`, plus `Revoke all other sessions` button. _Pro:_ Eliminates duplicate confusing actions and enforces the queue guard in one place. _Con:_ Does not expose `DELETE /sessions/{currentSid}` directly from the list.
  - **Option B:** Allow revoking `isCurrentSession` right inside the list with a force-logout + unsent-queue warning dialog. _Pro:_ Exposes full contract flexibility. _Con:_ Duplicates Sign Out UX.
- **`OQ-03` (Organization display in Profile Header):**
  - **Option A (Recommended):** Read `organization_name` from the user's cached `mobile_assigned_workshops` (if available); if empty, omit the org line and display the `STAFF` role pill (never show a raw UUID `organizationId`). _Pro:_ Clean, human-readable UI with zero extra API calls. _Con:_ May be hidden before workshops are first loaded.
  - **Option B:** Always omit organization name from `MS-02` until the backend adds `organizationName` to `GET /api/v1/users/me`. _Pro:_ Zero cross-feature read. _Con:_ Slightly less context for staff.
- **`OQ-04` (Source module ownership):**
  - **Option A (Recommended):** Place account profile, password-change, and active-sessions logic inside existing `src/features/auth/` (which already owns `identity` in `feature-delivery.md`, `authHttpAdapter`, `authSchemas`, `AuthProvider`, and `PasswordInputField`). _Pro:_ Minimal boilerplate, matches `identity` ownership, keeps ESLint boundaries clean. _Con:_ `features/auth/` grows modestly.
  - **Option B:** Create a separate `src/features/account/` feature folder and wire it to `AuthProvider`. _Pro:_ Smaller individual folder. _Con:_ Splits `identity` across two folders and requires cross-feature coordination via `bootstrap/`.
- **`OQ-05` (Avatar image source options):**
  - **Option A (Recommended):** Support both **Choose from Gallery** (`launchImageLibraryAsync`) and **Take Photo** (`launchCameraAsync`) via a compact action sheet, using the already-installed `expo-image-picker` with `allowsEditing: true` and `aspect: [1, 1]`. _Pro:_ Matches native mobile expectations on both iOS and Android. _Con:_ Requires handling both media-library and camera permissions.
  - **Option B:** Gallery picker only (`launchImageLibraryAsync`). _Pro:_ Slightly less permission UI. _Con:_ Cannot snap a quick profile photo directly.
- **`OQ-06` (Scope in fixing preference persistence):**
  - **Option A (Recommended):** Include fixing `AppProviders.tsx` and `ThemeProvider.tsx` in `mobile-account-settings` so `locale` and `theme` persist to `expo-secure-store` and hydrate properly on relaunch (also keeping `getLocale()` in `createAppServices` in sync). _Pro:_ Directly satisfies `MOB-UI-005` and `MOB-UI-006` without a separate task. _Con:_ Touches two small files outside `features/`.
  - **Option B:** Track preference persistence as a separate foundation bug fix before implementing `MS-02`. _Pro:_ Strictly isolates feature work. _Con:_ Leaves `MS-02` toggles non-persistent across relaunch until merged.
