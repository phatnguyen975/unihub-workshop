# Capability: Staff Access and Session (`mobile-access`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Mode:** Direct `INTEGRATION` (HTTP adapters against approved contracts; no `MOCK` adapter, no HTML prototype — human-approved scoped exception to default mock-first rule in `.agents/rules/client.md`)<br>
> **Experience/UI Baseline:** `docs/client/mobile/experience-map.md` (Revision 1, `APPROVED`), `docs/client/mobile/ui-design.md` (Revision 1, `APPROVED`, incl. `MOB-EX-001`)<br>
> **HTTP Contracts:** `contracts/http/features/authentication-and-session-management.md` (`APPROVED`), `contracts/http/features/password-reset.md` (`APPROVED`), `contracts/http/features/user-profile-management.md` (`APPROVED`)<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and resolved `OQ-01`–`OQ-05` (all Option A) on 2026-12-25.

## Actors and Preconditions

- **Capability ID:** `mobile-access` (Logical Screen: `MS-01`, Journey: `MJ-01`).
- **Source Owner:** `identity` (plus minimal `bootstrap/` navigation shell).
- **Product Feature References:** `authentication-and-session-management`, `password-reset` (in-app OTP forgot-password reset and temporary-password activation).
- **Hard Prerequisites:** None.
- **Primary Actor:** Provisioned Check-in `STAFF`.
- **Unsupported Actors:** `STUDENT`, `ORGANIZER` (may authenticate against the backend API, but MUST be blocked from entering the mobile authenticated shell and given clear guidance to use UniHub Web).
- **Preconditions:**
  - App foundation (`apps/mobile/src/shared/`, `src/bootstrap/`) and Expo SDK 58 tooling are verified (`docs/client/mobile/tooling.md`).
  - Public runtime env provides `EXPO_PUBLIC_API_BASE_URL` (no web recovery URL needed since forgot-password runs in-app).
- **Auth UX vs Provider Enforcement:** Role gating in mobile is a client UX boundary preventing non-staff access to check-in screens; the backend remains the authoritative enforcement boundary for JWT verification, revocation, and authorization.

## Goals

1. Enable provisioned `STAFF` to sign in, complete mandatory first-login temporary-password change when required, restore session cleanly on relaunch, refresh expired access tokens safely, and sign out without losing local offline attendance queues.
2. Enforce `STAFF`-only mobile access with clear feedback for unsupported roles, disabled accounts, rate limits, Redis/server unavailability, and offline cold-starts.
3. Establish the minimal authenticated root navigation shell (`Workshops`, `Notifications`, `Account` tabs per `MOB-UI-003`) as entry points for subsequent mobile capabilities.

## Functional Requirements (FR)

