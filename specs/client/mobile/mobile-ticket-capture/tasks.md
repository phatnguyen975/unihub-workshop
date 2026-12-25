# Task Plan: Offline QR Attendance Capture (`mobile-ticket-capture`)

> **Platform / Mode:** `mobile` (`apps/mobile`); Direct `INTEGRATION` (no `MOCK` adapter, no HTML prototype)<br>
> **Status:** `APPROVED` / `READY` (`SPEC.md` rev 1, `OQ-01`–`OQ-05` Option A, and `tasks.md` approved on 2026-12-25; ready to implement `T-01`–`T-06`)<br>
> **Spec / UI Baseline:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [public-key-distribution.md](../../../../contracts/http/features/public-key-distribution.md) (`APPROVED`), [free-workshop-registration.md](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED`), [paid-workshop-registration.md](../../../../contracts/http/features/paid-workshop-registration.md) (`APPROVED`), [attendance-sync-reconciliation.md](../../../../contracts/http/features/attendance-sync-reconciliation.md) (`APPROVED`)<br>
> **Hard Prerequisite:** `mobile-offline-preparation` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #78)

## Dependency Order

- **Phase A — Crypto & Ticket Model (TDD):** `T-01` → `T-02`.
- **Phase B — Durable Queue Persistence & Bootstrap Migrations:** `T-03`.
- **Phase C — Capture Orchestration & Scanner UI:** `T-04` → `T-05` → `T-06`.
- **Verification command (from `apps/mobile/`):** `npm run verify` (`lint` + `typecheck` + `test`) and `npm run format:check`.

## Phase A — Crypto & Ticket Model (TDD)

- [ ] **T-01: Pure-TS X.509 SPKI RSA-SHA256 verifier in `shared/platform`**
  - **Depends on:** None
  - **Goal:** Provide Expo Go & Jest compatible offline RS256 signature verification without native OpenSSL/JSI modules ([tooling.md](../../../../docs/client/mobile/tooling.md)).
  - **File scope:**
    - `apps/mobile/src/shared/platform/rsaVerify.ts`
    - `apps/mobile/src/shared/platform/rsaVerify.test.ts`
    - `apps/mobile/src/shared/platform/index.ts`
  - **Test-first:**
    - Valid `SHA256withRSA` signature created with a test RSA-2048 key pair (matching SPKI PEM) verifies `true`.
    - Tampered payload, altered signature byte, invalid Base64, wrong public key, and malformed PEM return `false` safely without throwing.
    - Helper supports Base64 decode and DER SPKI modulus/exponent extraction cleanly.
  - **AC covered:** `AC-002`.
  - **Device check:** Re-verified implicitly via `DEV-002` (real backend-signed student QR on Expo Go).

- [ ] **T-02: QR ticket parser, capture types, cooldown helper & EN/VI copy**
  - **Depends on:** `T-01`
  - **Goal:** Implement strict `${qrPayload}.${qrSignature}` parsing (`OQ-01`), pure outcome classification (including active-first key fallback per `OQ-04`), scan cooldown logic (`1.5–2s`), and bilingual EN/VI dictionary keys.
  - **File scope:**
    - `apps/mobile/src/features/attendance/model/ticketCaptureTypes.ts`
    - `apps/mobile/src/features/attendance/model/qrTicketParser.ts`
    - `apps/mobile/src/features/attendance/model/qrTicketParser.test.ts`
    - `apps/mobile/src/features/attendance/model/qrTicketVerifier.ts`
    - `apps/mobile/src/features/attendance/model/qrTicketVerifier.test.ts`
    - `apps/mobile/src/shared/i18n/translations.ts`
    - `apps/mobile/src/shared/i18n/translations.test.ts`
  - **Test-first:**
    - Parser splits at `lastIndexOf(".")`, validates UUIDs (`registrationId`, `workshopId`, `studentId`) and ISO-8601 UTC `issuedAt` via Zod, rejects missing dot/empty signature/non-JSON/bad UUID.
    - Verifier checks `missing-key`, `invalid-format`, `invalid-signature` (trying active key first, then historical keys in `mobile_public_keys` per `OQ-04`), and `wrong-workshop` (case-insensitive UUID compare).
    - Cooldown gate ignores identical raw QR strings inside `1.5–2s` while allowing a different QR immediately.
    - EN/VI translation key parity passes (`Recorded locally — Pending sync` / `Đã lưu trên máy — Chờ đồng bộ`, permission states, offline pill, error reasons).
  - **AC covered:** `AC-001`, `AC-002`, `AC-004`, `AC-005`.
  - **Device check:** `DEV-002`, `DEV-003`.

## Phase B — Durable Queue Persistence & Bootstrap Migrations

- [ ] **T-03: `mobile_sync_queue` SQLite store (Migration v3) & centralized migration wiring**
  - **Depends on:** `T-02`
  - **Goal:** Persist captured scans atomically in `mobile_sync_queue` with `owner_user_id` isolation and `UNIQUE (owner_user_id, workshop_id, registration_id)` (`OQ-02`), and register Migration v3 in `bootstrap/lifecycle/`.
  - **File scope:**
    - `apps/mobile/src/features/attendance/data/local/attendanceSchema.ts` (add `attendanceSyncQueueMigrationV3`)
    - `apps/mobile/src/features/attendance/data/local/syncQueueLocalStore.ts`
    - `apps/mobile/src/features/attendance/data/local/syncQueueLocalStore.test.ts`
    - `apps/mobile/src/features/attendance/data/local/index.ts`
    - `apps/mobile/src/features/attendance/data/local/publicKeysLocalStore.ts` (add `listPublicKeys()` ordered `issued_at DESC` for `OQ-04` fallback if not already present)
    - `apps/mobile/src/features/attendance/data/local/publicKeysLocalStore.test.ts`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.ts`
    - `apps/mobile/src/bootstrap/lifecycle/databaseMigrations.test.ts`
    - `apps/mobile/src/bootstrap/services/createAppServices.ts`
    - `apps/mobile/src/bootstrap/providers/AppProviders.tsx`
    - `apps/mobile/src/features/attendance/services/AttendanceProvider.tsx`
  - **Test-first:**
    - Migration v3 runs idempotently on fresh (`v0 → v3`) and upgraded (`v2 → v3`) databases via centralized `appDatabaseMigrations`.
    - `recordCapture(...)` executes atomically inside `withTransactionAsync`: detects existing `(owner_user_id, workshop_id, registration_id)` returning `duplicate` with original `scanned_at`; otherwise inserts `PENDING` row with UUIDv4 `sync_id`.
    - `getWorkshopCounts(ownerUserId, workshopId)` returns accurate `{ locallyRecorded, pendingSync }` from SQLite.
    - Account isolation test: user B cannot read or collide with user A's `mobile_sync_queue` rows.
    - `listPublicKeys()` returns newest key first for `OQ-04` fallback.
  - **AC covered:** `AC-003`, `AC-006`.
  - **Device check:** `DEV-004` (Airplane Mode capture → kill/relaunch Expo Go → counts and duplicate detection persist).

## Phase C — Capture Orchestration & Scanner UI

- [ ] **T-04: `useTicketCapture` hook & persistent `OfflineSyncBanner` component (`MOB-UI-004`)**
  - **Depends on:** `T-02`, `T-03`
  - **Goal:** Orchestrate offline scan verification, atomic persistence, cooldown, haptics, and queue counts; expose a reusable slim status pill outside the camera view.
  - **File scope:**
    - `apps/mobile/src/features/attendance/services/useTicketCapture.ts`
    - `apps/mobile/src/features/attendance/services/useTicketCapture.test.tsx`
    - `apps/mobile/src/features/attendance/services/useWorkshopQueueCounts.ts`
    - `apps/mobile/src/features/attendance/ui/OfflineSyncBanner.tsx`
    - `apps/mobile/src/features/attendance/ui/OfflineSyncBanner.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14):**
    - Hook loads public key(s) and SQLite counts on mount (zero network calls).
    - Valid scan inserts once, increments counters, fires `Success` haptic, sets `recorded` banner (`Recorded locally — Pending sync`).
    - Duplicate scan does not insert, fires `Warning` haptic, shows original `scanned_at`.
    - Wrong workshop / invalid signature / malformed QR / missing key / SQLite error map to `danger` banner + `Error` haptic.
    - Same QR ignored during `1.5–2s` cooldown; different QR processed immediately.
    - `OfflineSyncBanner` renders only when `!isOnline || pendingSyncCount > 0`, displays exact count with `tabular-nums`, and invokes `onPress` to jump to Queue.
  - **AC covered:** `AC-003`, `AC-004`, `AC-005`.
  - **Device check:** `DEV-002`, `DEV-003`, `DEV-004`.

- [ ] **T-05: `QrScannerScreen` full-screen modal UI (`MS-05`) & permission recovery**
  - **Depends on:** `T-04`
  - **Goal:** Build the dark viewfinder scanner screen per `ui-design.md` (`MS-05`, `MOB-UI-007`, `MOB-UI-009`, `MOB-UI-010`, `MOB-UI-012`).
  - **File scope:**
    - `apps/mobile/src/features/attendance/screens/QrScannerScreen.tsx`
    - `apps/mobile/src/features/attendance/screens/QrScannerScreen.test.tsx`
    - `apps/mobile/src/features/attendance/index.ts`
  - **Test-first (RNTL v14, mocking `expo-camera` & `expo-haptics`):**
    - `undetermined` permission shows `Grant Camera Access` CTA before live viewfinder.
    - `denied` (`canAskAgain: true`) shows explanation + `Grant Permission` + `Back to Workspace`.
    - `denied` (`canAskAgain: false`) shows settings guidance + `Open Settings` (`Linking.openSettings()`) + `Back to Workspace`.
    - Granted view renders top bar (`Close`, workshop title + online/offline dot, `Torch` toggle), `cameraScrim` viewfinder with `#DBF76A` corners, compact stale warning when `isStale`, bottom counter pill (`Locally Recorded` | `Pending Sync`, tappable), and non-blocking result banner.
    - Respects `AccessibilityInfo.isReduceMotionEnabled()`, min 44×44 touch targets, and `tabular-nums`.
  - **AC covered:** `AC-004`, `AC-005`.
  - **Device check:** `DEV-001`, `DEV-002`, `DEV-003`, `DEV-005`.

- [ ] **T-06: Compose `ReadinessHeroCard` CTA, `OfflineSyncBanner`, modal route `/workshops/[id]/scan` & final verify**
  - **Depends on:** `T-04`, `T-05`
  - **Goal:** Wire `Start QR Check-in` (enabled for both `ready` and `stale` per `OQ-03`) into the modal route, mount `OfflineSyncBanner` in Workspace outside the camera view, preserve ESLint import boundaries, and run full verification.
  - **File scope:**
    - `apps/mobile/src/features/attendance/ui/ReadinessHeroCard.tsx` (enable `Start QR Check-in` for `ready` and `stale` via optional `onStartScan` prop)
    - `apps/mobile/src/features/attendance/ui/ReadinessHeroCard.test.tsx`
    - `apps/mobile/src/features/workshops/screens/WorkshopWorkspaceScreen.tsx` (add optional `statusBannerSlot` + controlled tab or callback if jumping to `queue` tab)
    - `apps/mobile/src/app/workshops/[id].tsx`
    - `apps/mobile/src/app/workshops/[id]/scan.tsx` (thin Expo Router modal route rendering `QrScannerScreen`, guarding unauthenticated/non-`STAFF` session)
  - **Test-first:**
    - `ReadinessHeroCard` enables `Start QR Check-in` and invokes `onStartScan` for both `ready` and `stale`; keeps disabled/hidden for `needs-prep` and `completed-readonly`.
    - Full check from `apps/mobile/`: `npm run verify` (`lint` + `typecheck` + `test`) and `npm run format:check`.
  - **AC covered:** `AC-001`–`AC-006`.
  - **Device check:** `DEV-001`–`DEV-005` (full Expo Go walkthrough: permission, live web ticket scan, torch, cooldown, duplicate, wrong workshop, Airplane Mode kill/relaunch, Android Back, Light/Dark, EN/VI, font scale).

## Verification Matrix

| Requirement / Scenario                                  | Automated (Jest + RNTL v14)    | Physical Device (Expo Go)           | Human Review       |
| ------------------------------------------------------- | ------------------------------ | ----------------------------------- | ------------------ |
| `AC-001` QR parsing (`${payload}.${sig}`)               | `T-02`                         | `DEV-002` real web ticket           | Payload match      |
| `AC-002` Pure-TS RS256 & key rotation fallback          | `T-01`, `T-02`                 | `DEV-002` real backend signature    | Crypto behavior    |
| `AC-003` `mobile_sync_queue` v3, atomic dup & isolation | `T-03`, `T-04`                 | `DEV-003`, `DEV-004` relaunch       | Offline durability |
| `AC-004` Cooldown & banner outcomes                     | `T-02`, `T-04`, `T-05`         | `DEV-003` rapid scan & haptics      | Ergonomics         |
| `AC-005` Permission, `OfflineSyncBanner`, EN/VI & theme | `T-02`, `T-04`, `T-05`, `T-06` | `DEV-001`, `DEV-005` contrast/scale | Visual sign-off    |
| `AC-006` Migrations v1–v3 & import boundaries           | `T-03`, `T-06`                 | `DEV-004` upgrade/cold-start        | Architecture check |
