# Task Plan: Staff Profile and Security (`mobile-account-settings`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `VERIFICATION_PENDING` (2026-12-26 — `T-01`–`T-06` implemented and automated checks PASS: 55 suites / 227 tests; awaiting live Expo Go device check)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [user-profile-management.md](../../../../contracts/http/features/user-profile-management.md) (`APPROVED`), [active-session-management.md](../../../../contracts/http/features/active-session-management.md) (`APPROVED`), [authentication-and-session-management.md](../../../../contracts/http/features/authentication-and-session-management.md) (`APPROVED`)<br>
> **Hard Prerequisites:** `mobile-access` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #76)

## Dependency Order

- **Phase A — Foundation Fixes, Schemas, Error Mapper & HTTP Adapters (TDD):** `T-01` → `T-02`.
- **Phase B — Auth User Snapshot Sync & Unsent Queue User Count:** `T-03`.
- **Phase C — Account Overview/Preferences, Edit Profile, Change Password, Active Sessions & Route Integration:** `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run format:check` and `npm run verify` (`lint` + `typecheck` + `test`).

## Phase A — Foundation Fixes, Schemas, Error Mapper & HTTP Adapters (TDD)

- [x] **T-01: Preference persistence (`ThemeProvider`/`AppProviders`), `httpClient` `FormData` support & EN/VI copy**
  - **Depends on:** None
  - **Goal:** Fix `ThemeProvider` to sync `initialPreference` after mount, persist `theme` and `locale` to `expo-secure-store` in `AppProviders` (`OQ-06` Option A), update `httpClient` to support `FormData` bodies without `JSON.stringify` or overriding `Content-Type` (needed for `POST /api/v1/users/me/avatar`), and add full EN/VI dictionary keys for `MS-02`.
  - **File scope:**
    - `apps/mobile/src/shared/theme/ThemeProvider.tsx`
    - `apps/mobile/src/shared/theme/ThemeProvider.test.tsx`
    - `apps/mobile/src/shared/transport/httpClient.ts`
    - `apps/mobile/src/shared/transport/httpClient.test.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - `ThemeProvider` reflects updated `initialPreference` after async hydration and invokes `onPreferenceChange` when switched.
    - `httpClient` passes `FormData` body directly to `fetch` without setting `Content-Type: application/json`, while preserving JSON behavior for plain objects.
    - EN/VI translation parity covers profile header/edit, avatar picker & permission rationale, preferences, change password policy, active sessions & confirmations, Sign Out unsent-queue warning, offline hints, and RFC 7807 errors.
  - **AC covered:** `AC-002`, `AC-003`, `AC-007`.
  - **Device check:** `DEV-003` (force-close & relaunch preserves theme and language).

- [x] **T-02: Account validation schemas, RFC 7807 error mapper & HTTP adapters (`features/auth/`)**
  - **Depends on:** `T-01`
  - **Goal:** Inside `src/features/auth/` (`OQ-04` Option A), define client models (`ActiveSession`, `SessionsPage`, `UpdateProfileInput`, `ChangePasswordInput`, `AvatarFileInput`), Zod schemas (`updateProfileSchema`, `changePasswordSchema`, `avatarFileSchema`), RFC 7807 error mapper (`400`, `401`, `404`, `422` field errors, `429`/`503` `Retry-After`, `500`, network `0`), and extend `authService` / `authHttpAdapter` for `PATCH /users/me`, `POST /users/me/avatar`, `POST /users/me/password`, `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, and `DELETE /auth/sessions`.
  - **File scope:**
    - `apps/mobile/src/features/auth/model/accountTypes.ts`
    - `apps/mobile/src/features/auth/model/accountSchemas.ts`
    - `apps/mobile/src/features/auth/model/accountSchemas.test.ts`
    - `apps/mobile/src/features/auth/model/accountErrorMapper.ts`
    - `apps/mobile/src/features/auth/model/accountErrorMapper.test.ts`
    - `apps/mobile/src/features/auth/services/authService.ts`
    - `apps/mobile/src/features/auth/data/http/authHttpAdapter.ts`
    - `apps/mobile/src/features/auth/data/http/authHttpAdapter.test.ts`
  - **Test-first:**
    - `updateProfileSchema` trims `fullName` (1–200 chars), validates `phoneNumber` regex `^\+?[0-9]{8,15}$` (max 20) or `null` to clear, requires ≥ 1 changed field, and strips/rejects immutable fields (`email`, `role`, `id`, `avatarUrl`).
    - `avatarFileSchema` accepts JPEG/JPG/PNG/WebP ≤ 5,242,880 bytes and rejects oversized/unsupported MIME or extension.
    - `changePasswordSchema` enforces `evaluatePasswordPolicy` (8–255, upper/lower/digit/special, differs from current) and `confirmPassword` match.
    - `accountErrorMapper` maps `0`, `400`, `401`, `404`, `422` (parsing `validationErrors` per field), `429` (`retryAfterSeconds`), `500`, and `503` (`retryAfterSeconds`).
    - `authHttpAdapter` sends correct paths, methods, `FormData` part `"file"`, `cursor`/`size` query params, handles `204 No Content`, and validates `@JsonInclude(NON_NULL)` payloads with `zod`.
  - **AC covered:** `AC-001`, `AC-002`, `AC-004`, `AC-005`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-004`.

## Phase B — Auth User Snapshot Sync & Unsent Queue User Count

- [x] **T-03: Extend `CachedStaffUser` / `AuthProvider` profile sync & `syncQueueLocalStore.countPendingForUser`**
  - **Depends on:** `T-02`
  - **Goal:** Add optional `phoneNumber`, `avatarUrl`, `lastLoginAt` to `CachedStaffUser` so offline profile display stays accurate; expose profile actions (`refreshProfile`, `updateProfile`, `uploadAvatar`, `changePassword`, `listSessions`, `revokeSession`, `revokeOtherSessions`) or `setAuthenticatedUser` from `AuthProvider` so updates reflect immediately app-wide; add read-only `countPendingForUser(ownerUserId)` to `syncQueueLocalStore` summing `PENDING` + `FAILED` across all workshops for the user.
  - **File scope:**
    - `apps/mobile/src/features/auth/model/authTypes.ts`
    - `apps/mobile/src/features/auth/data/local/authSessionStore.ts`
    - `apps/mobile/src/features/auth/data/local/authSessionStore.test.ts`
    - `apps/mobile/src/features/auth/services/AuthProvider.tsx`
    - `apps/mobile/src/features/auth/services/AuthProvider.test.tsx` (if not present, create focused test)
    - `apps/mobile/src/features/auth/index.ts`
    - `apps/mobile/src/features/attendance/data/local/syncQueueLocalStore.ts`
    - `apps/mobile/src/features/attendance/data/local/syncQueueLocalStore.test.ts`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first:**
    - `authSessionStore` round-trips optional `phoneNumber`, `avatarUrl`, `lastLoginAt` in `cachedUser` and omits undefined values safely.
    - `AuthProvider.updateProfile` / `uploadAvatar` updates authenticated state and `cachedUser` on `200 OK`, and preserves prior state on error.
    - `syncQueueLocalStore.countPendingForUser(ownerUserId)` counts `PENDING` + `FAILED` across multiple workshops strictly for that `owner_user_id`, ignoring `SUCCESS`/`ALREADY_USED`/`INVALID_TICKET` and other users (`BR-001`, `BR-003`).
  - **AC covered:** `AC-001`, `AC-006`.
  - **Device check:** `DEV-001`, `DEV-005`.

## Phase C — Screens (`MS-02`), Sub-Screens & Route Integration

- [x] **T-04: `AccountScreen` (`MS-02`) — Profile Header, Avatar Picker, Preferences & Sign Out Queue Guard**
  - **Depends on:** `T-01`, `T-03`
  - **Goal:** Build the main Account screen and reusable components (`AvatarPickerButton`, `SegmentedControl`, `ConfirmActionModal`) supporting profile refresh, avatar picker (Gallery + Camera via `expo-image-picker`, `1:1` crop, client validation, permission rationale + `Open Settings` per `OQ-05` Option A), organization name lookup from cached workshops (`OQ-03` Option A), offline-ready Theme/Language toggles, navigation rows (`Edit Profile`, `Change Password`, `Active Sessions`), and Sign Out with unsent-queue warning modal (`OQ-01` Option A — never wipes `mobile_sync_queue`).
  - **File scope:**
    - `apps/mobile/src/features/auth/ui/AvatarPickerButton.tsx`
    - `apps/mobile/src/features/auth/ui/SegmentedControl.tsx`
    - `apps/mobile/src/features/auth/ui/ConfirmActionModal.tsx`
    - `apps/mobile/src/features/auth/screens/AccountScreen.tsx`
    - `apps/mobile/src/features/auth/screens/AccountScreen.test.tsx`
    - `apps/mobile/src/features/auth/index.ts`
    - `apps/mobile/app.json` (only if `expo-image-picker` plugin permission descriptions are needed)
  - **Test-first (RNTL v14):**
    - Displays initials fallback when `avatarUrl` absent, `STAFF` badge, org name when supplied (omitted when absent, never raw UUID), and offline badge when `!isOnline`.
    - Theme/Language segmented controls call setters while offline and have accessible roles/states.
    - Avatar picker rejects > 5 MB / unsupported format and shows permission-denied guidance with `Open Settings`.
    - Sign Out with `pendingSyncCount > 0` shows modal with exact count, offers `Go to Workshops` and `Sign out anyway (keep local queue)`, and invokes `onSignOut` only on confirm.
  - **AC covered:** `AC-002`, `AC-003`, `AC-006`, `AC-007`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-003`, `DEV-005`.

