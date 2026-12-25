# Task Plan: Staff Access and Session (`mobile-access`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `COMPLETED` (`T-01`–`T-06` implemented and verified on `feat/mobile-access`, PR #76)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED` 2026-12-25), `docs/client/mobile/ui-design.md` (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **Source Guide:** `docs/client/mobile/source-structure.md` (`src/shared/`, `src/features/auth/`, `src/bootstrap/`, `src/app/`)

## Dependency Order

- **Hard capability prerequisites:** None.
- **Source owners:**
  - `src/shared/transport/`, `src/shared/platform/`, `src/shared/i18n/` — reusable HTTP, storage, and EN/VI dictionary primitives.
  - `src/features/auth/` — auth domain types/schemas, error mapper, HTTP adapter, local token/profile store, session hook/context, and `MS-01` screens/UI.
  - `src/bootstrap/` — app-level composition wiring `httpClient`, `SecureStorage`, `auth` adapter, startup restore, `locale`/`theme` hydration, and navigation policy.
  - `src/app/` — thin Expo Router routes/layouts only (`_layout.tsx`, `index.tsx`, `(auth)/`, `(tabs)/`).
- **Execution order:** `T-01` → `T-02` → `T-03` → `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run verify` (`lint` + `typecheck` + `test`).

## Vertical Slices (TDD Order)

- [x] **T-01: Shared transport `Retry-After` + single-flight `401` hook & `cachedUser` key**
  - **Depends on:** None
  - **Goal:** Prepare `shared/` transport and storage primitives without introducing circular imports into `features/`.
  - **File scope:**
    - `apps/mobile/src/shared/transport/apiError.ts`
    - `apps/mobile/src/shared/transport/httpClient.ts`
    - `apps/mobile/src/shared/transport/httpClient.test.ts`
    - `apps/mobile/src/shared/platform/secureStorage.ts`
  - **Test-first:**
    - Parses numeric `Retry-After` header into `ApiError.retryAfterSeconds` on `429`/`503`.
    - When two parallel requests return `401`, invokes `onUnauthorized` (refresh callback) **exactly once**, attaches the new Bearer token, and retries both requests once.
    - When `onUnauthorized` returns `null`/fails, propagates the original `401` without infinite retry.
    - Requests with `skipAuth: true` or `skipAuthRefresh: true` never trigger `onUnauthorized`.
  - **AC covered:** `AC-005`, `AC-007` (`BR-007`, `BR-009`).
  - **Live device check:** None (covered by unit tests; exercised indirectly in `DEV-004`/`DEV-005`).

