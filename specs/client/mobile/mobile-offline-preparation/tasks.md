# Task Plan: Offline Readiness and Preparation (`mobile-offline-preparation`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `READY` (2026-12-25 — `SPEC.md` rev 1 and `OQ-01`–`OQ-05` all Option A approved; implementation not started)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [public-key-distribution.md](../../../../contracts/http/features/public-key-distribution.md) (`APPROVED`), [mobile-offline-checkin.md](../../../../contracts/http/features/mobile-offline-checkin.md) (`APPROVED`)<br>
> **Hard Prerequisite:** `mobile-assigned-workshops` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #77)

## Dependency Order

- **Phase A — `features/attendance` Core (TDD):** `T-01` → `T-02`.
- **Phase B — Bootstrap & Migration Orchestration (`OQ-01`):** `T-03`.
- **Phase C — Hook, Readiness UI & Workspace Composition:** `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run verify` (`lint` + `typecheck` + `test`) and `npm run format:check`.

## Phase A — `features/attendance` Core (TDD)

- [ ] **T-01: `features/attendance` models, readiness evaluator, error mapper & EN/VI copy**
  - **Depends on:** None
  - **File scope:**
    - `apps/mobile/src/features/attendance/model/publicKeyTypes.ts`
    - `apps/mobile/src/features/attendance/model/readiness.ts`
    - `apps/mobile/src/features/attendance/model/readiness.test.ts`
    - `apps/mobile/src/features/attendance/model/publicKeyErrorMapper.ts`
    - `apps/mobile/src/features/attendance/model/publicKeyErrorMapper.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - Pure `evaluateOfflineReadiness(...)` returns `ready`, `needs-prep`, `stale` (24h default threshold per `OQ-02`), `failed`, and `completed-readonly` (`OQ-05`).
    - Shortened fingerprint formatter (`formatKeyFingerprint`) handles standard 64-char SHA-256 hex IDs and shorter fallback strings.
    - Error mapper maps `401`, `403`, `429` (`retryAfterSeconds`), `503` (Redis fail-closed + `retryAfterSeconds`), `500`, network (`0`), and malformed PEM/Zod errors to localized keys.
    - EN/VI translation key parity passes.
  - **AC covered:** `AC-003`, `AC-005`, `AC-006`.

- [ ] **T-02: `features/attendance` public-key HTTP adapter & SQLite local store (Migration v2)**
  - **Depends on:** `T-01`
  - **File scope:**
    - `apps/mobile/src/features/attendance/services/publicKeyService.ts`
    - `apps/mobile/src/features/attendance/data/http/publicKeyHttpAdapter.ts`
    - `apps/mobile/src/features/attendance/data/http/publicKeyHttpAdapter.test.ts`
    - `apps/mobile/src/features/attendance/data/http/index.ts`
    - `apps/mobile/src/features/attendance/data/local/attendanceSchema.ts`
    - `apps/mobile/src/features/attendance/data/local/publicKeysLocalStore.ts`
    - `apps/mobile/src/features/attendance/data/local/publicKeysLocalStore.test.ts`
    - `apps/mobile/src/features/attendance/data/local/index.ts`
  - **Test-first:**
    - HTTP adapter calls `GET /api/v1/auth/public-key`, validates SPKI PEM delimiters (`-----BEGIN PUBLIC KEY-----` / `-----END PUBLIC KEY-----`), non-empty `keyId`, and ISO-8601 `issuedAt` via Zod; rejects malformed payloads cleanly.
    - Local store defines `attendancePublicKeysMigrationV2` (`mobile_public_keys`: `key_id` PK, `public_key_pem`, `issued_at`), preserves historical keys on rotation (`INSERT OR REPLACE` per `OQ-03`), returns active key (`ORDER BY issued_at DESC LIMIT 1`), and supports `getPublicKeyById(keyId)`.
    - Export `attendancePublicKeysMigrationV2` from `data/local/index.ts`.
  - **AC covered:** `AC-001`, `AC-002`.

## Phase B — Bootstrap & Migration Orchestration

- [ ] **T-03: Centralized SQLite migrations (`bootstrap/lifecycle/`) & service wiring**
  - **Depends on:** `T-02`
  - **File scope:**
    - `apps/mobile/src/features/workshops/data/local/index.ts` (re-export `workshopsMigrationV1`)
    - `apps/mobile/src/features/workshops/data/local/workshopsLocalStore.ts` (accept optional injected migrations or rely on centralized runner while keeping unit tests working)
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.ts`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.test.ts`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
  - **Test-first:**
    - `databaseMigrations` registers `[workshopsMigrationV1, attendancePublicKeysMigrationV2]` and executes idempotently via `runMigrations` for fresh (`v0 → v2`) and upgraded (`v1 → v2`) databases.
    - `createAppServices` instantiates `publicKeyService` and `publicKeysLocalStore` and exposes them to `AttendanceProvider` in `AppProviders`.
  - **AC covered:** `AC-007`.

## Phase C — Hook, Readiness UI & Workspace Composition

- [ ] **T-04: `AttendanceProvider` & `useOfflinePreparation` orchestration hook**
  - **Depends on:** `T-01`, `T-02`, `T-03`
  - **File scope:**
    - `apps/mobile/src/features/attendance/services/AttendanceProvider.tsx`
    - `apps/mobile/src/features/attendance/services/useOfflinePreparation.ts`
    - `apps/mobile/src/features/attendance/services/useOfflinePreparation.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first:**
    - Reads active public key from SQLite immediately on mount (before any network call).
    - `prepare()` executes both workshop refresh callback and public key fetch independently so partial failure (e.g., key succeeds + workshop fails, or vice versa) reports exact failing step(s) and preserves previously valid cached data.
    - Exposes `404` workshop eviction signaling without clearing `mobile_public_keys`.
    - Avoids tight auto-retry on `429`/`503`.
  - **AC covered:** `AC-003`, `AC-004`, `AC-005`.