- [x] **T-05: `EditProfileScreen`, `ChangePasswordScreen` & `ActiveSessionsScreen`**
  - **Depends on:** `T-02`, `T-03`, `T-04`
  - **Goal:** Build the three focused security/profile sub-screens with `KeyboardAvoidingView`, semantic theme tokens, EN/VI parity, and offline/error guards:
    - `EditProfileScreen`: editable `fullName` & `phoneNumber` (read-only `email`), disabled when offline or unchanged, clears `phoneNumber` via `null`.
    - `ChangePasswordScreen`: reuses `PasswordInputField` + `evaluatePasswordPolicy`, live checklist, field-level `422` mapping, `503` `Retry-After` banner, preserves current session on `200 OK`.
    - `ActiveSessionsScreen`: keyset-paginated list (`size = 20`, `Load more`, pull-to-refresh, `400` invalid-cursor single reset), `Current device` badge with Revoke hidden on `isCurrentSession` (`OQ-02` Option A), per-row `Revoke` & `Revoke all other sessions` with `ConfirmActionModal`, `404` stale-row cleanup, `503` fail-closed notice.
  - **File scope:**
    - `apps/mobile/src/features/auth/screens/EditProfileScreen.tsx`
    - `apps/mobile/src/features/auth/screens/EditProfileScreen.test.tsx`
    - `apps/mobile/src/features/auth/screens/ChangePasswordScreen.tsx`
    - `apps/mobile/src/features/auth/screens/ChangePasswordScreen.test.tsx`
    - `apps/mobile/src/features/auth/screens/ActiveSessionsScreen.tsx`
    - `apps/mobile/src/features/auth/screens/ActiveSessionsScreen.test.tsx`
    - `apps/mobile/src/features/auth/index.ts`
  - **Test-first (RNTL v14):**
    - `EditProfileScreen` disables save when unchanged/offline, sends `phoneNumber: null` when cleared, renders `422` errors, and shows success callback.
    - `ChangePasswordScreen` shows live policy checklist, blocks mismatching confirm password, maps `422` wrong current password, handles `503` `Retry-After`, and clears inputs on success.
    - `ActiveSessionsScreen` renders `loading`, `empty` (no other sessions), `error`, `offline`, `Load more`, hides revoke on `isCurrentSession`, confirms before single/bulk revoke, and removes stale row on `404`.
  - **AC covered:** `AC-001`, `AC-004`, `AC-005`, `AC-007`.
  - **Device check:** `DEV-001`, `DEV-004`, `DEV-005`.

