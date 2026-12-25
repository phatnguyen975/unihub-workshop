# Task Plan: Assigned Workshop Selection (`mobile-assigned-workshops`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `COMPLETED` (2026-12-25 — Phase A `MA-FX-01`–`MA-FX-06` and Phase B/C `T-01`–`T-06` implemented, verified, and accepted)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contract:** [mobile-offline-checkin.md](../../../../contracts/http/features/mobile-offline-checkin.md) (`APPROVED`)<br>
> **Hard Prerequisite:** `mobile-access` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #76) — statuses untouched on this branch

## Dependency Order

- **Phase A — `mobile-access` Optimizations (execute first, separate focused slices):** `MA-FX-01` → `MA-FX-02` → `MA-FX-03` → `MA-FX-04` → `MA-FX-05` → `MA-FX-06`.
- **Phase B — Shared Platform Primitives (`expo-sqlite` + `expo-network`):** `T-01`.
- **Phase C — `features/workshops` Vertical Slices (TDD):** `T-02` → `T-03` → `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run verify` (`lint` + `typecheck` + `test`).

## Phase A — `mobile-access` Optimizations (Run First)

- [x] **MA-FX-01: Error mapper `404` (`forgot-password`) & `Retry-After` copy interpolation**
  - **Depends on:** None
  - **File scope:** `src/features/auth/model/authErrorMapper.ts`, `authErrorMapper.test.ts`, `src/shared/i18n/translations.ts`, `translations.test.ts`
  - **Test-first:** Map `404` in `forgot-password` context to explicit localized account-not-found key; keep `retryAfterSeconds` surfaced for `429` and `503` notices; verify EN/VI parity.
  - **AC covered:** `AC-001`.

- [x] **MA-FX-02: Wire live `getLocale` from `AppProviders` to `createAppServices`**
  - **Depends on:** None
  - **File scope:** `src/bootstrap/providers/AppProviders.tsx`, `src/bootstrap/services/createAppServices.ts`, `src/shared/i18n/I18nProvider.tsx` (if exposing locale change callback/ref)
  - **Test-first:** Verify `Accept-Language` header reflects active `"en"` / `"vi"` locale after hydration and toggle.
  - **AC covered:** `AC-001`.

- [x] **MA-FX-03: `ForgotPasswordScreen` — _Change email_ & 60s resend OTP cooldown**
  - **Depends on:** `MA-FX-01`
  - **File scope:** `src/features/auth/screens/ForgotPasswordScreen.tsx` (+ tests)
  - **Test-first:** Adding _Change email_ button on `step === "reset"` returns to `step === "email"` and resets cooldown; _Resend OTP_ shows 60s countdown disabled state after successful send; editing OTP/password clears field/submit errors.
  - **AC covered:** `AC-001`.

- [x] **MA-FX-04: `LoginScreen` — clear stale `submitError` on credential edit**
  - **Depends on:** `MA-FX-01`
  - **File scope:** `src/features/auth/screens/LoginScreen.tsx` (+ tests)
  - **Test-first:** Editing email or password clears stale `submitError` and resets `canRetry`; `429`/`503` renders `retryAfterSeconds` when available.
  - **AC covered:** `AC-001`.

- [x] **MA-FX-05: `TemporaryPasswordScreen` — `400` CTA emphasis & Android `BackHandler`**
  - **Depends on:** `MA-FX-01`
  - **File scope:** `src/features/auth/screens/TemporaryPasswordScreen.tsx` (+ tests)
  - **Test-first:** When `mapAuthError` returns `action === "back-to-login"` (`400`), promote _Back to Login_ to secondary/primary emphasis; pressing Android hardware Back invokes `cancelTemporaryPassword()` to clear in-memory password.
  - **AC covered:** `AC-001`.

- [x] **MA-FX-06: Export `PasswordResetInput` & auto-revalidate on reconnect**
  - **Depends on:** None
  - **File scope:** `src/features/auth/index.ts`, `src/features/auth/services/AuthProvider.tsx` (+ tests)
  - **Test-first:** Re-export `PasswordResetInput`; when `isOfflineRestored === true`, subscribe to network recovery (via `shared/platform` connectivity helper or `expo-network`) and call `GET /api/v1/users/me` once when online returns (falling back to `session-expired` if revoked).
  - **AC covered:** `AC-001`.