- **FR-001 (Staff Login):** Accept email and password, validate format client-side, call `POST /api/v1/auth/login` (`skipAuth: true`). Accept session only when `user.role === "STAFF"`. Persist `accessToken` and `refreshToken` in `expo-secure-store` and navigate to the authenticated shell.
- **FR-002 (Unsupported Role Handling):** When login or temporary-password exchange succeeds with `user.role !== "STAFF"` (`STUDENT` or `ORGANIZER`), do NOT store tokens or enter the authenticated shell. Fire a best-effort `POST /api/v1/auth/logout` with the issued `refreshToken` (do not block UI if this call fails) to avoid leaving orphaned sessions on the server, and display an explicit warning/danger callout explaining the app is for Check-in Staff only and guiding the user to UniHub Web. (`OQ-01` = A.)
- **FR-003 (Mandatory Temporary Password Change):** When login returns `403` with `error.type === "urn:unihub:error:temporary-password"`, transition to the blocking Temporary Password Change screen (`MS-01`). Pre-fill `email` and hold `currentPassword` in memory only (never persist passwords to disk/SecureStore). Submitting calls `POST /api/v1/auth/password/temporary`; on `200`, apply `FR-001`/`FR-002` role check and enter the authenticated shell on `STAFF`.
- **FR-004 (In-App OTP Forgot Password Reset):** From Login, _Forgot password?_ navigates to the 2-step in-app reset screen (`MS-01`). Step 1 calls `POST /api/v1/auth/otp/resend` with `{ email, purpose: "PASSWORD_RESET" }` and transitions to Step 2 with a 60-second resend cooldown and a _Change email_ option. Step 2 collects the 6-digit OTP, new password (live policy checklist), and confirmation, calls `POST /api/v1/auth/password/reset`, and navigates back to Login with a success notice (no automatic login).
- **FR-005 (Session Restore on Launch):** On app startup, hydrate persisted `locale` and `theme` preferences plus stored tokens from `expo-secure-store`. If tokens exist, validate/restore session via `GET /api/v1/users/me` (triggering token refresh on `401`) and update `unihub.auth.cachedUser`. If startup fails due to a network error (`isNetworkError: true`) while stored tokens and a valid cached `STAFF` profile exist, enter the authenticated shell in offline-restored state (`isOfflineRestored: true`) and re-validate via `GET /api/v1/users/me` when connectivity returns. Route to Login if tokens are missing, refresh returns `401`, or role is not `STAFF`. (`OQ-02` = A.)
- **FR-006 (Single-Flight Token Refresh):** Attach `Authorization: Bearer <accessToken>` to protected requests. When a protected call receives `401`, execute at most one concurrent `POST /api/v1/auth/refresh` call (single-flight). On `200`, atomically persist the rotated `accessToken` and `refreshToken` and retry the original failed request(s) once. On `401` from refresh, clear stored tokens, preserve any local SQLite attendance data intact, and redirect to Login with a non-destructive session-expired notice.
- **FR-007 (Logout):** Provide a Sign Out action in the `Account` tab placeholder. Attempt `POST /api/v1/auth/logout` with `{ refreshToken }` so only the current mobile session is revoked (avoiding full multi-device logout). Regardless of whether the server call succeeds, fails offline, or returns `503`, always clear local auth tokens (`accessToken`, `refreshToken`, `cachedUser`), reset React Query cache, and return to Login without modifying/deleting local SQLite attendance tables. If the server revocation failed, display a non-blocking notice on Login that the server session will expire automatically. (`OQ-03` = A.)
- **FR-008 (Minimal Root Shell):** Provide the unauthenticated Stack (`login`, `temporary-password`) and authenticated 3-tab shell (`Workshops`, `Notifications`, `Account` per `MOB-UI-003`) using compact placeholder content for unbuilt capabilities. The `Account` tab displays current user name/email/`STAFF` badge and the `Sign Out` action only (`EN/VI` and `Light/Dark` controls remain in `mobile-account-settings`). (`OQ-04` = A.)
- **FR-009 (Bilingual & Theme Support):** Render all `MS-01` copy, validation messages, API error mappings, and tab labels in English (default on first launch) and Vietnamese (`MOB-UI-006`). Support System (default), Light, and Dark palettes using semantic theme tokens only (`MOB-UI-001`, `MOB-UI-005`).

## Business Rules (BR)

- **BR-001 (Staff-Only Access):** Only `user.role === "STAFF"` may hold an active mobile session (`docs/client/mobile/experience-map.md`).
- **BR-002 (Email Validation):** Trim leading/trailing whitespace; require non-blank valid email format, max 254 characters (`authentication-and-session-management.md`).
- **BR-003 (Login Password Validation):** Require non-blank password, max 255 characters. Do not apply complexity rules at login.
- **BR-004 (New Password Policy):** Temporary-password replacement requires 8–255 characters, at least 1 uppercase letter, 1 lowercase letter, 1 digit, 1 special character (`[!@#$%^&*(),.?":{}|<>]`), confirmation match, and MUST differ from `currentPassword` (`password-reset.md`).
- **BR-005 (Single-Use Temporary Password):** If `POST /api/v1/auth/password/temporary` returns `400` (account no longer has a temporary password), inform the user and offer returning to Login (`password-reset.md`).
- **BR-006 (No Anti-Enumeration Leak):** On `401` login failure, show a generic invalid email/password message; never distinguish unknown email from wrong password.
- **BR-007 (Refresh Token Rotation):** Each successful `POST /api/v1/auth/refresh` permanently revokes the previous refresh token. Always overwrite stored `refreshToken` with the newly returned value immediately.
- **BR-008 (Preserved Local Data on Auth Loss):** Session expiry or logout MUST NOT silently wipe local offline attendance queues (`mobile_sync_queue`) or cached keys/workshops belonging to SQLite (`ui-design.md`, `source-structure.md`).
- **BR-009 (Rate Limit & Fail-Closed Respect):** Auth endpoints are limited to 20 req/60s/IP (`429`) and may fail closed when Redis is unavailable (`503`). Never auto-retry auth mutations in a loop; surface `Retry-After` guidance when provided.