- [ ] **T-05: `ReadinessHeroCard` UI component (`MS-04`)**
  - **Depends on:** `T-01`, `T-04`
  - **File scope:**
    - `apps/mobile/src/features/attendance/ui/ReadinessHeroCard.tsx`
    - `apps/mobile/src/features/attendance/ui/ReadinessHeroCard.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14 async `render`):**
    - `Ready` (`success`): icon, shortened `keyId` fingerprint, `issuedAt`, `lastSyncedAt`, secondary `Refresh`, disabled `Start QR Check-in` button + helper note (`OQ-05`).
    - `Needs Prep` / `Stale` (`warning`): specifies missing/stale part(s), existing timestamps, primary `Prepare for Offline` CTA.
    - `Failed` (`danger`): failing step(s), mapped error + `Retry-After` seconds if present, retained valid cache timestamp notice, `Retry Preparation` CTA.
    - `COMPLETED` workshop: neutral read-only note without primary prep button (`OQ-05`).
    - Offline state: warns clearly and disables online prep action while preserving valid cached readiness info.
    - Uses semantic theme tokens (`MOB-UI-001`, `MOB-UI-005`), `tabular-nums`, accessible roles/labels, min 48 pt primary button height.
  - **AC covered:** `AC-005`, `AC-006`.

- [ ] **T-06: Compose `ReadinessHeroCard` into `WorkshopWorkspaceScreen` & route wiring + final verify**
  - **Depends on:** `T-04`, `T-05`
  - **File scope:**
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.tsx` (replace placeholder card with optional `readinessSlot` prop, keeping `workshops` decoupled from `attendance`)
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.test.tsx`
    - `apps/mobile/src/app/workshops/[id].tsx` (connect `useAssignedWorkshopDetail` + `useOfflinePreparation` + `ReadinessHeroCard`)
    - `apps/mobile/src/features/workshops/index.ts` (if exporting `lastSyncedAt` or helper from `workshopsLocalStore` / hook)
  - **Goal:** Keep `features/workshops` and `features/attendance` strictly isolated (ESLint boundaries pass). Run `npm run verify` (`lint` + `typecheck` + `test`) and `npm run format:check`.
  - **AC covered:** `AC-001`–`AC-007`.

## Verification Matrix

| Requirement / Scenario                       | Automated (Jest + RNTL v14) | Physical Device (Expo Go)        | Human Review       |
| -------------------------------------------- | --------------------------- | -------------------------------- | ------------------ |
| `AC-001` Public key API & SPKI PEM Zod       | `T-02`                      | `DEV-001` real backend key fetch | Key metadata       |
| `AC-002` `mobile_public_keys` v2 & rotation  | `T-02`, `T-03`              | `DEV-002` relaunch offline       | Rotation behavior  |
| `AC-003` Readiness evaluator & 24h staleness | `T-01`, `T-04`              | `DEV-001`, `DEV-002`             | Status clarity     |
| `AC-004` Partial failure & cache retention   | `T-04`                      | `DEV-003` offline/error retry    | Error copy         |
| `AC-005` `404` / `429` / `503` handling      | `T-01`, `T-04`, `T-05`      | `DEV-003` recovery               | Action clarity     |
| `AC-006` `MS-04` UI, EN/VI & Light/Dark      | `T-01`, `T-05`, `T-06`      | `DEV-004` contrast & font scale  | Visual sign-off    |
| `AC-007` Migrations & import boundaries      | `T-03`, `T-06`              | `DEV-002` upgrade/cold-start     | Architecture check |

## Risks & Post-Approval Follow-ups

- **Risks:**
  - _ESLint boundaries:_ `features/attendance` and `features/workshops` must never import each other; `bootstrap/lifecycle/` and `src/app/workshops/[id].tsx` handle composition.
  - _Migration coordination:_ Both v1 (`workshops`) and v2 (`attendance`) must share one ordered `runMigrations` list so `PRAGMA user_version` never skips v2.
  - _Expo Go cold-start offline:_ Verify Airplane Mode relaunch on a real device (`DEV-002`) before marking `VERIFIED`.
- **Doc sync follow-up:** Update `docs/client/mobile/feature-delivery.md` once implementation/verification completes.