## Phase B — Shared Platform Primitives

- [x] **T-01: `shared/platform` SQLite database runner & network connectivity helper**
  - **Depends on:** `MA-FX-06` (or coordinates `network.ts` cleanly)
  - **File scope:**
    - `apps/mobile/src/shared/platform/database.ts`
    - `apps/mobile/src/shared/platform/database.test.ts`
    - `apps/mobile/src/shared/platform/network.ts`
    - `apps/mobile/src/shared/platform/index.ts`
  - **Goal:** Provide thin, testable `expo-sqlite` migration/transaction wrapper (`PRAGMA user_version` migrations) and `expo-network` connectivity hook/listener helper without importing feature code.
  - **AC covered:** `AC-004`, `AC-005`.

## Phase C — `features/workshops` Vertical Slices (TDD)

- [x] **T-02: `features/workshops` domain models, filters, error mapper & EN/VI copy**
  - **Depends on:** `T-01`
  - **File scope:**
    - `apps/mobile/src/features/workshops/model/workshopTypes.ts`
    - `apps/mobile/src/features/workshops/model/workshopFilters.ts`
    - `apps/mobile/src/features/workshops/model/workshopFilters.test.ts`
    - `apps/mobile/src/features/workshops/model/workshopErrorMapper.ts`
    - `apps/mobile/src/features/workshops/model/workshopErrorMapper.test.ts`
    - `apps/mobile/src/features/workshops/model/workshopDateFormat.ts`
    - `apps/mobile/src/features/workshops/model/workshopDateFormat.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:** Map filter chips (`Upcoming`, `Today`, `Published`, `Completed`, `All`) to exact API query params (`status`, `from`, `to`, `q`); format dates with workshop `timezone` (fallback local); map RFC 7807 errors (`400`, `403`, `404`, `429`, `503`, `500`, network); EN/VI key parity passes.
  - **AC covered:** `AC-002`, `AC-003`, `AC-007`.

- [x] **T-03: `features/workshops` HTTP adapter & SQLite local store**
  - **Depends on:** `T-01`, `T-02`
  - **File scope:**
    - `apps/mobile/src/features/workshops/services/workshopsService.ts`
    - `apps/mobile/src/features/workshops/data/http/workshopsHttpAdapter.ts`
    - `apps/mobile/src/features/workshops/data/http/workshopsHttpAdapter.test.ts`
    - `apps/mobile/src/features/workshops/data/http/index.ts`
    - `apps/mobile/src/features/workshops/data/local/workshopsSchema.ts`
    - `apps/mobile/src/features/workshops/data/local/workshopsLocalStore.ts`
    - `apps/mobile/src/features/workshops/data/local/workshopsLocalStore.test.ts`
    - `apps/mobile/src/features/workshops/data/local/index.ts`
  - **Test-first:**
    - HTTP adapter calls `GET /api/v1/workshops/assigned` and `GET /api/v1/workshops/assigned/{workshopId}`, handles `.nullish()` fields per `@JsonInclude(NON_NULL)`.
    - Local store defines `mobile_assigned_workshops` migration v1 (composite PK `(owner_user_id, id)`), replaces only `owner_user_id` rows on unfiltered snapshot sync, supports local filtering by `q`/`status`/`from`/`to`, removes single row on `404`, isolates multiple accounts, never touches `mobile_sync_queue`.
  - **AC covered:** `AC-002`, `AC-004`, `AC-006`.

- [x] **T-04: `workshops` hooks/controller & `bootstrap/` wiring**
  - **Depends on:** `T-03`
  - **File scope:**
    - `apps/mobile/src/features/workshops/services/useAssignedWorkshops.ts`
    - `apps/mobile/src/features/workshops/services/useAssignedWorkshopDetail.ts`
    - `apps/mobile/src/features/workshops/services/useAssignedWorkshops.test.tsx`
    - `apps/mobile/src/features/workshops/index.ts`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
  - **Test-first:** Verify React Query keyset pagination, filter change resets cursor, `400` cursor mismatch reloads page 1 once, network/`503` falls back to SQLite cache with `lastSyncedAt`, detail `404` evicts cached row.
  - **AC covered:** `AC-003`, `AC-004`, `AC-005`, `AC-006`.

- [x] **T-05: `MS-03` UI components & screens (`AssignedWorkshopsScreen`, `WorkshopWorkspaceScreen`)**
  - **Depends on:** `T-02`, `T-04`
  - **File scope:**
    - `apps/mobile/src/features/workshops/ui/WorkshopCard.tsx`
    - `apps/mobile/src/features/workshops/ui/FilterChips.tsx`
    - `apps/mobile/src/features/workshops/screens/AssignedWorkshopsScreen.tsx`
    - `apps/mobile/src/features/workshops/screens/AssignedWorkshopsScreen.test.tsx`
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.tsx`
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.test.tsx`
    - `apps/mobile/src/features/workshops/index.ts`
  - **Test-first (RNTL v14 async `render`):**
    - `AssignedWorkshopsScreen`: search debounce + clear button, filter chips, loading skeleton, empty states (no assignments vs no match + Clear Filters), offline/stale banner w/ `lastSyncedAt`, pull-to-refresh, card tap callback.
    - `WorkshopWorkspaceScreen`: renders cached summary immediately, hydrates `capacity`/`timezone`/`speakers[]`, switches segmented tabs (`Overview & Prep`, `Queue`, `Status` placeholders), shows `404` access-loss view w/ `Back to Workshops`.
  - **AC covered:** `AC-003`, `AC-005`, `AC-006`, `AC-007`.

- [x] **T-06: Expo Router routes (`(tabs)/workshops` & `workshops/[id]`) + final verify**
  - **Depends on:** `T-05`
  - **File scope:**
    - `apps/mobile/src/app/(tabs)/workshops.tsx`
    - `apps/mobile/src/app/workshops/[id].tsx`
    - `apps/mobile/src/app/_layout.tsx` (stack screen registration if needed)
  - **Goal:** Replace `WorkshopsPlaceholderRoute` with `AssignedWorkshopsScreen` and push `WorkshopWorkspaceScreen` via `/workshops/[id]`. Run `npm run verify` (`lint` + `typecheck` + `test`) and ensure clean import boundaries.
  - **AC covered:** `AC-001`–`AC-007`.

## Verification Matrix

| Requirement / Scenario                      | Automated (Jest + RNTL v14) | Physical Device (Expo Go)                     | Human Review    |
| ------------------------------------------- | --------------------------- | --------------------------------------------- | --------------- |
| `AC-001` `mobile-access` optimizations      | `MA-FX-01`–`MA-FX-06`       | `DEV-002`, `DEV-003` OTP reset & EN/VI header | Copy / UX       |
| `AC-002` Assigned workshops API & Zod       | `T-02`, `T-03`              | `DEV-003` real backend list/detail            | Data accuracy   |
| `AC-003` Search, filters & cursor reset     | `T-02`, `T-04`, `T-05`      | `DEV-003` search/chips/infinite scroll        | Filter UX       |
| `AC-004` SQLite cache & account isolation   | `T-01`, `T-03`, `T-04`      | `DEV-004` relaunch offline                    | Freshness label |
| `AC-005` Offline/`503` fallback & staleness | `T-04`, `T-05`              | `DEV-004` Airplane Mode                       | Banner clarity  |
| `AC-006` Detail hydration & `404` recovery  | `T-03`, `T-04`, `T-05`      | `DEV-003`, `DEV-005` navigation & back        | Workspace UX    |
| `AC-007` Timezone, EN/VI & Light/Dark       | `T-02`, `T-05`              | `DEV-001`, `DEV-002` contrast & font scale    | Visual sign-off |

## Risks & Post-Approval Follow-ups

- **Risks:**
  - _ESLint boundaries:_ Keep `src/shared/platform/database.ts` free of feature imports; `features/workshops/data/local/` owns the schema and queries.
  - _Expo Go SQLite persistence:_ Verify cold-start relaunch in Airplane Mode on a real device (`DEV-004`).
  - _Date filter timezone:_ Compute `Today` `from`/`to` bounds in device local day converted to UTC ISO-8601 `Z`.
- **Doc sync completed:** `docs/client/mobile/database-schema.md` updated for `mobile_assigned_workshops` Migration v1. `mobile-access` status in `docs/client/mobile/feature-delivery.md` remains untouched.