## Endpoint, Payload, Error Mapping & Local Storage

### HTTP Endpoint Mapping

| Operation                 | Method & Path                          |  Auth  | Request Payload                           | Success Response (`data`)                                                                                                     |
| ------------------------- | -------------------------------------- | :----: | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Login                     | `POST /api/v1/auth/login`              | Public | `{ email, password }`                     | `200`: `{ accessToken, refreshToken, tokenType, expiresIn, user }`                                                            |
| Temporary Password Change | `POST /api/v1/auth/password/temporary` | Public | `{ email, currentPassword, newPassword }` | `200`: `{ accessToken, refreshToken, tokenType, expiresIn, user }`                                                            |
| Request Reset OTP         | `POST /api/v1/auth/otp/resend`         | Public | `{ email, purpose: "PASSWORD_RESET" }`    | `200` (no `data`)                                                                                                             |
| Reset Password w/ OTP     | `POST /api/v1/auth/password/reset`     | Public | `{ email, otp, newPassword }`             | `200` (no `data`; redirects to Login)                                                                                         |
| Refresh Token             | `POST /api/v1/auth/refresh`            | Public | `{ refreshToken }`                        | `200`: `{ accessToken, refreshToken, tokenType, expiresIn }`                                                                  |
| Logout                    | `POST /api/v1/auth/logout`             | Bearer | `{ refreshToken }`                        | `204 No Content`                                                                                                              |
| Current Profile (Restore) | `GET /api/v1/users/me`                 | Bearer | —                                         | `200`: `UserProfile` (`id, email, fullName, role, phoneNumber?, avatarUrl?, lastLoginAt?, organizationId?, studentRecordId?`) |

### RFC 7807 Error Mapping

| HTTP / `error.type`                                | Affected Operations   | Client Behavior & User-Facing Feedback                                                                         |
| -------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------- |
| `401 urn:unihub:error:unauthorized`                | Login                 | Inline generic error: invalid email or password (`BR-006`). Clear password error on edit.                      |
| `401 urn:unihub:error:unauthorized`                | Temporary PW          | Inline error: invalid email or temporary password; allow returning to Login.                                   |
| `401 urn:unihub:error:unauthorized`                | Refresh / Restore     | Clear auth tokens, preserve SQLite data, navigate to Login with session-expired banner.                        |
| `403 urn:unihub:error:account-disabled`            | Login                 | Inline danger alert: account is disabled; contact organization administrator.                                  |
| `403 urn:unihub:error:temporary-password`          | Login                 | Navigate to Temporary Password Change screen (`FR-003`) with in-memory `email` + `currentPassword`.            |
| `400 urn:unihub:error:bad-request`                 | Temporary PW          | Show message that account no longer uses a temporary password + button back to Login (`BR-005`).               |
| `404 urn:unihub:error:not-found`                   | Forgot PW (OTP/Reset) | Show localized message indicating no account was found for the email.                                          |
| `422 urn:unihub:error:validation`                  | Login / Temp / Reset  | Map `validationErrors` / field errors (including invalid/expired/consumed OTP) to inline messages; keep input. |
| `429 urn:unihub:error:rate-limited`                | Any auth call         | Show warning banner with `Retry-After` seconds if present; do not auto-retry.                                  |
| `503 urn:unihub:error:service-unavailable`         | Any auth call         | Show recoverable service-unavailable banner with manual `Retry` button (`Retry-After` hint).                   |
| `500 urn:unihub:error:internal`                    | Any                   | Show generic unexpected error banner with manual `Retry` action (never expose stack/trace internals to UI).    |
| Network error (`isNetworkError: true`, status `0`) | Any                   | Show offline/connection error banner with manual `Retry`; on startup/logout apply `OQ-02`/`OQ-03`.             |

### Required Transport Enhancement (`src/shared/transport/`)

- Parse `Retry-After` response header (seconds) into `ApiError.retryAfterSeconds?: number`.
- Add optional single-flight `onUnauthorized` / refresh hook in `httpClient` so protected endpoints refresh cleanly once without circular imports between `shared/` and `features/auth/`.