- [x] **T-02: `features/auth` domain models, Zod schemas, error mapper & EN/VI copy**
  - **Depends on:** `T-01`
  - **Goal:** Define client-owned auth types, discriminated union session state, strict Zod validation (`BR-002`–`BR-004`), RFC 7807 error mapping, and bilingual translation keys (`MOB-UI-006`).
  - **File scope:**
    - `apps/mobile/src/features/auth/model/authTypes.ts`
    - `apps/mobile/src/features/auth/model/authSchemas.ts`
    - `apps/mobile/src/features/auth/model/authSchemas.test.ts`
    - `apps/mobile/src/features/auth/model/authErrorMapper.ts`
    - `apps/mobile/src/features/auth/model/authErrorMapper.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - `loginSchema`: trims email, rejects empty/invalid/>254 chars email, rejects empty/>255 chars password, does NOT apply complexity rules at login.
    - `temporaryPasswordSchema`: enforces 8–255 chars, upper/lower/digit/special (`[!@#$%^&*(),.?":{}|<>]`), confirm match, and `newPassword !== currentPassword`; exposes live checklist flags.
    - `mapAuthError`: maps `401` login (generic anti-enumeration), `401` temp-pw, `403` `account-disabled`, `403` `temporary-password` (typed redirect flag), `400` temp-pw, `422` validationErrors, `429` (`retryAfterSeconds`), `503`, `500`, and network error to localized translation keys.
    - EN/VI dictionary parity test passes with zero missing keys.
  - **AC covered:** `AC-001`, `AC-003`, `AC-007`, `AC-008` (`BR-002`–`BR-006`, `BR-009`).
  - **Live device check:** Verified visually in `DEV-003` (EN/VI copy & font scaling).

- [x] **T-03: `features/auth` HTTP adapter & SecureStore session store**
  - **Depends on:** `T-01`, `T-02`
  - **Goal:** Implement contract-compliant HTTP calls and secure token/cached-profile persistence behind feature interfaces.
  - **File scope:**
    - `apps/mobile/src/features/auth/services/authService.ts`
    - `apps/mobile/src/features/auth/data/http/authHttpAdapter.ts`
    - `apps/mobile/src/features/auth/data/http/authHttpAdapter.test.ts`
    - `apps/mobile/src/features/auth/data/http/index.ts`
    - `apps/mobile/src/features/auth/data/local/authSessionStore.ts`
    - `apps/mobile/src/features/auth/data/local/authSessionStore.test.ts`
    - `apps/mobile/src/features/auth/data/local/index.ts`
  - **Test-first:**
    - `authHttpAdapter`: verifies paths/methods/bodies/`skipAuth` flags for `POST /api/v1/auth/login`, `POST /api/v1/auth/password/temporary`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` (sends `{ refreshToken }`), and `GET /api/v1/users/me`. Validates response shapes with Zod.
    - `authSessionStore`: saves/reads/clears `accessToken`, `refreshToken`, and minimal `cachedUser` (`id, email, fullName, role, organizationId`); ignores corrupt JSON in `cachedUser`; never touches `locale`/`theme` keys or SQLite.
  - **AC covered:** `AC-001`, `AC-002`, `AC-005`, `AC-006` (`BR-001`, `BR-007`, `BR-008`).
  - **Live device check:** Exercised against real backend & Keychain/Keystore in `DEV-004`/`DEV-005`.

- [x] **T-04: Auth session controller/provider & `bootstrap/` composition**
  - **Depends on:** `T-03`
  - **Goal:** Wire `AuthProvider` state machine (`initializing`, `unauthenticated`, `temporary-password-required`, `authenticated`, with `isOfflineRestored` and non-destructive `notice`) plus `bootstrap/` factory and `locale`/`theme` hydration.
  - **File scope:**
    - `apps/mobile/src/features/auth/services/AuthProvider.tsx`
    - `apps/mobile/src/features/auth/services/AuthProvider.test.tsx`
    - `apps/mobile/src/features/auth/index.ts`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
  - **Test-first:**
    - Valid `STAFF` login stores tokens + `cachedUser` and sets `authenticated`.
    - `STUDENT`/`ORGANIZER` login (`200`) does NOT store tokens, fires best-effort `logout(refreshToken)` (ignoring failure), and stays `unauthenticated` with unsupported-role notice (`OQ-01`).
    - `403 temporary-password` transitions to `temporary-password-required` keeping `email` + `currentPassword` in memory only; clearing/back wipes password.
    - Startup restore: valid `/users/me` → `authenticated`; `401` + valid refresh → rotated tokens + `authenticated`; refresh `401` → clears auth keys, stays `unauthenticated` with `session-expired` notice; network error + stored tokens + cached `STAFF` user → `authenticated` with `isOfflineRestored: true` (`OQ-02`).
    - Logout always calls `logout(refreshToken)`, clears auth keys + `QueryClient` cache, and returns to `unauthenticated` even on offline/`503` (with non-blocking warning notice) (`OQ-03`).
    - `AppProviders` hydrates persisted `locale` and `theme` from `SecureStorage`.
  - **AC covered:** `AC-001`–`AC-006`, `AC-008` (`FR-001`–`FR-007`).
  - **Live device check:** Force-close + relaunch & Airplane Mode restore/logout in `DEV-004`/`DEV-005`.

- [x] **T-05: `MS-01` UI components & screens (`LoginScreen`, `TemporaryPasswordScreen`)**
  - **Depends on:** `T-02`, `T-04`
  - **Goal:** Build accessible, theme-aware, EN/VI screens following `ui-design.md` (`MOB-UI-001`, `002`, `005`, `006`, `009`, `010`, `012`).
  - **File scope:**
    - `apps/mobile/src/features/auth/ui/PasswordInputField.tsx`
    - `apps/mobile/src/features/auth/ui/InlineNotice.tsx`
    - `apps/mobile/src/features/auth/screens/LoginScreen.tsx`
    - `apps/mobile/src/features/auth/screens/LoginScreen.test.tsx`
    - `apps/mobile/src/features/auth/screens/TemporaryPasswordScreen.tsx`
    - `apps/mobile/src/features/auth/screens/TemporaryPasswordScreen.test.tsx`
    - `apps/mobile/src/features/auth/index.ts`
  - **Test-first (RNTL v14 async `render`):**
    - `LoginScreen`: renders logo + `STAFF` pill, password show/hide toggle, inline validation errors, loading state disabling double submit, wrong-role warning, session-expired/logout-warning notices, and _Forgot password?_ navigating to the in-app OTP reset screen.
    - `TemporaryPasswordScreen`: shows live password policy checklist updating as user types, rejects mismatched/identical password, submits successfully, handles `400` with _Back to Login_, and clears in-memory password on back.
  - **AC covered:** `AC-001`–`AC-004`, `AC-007`, `AC-008`.
  - **Live device check:** `DEV-001`, `DEV-002`, `DEV-003` (Light/Dark contrast, keyboard avoidance, Android Back, font scale 130–150%, external URL handoff).

- [x] **T-06: Expo Router navigation shell (`(auth)` & 3-tab placeholder `(tabs)`)**
  - **Depends on:** `T-04`, `T-05`
  - **Goal:** Wire thin Expo Router routes enforcing auth redirects and minimal 3-tab shell (`Workshops`, `Notifications`, `Account` with user info + `Sign Out` per `OQ-04`).
  - **File scope:**
    - `apps/mobile/src/app/_layout.tsx`
    - `apps/mobile/src/app/index.tsx`
    - `apps/mobile/src/app/(auth)/_layout.tsx`
    - `apps/mobile/src/app/(auth)/login.tsx`
    - `apps/mobile/src/app/(auth)/forgot-password.tsx`
    - `apps/mobile/src/app/(auth)/temporary-password.tsx`
    - `apps/mobile/src/app/(tabs)/_layout.tsx`
    - `apps/mobile/src/app/(tabs)/workshops.tsx`
    - `apps/mobile/src/app/(tabs)/notifications.tsx`
    - `apps/mobile/src/app/(tabs)/account.tsx`
    - `apps/mobile/src/bootstrap/providers/AuthGate.tsx` _(or inside `_layout` routing guard)_
  - **Test-first:**
    - Verify route guard redirects: `unauthenticated` → `/(auth)/login`, `temporary-password-required` → `/(auth)/temporary-password`, `authenticated` → `/(tabs)/workshops`.
    - `Account` tab displays current staff name, email, `STAFF` badge, offline indicator when `isOfflineRestored`, and `Sign Out` button.
    - Existing `tests/tooling/smoke.test.tsx` continues to pass (update import only if `src/app/index.tsx` changes).
  - **AC covered:** `AC-001`, `AC-005`, `AC-006`, `AC-008` (`FR-008`, `MOB-UI-003`).
  - **Live device check:** `DEV-001`–`DEV-005` end-to-end on physical Android/iOS device in Expo Go.

## Verification Matrix

| Requirement / Scenario                          | Automated (Jest + RNTL v14)                                 | Physical Device (Expo Go)                        | Human Review    |
| ----------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------ | --------------- |
| `AC-001` Staff login & validation               | `T-02`, `T-03`, `T-04`, `T-05`                              | `DEV-004` real backend login                     | UX / copy       |
| `AC-002` Wrong-role gate + best-effort logout   | `T-03`, `T-04`, `T-05`                                      | `DEV-004` with `STUDENT`/`ORGANIZER` account     | Error tone      |
| `AC-003` Temporary password flow                | `T-02`, `T-03`, `T-04`, `T-05`                              | `DEV-002`, `DEV-004` keyboard & Android Back     | Checklist UX    |
| `AC-004` In-app OTP forgot-password reset       | `T-03`, `T-04` (+ follow-up in `mobile-assigned-workshops`) | `DEV-004` live OTP email + reset                 | Copy / UX       |
| `AC-005` Restore & single-flight refresh        | `T-01`, `T-03`, `T-04`                                      | `DEV-004`, `DEV-005` force-close + Airplane Mode | Offline pill    |
| `AC-006` Logout (incl. offline/`503`)           | `T-03`, `T-04`, `T-06`                                      | `DEV-005` offline logout warning                 | Notice clarity  |
| `AC-007` RFC 7807 error mapping & `Retry-After` | `T-01`, `T-02`, `T-05`                                      | `DEV-004` bad credentials / error                | Error clarity   |
| `AC-008` EN/VI & Light/Dark themes              | `T-02`, `T-05`                                              | `DEV-001`, `DEV-003` contrast & font scale       | Visual sign-off |

## Risks, Exclusions and Approval-Sensitive Changes

- **Risks:**
  - _Expo Go network access to local backend:_ On physical devices, `localhost` points to the phone itself — `EXPO_PUBLIC_API_BASE_URL` must use the host machine LAN IP or reachable tunnel during `DEV-004`.
  - _ESLint boundary enforcement:_ Keep `shared/` free of `features/` imports (`onUnauthorized` injected from `bootstrap/`).
  - _Refresh race condition:_ Handled via single-flight promise in `T-01` and verified with concurrent `401` test.
- **Exclusions:** No `MOCK` adapter, no HTML prototype, no SQLite schema changes, no active-session list / profile edit / avatar upload / theme or language switcher UI (`mobile-account-settings`).
- **Approval:** Human approved `tasks.md` (`T-01`–`T-06`) on 2026-12-25. Ready to begin TDD implementation on `feat/mobile-access`.