- [x] **T-06: Wire Expo Router routes (`src/app/(tabs)/account.tsx` & `src/app/account/*`) and verify**
  - **Depends on:** `T-04`, `T-05`
  - **Goal:** Replace the placeholder in `src/app/(tabs)/account.tsx` with `AccountScreen` wired to `useAuth()`, `syncQueueLocalStore.countPendingForUser`, and cached `organizationName` lookup (via `WorkshopsProvider` / bootstrap); add thin route wrappers `src/app/account/edit-profile.tsx`, `src/app/account/change-password.tsx`, and `src/app/account/sessions.tsx` inside the authenticated stack. Run full format/lint/typecheck/test verification.
  - **File scope:**
    - `apps/mobile/src/app/(tabs)/account.tsx`
    - `apps/mobile/src/app/account/edit-profile.tsx`
    - `apps/mobile/src/app/account/change-password.tsx`
    - `apps/mobile/src/app/account/sessions.tsx`
    - `apps/mobile/src/app/_layout.tsx` (if route stack header/screen registration needed)
  - **Test-first / Verification:**
    - Confirm `src/app/` contains routing/composition only with no forbidden cross-layer imports.
    - Run from `apps/mobile/`: `npm run format:check` and `npm run verify` (`lint` + `typecheck` + `test`).
  - **AC covered:** `AC-001`–`AC-008`.
  - **Device check:** `DEV-001`–`DEV-005` (Expo Go SDK 58 live check: profile & edit/clear phone, avatar gallery/camera + permission denied + > 5 MB rejection, theme & language relaunch persistence, password change & `422`, active sessions pagination & single/bulk revoke, offline guard & Sign Out unsent-queue retention across re-login, Light/Dark, EN/VI, font scale).