### Local Storage (No New SQLite Tables)

`mobile-access` does **not** add or alter any table in `docs/client/mobile/database-schema.md` (`mobile_assigned_workshops`, `mobile_public_keys`, `mobile_sync_queue`). Persistence uses `expo-secure-store` via `src/shared/platform/secureStorage.ts`:

| Key                        | Purpose                                                                                                        | Cleared on Logout / Expiry? |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- | :-------------------------: |
| `unihub.auth.accessToken`  | Current RS256 JWT access token                                                                                 |             Yes             |
| `unihub.auth.refreshToken` | Current opaque refresh token                                                                                   |             Yes             |
| `unihub.auth.cachedUser`   | Minimal non-secret cached `STAFF` profile (`id, email, fullName, role, organizationId`) for offline cold-start |             Yes             |
| `unihub.pref.locale`       | Persisted language (`"en"` \| `"vi"`)                                                                          |             No              |
| `unihub.pref.theme`        | Persisted theme (`"system"` \| `"light"` \| `"dark"`)                                                          |             No              |

## User Flow and UI State Matrix (`MS-01`)

| Screen / Action         | State / Scenario                                         | Expected Behavior                                                                                                                                                                                                                      | Rule References                  |
| ----------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| App Startup             | `initial` / `loading`                                    | Centered UniHub logo + subtle loading indicator on `canvas` while hydrating preferences & checking session.                                                                                                                            | `MOB-UI-002`, `MOB-UI-005`       |
| App Startup             | `session-expiry` (refresh `401`)                         | Clear tokens, preserve SQLite, open Login with dismissible warning banner explaining session expired.                                                                                                                                  | `MOB-UI-010`, `BR-008`           |
| App Startup             | `offline` (no network with stored tokens)                | If cached `STAFF` profile exists, enter shell in offline-restored state (`isOfflineRestored: true`) with offline status indicator and re-validate on reconnect; otherwise stay on Login with retry.                                    | `MOB-UI-004`, `MOB-UI-010`       |
| Login (`MS-01`)         | `initial`                                                | Centered `BrandLogo` + `STAFF` pill, Email & Password fields (show/hide toggle), `Sign In` button (48 pt), _Forgot password?_ link. No meaningless empty state.                                                                        | `MOB-UI-002`, `MOB-UI-009`       |
| Login (`MS-01`)         | `loading`                                                | `Sign In` shows `ActivityIndicator` preserving width; inputs/buttons disabled to prevent double submit.                                                                                                                                | `MOB-UI-009`                     |
| Login (`MS-01`)         | `invalid-input`                                          | Client-side inline errors beneath email/password; submit blocked until valid.                                                                                                                                                          | `BR-002`, `BR-003`               |
| Login (`MS-01`)         | `error` (`401` / `403` disabled / `429` / `503` / `500`) | Persistent inline banner with clear recovery message & `Retry` when transient.                                                                                                                                                         | `MOB-UI-010`, `BR-006`, `BR-009` |
| Login (`MS-01`)         | `wrong-role` (`STUDENT` / `ORGANIZER`)                   | Warning/danger callout explaining Check-in Staff only + guidance to UniHub Web; do NOT enter shell.                                                                                                                                    | `BR-001`, `MOB-UI-010`           |
| Login (`MS-01`)         | `offline`                                                | Detect network failure on submit; show offline banner with `Retry` keeping typed email.                                                                                                                                                | `MOB-UI-010`                     |
| Login (`MS-01`)         | `success` (`STAFF`)                                      | Store tokens, update auth context, navigate to `Workshops` tab in authenticated shell.                                                                                                                                                 | `MOB-UI-003`                     |
| Login (`MS-01`)         | `forgot-password` (in-app OTP reset)                     | Opens 2-step in-app OTP reset screen (`FR-004`): request OTP (`POST /api/v1/auth/otp/resend`), optional _Change email_, 60s resend cooldown, reset password (`POST /api/v1/auth/password/reset`), return to Login with success notice. | `FR-004`, `MOB-UI-010`           |
| Temp Password (`MS-01`) | `initial` / `invalid-input`                              | Blocking screen showing live password requirements checklist (`BR-004`), New Password & Confirm Password fields (with toggle), Submit CTA, and _Back to Login_ link.                                                                   | `MOB-UI-009`, `BR-004`           |
| Temp Password (`MS-01`) | `loading` / `error` / `retry`                            | Spinner during submit; map `400`/`401`/`422`/`429`/`503`/network errors with clear recovery path.                                                                                                                                      | `MOB-UI-010`, `BR-005`           |
| Temp Password (`MS-01`) | `success` (`STAFF`)                                      | Store issued session, clear in-memory `currentPassword`, enter authenticated shell.                                                                                                                                                    | `FR-003`, `BR-001`               |
| Authenticated Shell     | `empty` (placeholder tabs)                               | 3 tabs (`Workshops`, `Notifications`, `Account`) with `lucide-react-native` icons (`CalendarCheck`, `Bell`, `User`); `Account` displays current user name/email/`STAFF` badge and `Sign Out` button.                                   | `MOB-UI-003`, `MOB-UI-008`       |
| Sign Out                | `loading` / `offline` / `503` / `success`                | Always clear local session and return to Login; show non-blocking warning on Login if server logout failed.                                                                                                                            | `MOB-UI-011`, `BR-008`           |

> **Note on `permission` state:** `mobile-access` does not request Camera/Photos/Location permissions. Access gating is handled strictly by the `STAFF` role boundary (`FR-002`).

## Platform, Security and Offline Concerns

- **Sensitive Storage:** Access/refresh tokens live only in `expo-secure-store` (iOS Keychain / Android Keystore). Passwords are never persisted or logged.
- **No Sensitive Logging:** Never log tokens, passwords, or raw auth payloads in console logs or error messages.
- **Single-Flight Refresh & Concurrency:** Concurrent `401` responses share one in-flight refresh promise so rotated tokens are not accidentally invalidated by duplicate refresh calls.
- **Keyboard & Safe Areas:** Wrap Login and Temporary Password screens in `SafeAreaView` + `KeyboardAvoidingView` + `ScrollView` (`keyboardShouldPersistTaps="handled"`).
- **Android Back Button:** On Temporary Password screen, back navigates cleanly to Login and clears in-memory `currentPassword`. On Authenticated Shell root tabs, back does not return to Login.
- **Accessibility & Motion:** `accessibilityRole`, `accessibilityLabel`, `accessibilityState` on inputs, toggles, alerts, and buttons; readable at 130–150% OS font scale without clipping primary CTA text; respect `AccessibilityInfo.isReduceMotionEnabled()`.

## Acceptance Criteria

### Automated Tests (Jest + RNTL v14 — code-testable)

- **AC-001 (`FR-001`, `BR-002`, `BR-003`):** Given valid `STAFF` credentials, when user taps Sign In, then `POST /api/v1/auth/login` is called with trimmed email, tokens are stored in `SecureStorage`, and app transitions to authenticated state. Invalid email/empty fields show inline validation without calling the API.
- **AC-002 (`FR-002`, `BR-001`):** Given login returns `200` with `role: "STUDENT"` or `"ORGANIZER"`, then tokens are NOT stored, a best-effort `POST /api/v1/auth/logout` is fired with the returned `refreshToken` (non-blocking), shell is NOT entered, and unsupported-role warning is displayed.
- **AC-003 (`FR-003`, `BR-004`, `BR-005`):** Given login returns `403 urn:unihub:error:temporary-password`, then app routes to Temporary Password Change; invalid/mismatched/identical passwords are rejected client-side; valid submission calls `POST /api/v1/auth/password/temporary` and establishes session for `STAFF` (or blocks non-staff). `400` offers returning to Login.
- **AC-004 (`FR-004`):** Given user taps _Forgot password?_, then app navigates to the in-app OTP reset screen; Step 1 sends `POST /api/v1/auth/otp/resend` (`purpose: "PASSWORD_RESET"`), Step 2 validates 6-digit OTP and password policy, sends `POST /api/v1/auth/password/reset`, and returns to Login with a success notice.
- **AC-005 (`FR-005`, `FR-006`, `BR-007`, `BR-008`):** Given two parallel protected requests receive `401`, then `POST /api/v1/auth/refresh` is called exactly once, rotated tokens replace stored values, and both requests retry once. If refresh fails with `401`, tokens are cleared and Login shows session-expired notice.
- **AC-006 (`FR-007`, `BR-008`):** Given authenticated user triggers Sign Out, then `POST /api/v1/auth/logout` sends `{ refreshToken }`, local auth keys (`accessToken`, `refreshToken`, `cachedUser`) are deleted, query cache is cleared, and app returns to Login — even on network failure or `503` (showing a non-blocking warning banner on Login).
- **AC-007 (`BR-006`, `BR-009`):** Given `401`, `403` disabled, `422`, `429` (with `Retry-After`), `503`, `500`, or network failure, then the matching localized error message and recovery action render without leaking raw stack traces.
- **AC-008 (`FR-009`):** Given locale is switched between `en` (default) and `vi`, all `MS-01` strings switch with no missing translation keys; Light and Dark palettes render using semantic tokens.