## Verification Matrix

| Requirement / Scenario                                     | Automated (Jest + RNTL v14) | Physical Device (Expo Go) | Human Review       |
| ---------------------------------------------------------- | --------------------------- | ------------------------- | ------------------ |
| `AC-001` Profile read/edit (`PATCH /users/me`, non-null)   | `T-02`, `T-03`, `T-05`      | `DEV-001`                 | Contract alignment |
| `AC-002` `FormData` upload & avatar client validation      | `T-01`, `T-02`, `T-04`      | `DEV-002`                 | Permission/UX      |
| `AC-003` Offline-ready theme & language persistence        | `T-01`, `T-04`              | `DEV-003` relaunch        | Theme/i18n parity  |
| `AC-004` Change password policy, `422` & `503` fail-closed | `T-02`, `T-05`              | `DEV-004`                 | Security UX        |
| `AC-005` Active sessions pagination & confirmed revoke     | `T-02`, `T-05`              | `DEV-004`                 | Session safety     |
| `AC-006` User-scoped unsent queue guard on Sign Out        | `T-03`, `T-04`, `T-06`      | `DEV-005`                 | Queue retention    |
| `AC-007` `MS-02` states, EN/VI & Light/Dark accessibility  | `T-01`, `T-04`, `T-05`      | `DEV-001`–`DEV-005`       | Visual sign-off    |
| `AC-008` Route composition & ESLint import boundaries      | `T-06`                      | `DEV-001`–`DEV-005`       | Architecture check |