### Physical-Device Verification (Expo Go — manual / human check)

- **DEV-001:** Launch in Expo Go on physical Android/iOS device; verify UniHub logo/wordmark/`STAFF` badge, spacing, and contrast in both Light and Dark themes (`MOB-UI-001`, `MOB-UI-002`, `MOB-UI-005`).
- **DEV-002:** Verify Login and Temporary Password forms with on-screen keyboard open (`KeyboardAvoidingView`, scroll, focus ring, show/hide password toggle, Android hardware Back) (`MOB-UI-009`).
- **DEV-003:** Verify full EN/VI copy has no awkward truncation or overflow at default and increased OS font scaling (130–150%) (`MOB-UI-006`, `MOB-UI-012`).
- **DEV-004:** Against live backend, verify real `STAFF` login, wrong-role (`STUDENT`/`ORGANIZER`) rejection, temporary-password flow, in-app OTP forgot-password reset, force-close + relaunch session restore, and logout.
- **DEV-005:** Toggle Airplane Mode / disconnect network during login, relaunch, and logout; verify clear offline feedback and token/queue safety per `OQ-02`/`OQ-03`.

## Baseline References and Scoped Design Additions

- **UI Rules Referenced:** `MOB-UI-001` through `MOB-UI-006`, `MOB-UI-009`, `MOB-UI-010`, `MOB-UI-011`, `MOB-UI-012` (`docs/client/mobile/ui-design.md`, Revision 1).
- **Scoped Exceptions:** `MOB-EX-001` (no `foundation-prototype/`); `mobile-access` runs direct `INTEGRATION` without a `MOCK` adapter or HTML prototype (`OQ-05` = A, recorded in `docs/client/mobile/feature-delivery.md`).
- **Local Design Details:** Show/hide password toggle uses `Eye`/`EyeOff` from `lucide-react-native` inside `TextInputField` (or a thin password input wrapper in `features/auth/ui/`). Password requirements checklist updates live as user types.

## Out of Scope and Dependencies

- **Out of Scope:** Account self-registration, profile edit/avatar upload, self-service password change while logged in, active sessions management (`mobile-account-settings`), workshop list/detail (`mobile-assigned-workshops`), offline QR prep/capture/sync (`mobile-offline-preparation`, `mobile-ticket-capture`, `mobile-attendance-sync`), notifications inbox (`mobile-notifications`).
- **Downstream Dependents:** `mobile-assigned-workshops`, `mobile-account-settings`, `mobile-notifications`.

## Approved Decisions (`OQ-01`–`OQ-05`)

All five open questions were approved as **Option A** on 2026-12-25:

- **`OQ-01` (A):** Wrong-role login (`200` for `STUDENT`/`ORGANIZER`) calls best-effort `POST /api/v1/auth/logout` with the returned `refreshToken` (non-blocking) and never stores tokens locally.
- **`OQ-02` (A):** Cache minimal `STAFF` profile in `unihub.auth.cachedUser` for offline cold-start (`isOfflineRestored: true`), re-validating with `GET /api/v1/users/me` when connectivity returns.
- **`OQ-03` (A):** Logout always clears local tokens/cache and returns to Login even when offline or on `503`, showing a non-blocking warning if server revocation failed.
- **`OQ-04` (A):** Build the minimal 3-tab shell (`Workshops`, `Notifications`, `Account` placeholder); `Account` shows user info + `Sign Out` only (`EN/VI` & `Light/Dark` controls belong to `mobile-account-settings`).
- **`OQ-05` (A):** Record direct `INTEGRATION` exception (no `MOCK` adapter, no HTML prototype) in `docs/client/mobile/feature-delivery.md`.
