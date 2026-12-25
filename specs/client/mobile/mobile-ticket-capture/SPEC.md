# Capability: Offline QR Attendance Capture (`mobile-ticket-capture`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-05` (all Option A) on 2026-12-25.<br>
> **Mode:** Direct `INTEGRATION` (offline verification against live-provisioned public key + durable `expo-sqlite` local capture queue; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [public-key-distribution.md](../../../../contracts/http/features/public-key-distribution.md) (`APPROVED`), [free-workshop-registration.md](../../../../contracts/http/features/free-workshop-registration.md) (`APPROVED`), [paid-workshop-registration.md](../../../../contracts/http/features/paid-workshop-registration.md) (`APPROVED`), [attendance-sync-reconciliation.md](../../../../contracts/http/features/attendance-sync-reconciliation.md) (`APPROVED` — downstream schema alignment)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (`mobile_public_keys`, `mobile_sync_queue`)<br>
> **Hard Prerequisite:** `mobile-offline-preparation` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #78)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-ticket-capture` (Logical Screen: `MS-05`, Journey: `MJ-03`).
- **Source Owner:** `attendance` (QR parsing, pure-TS RS256 verification helper in `src/shared/platform/`, `mobile_sync_queue` SQLite store & Migration v3, scanner hook/screen/UI in `src/features/attendance/`; composed from `src/app/workshops/[id].tsx` and modal route `src/app/workshops/[id]/scan.tsx` to satisfy ESLint import boundaries).
- **Primary Actor:** Authenticated Check-in `STAFF` only (`user.role === "STAFF"`).
- **Included:**
  - Enable `Start QR Check-in` CTA inside `ReadinessHeroCard` (`MS-04`) to open the full-screen dark QR scanner modal (`MS-05`).
  - Camera permission check, request, denial/permanent-denial fallback (`Open Device Settings` + `Back to Workspace`).
  - Continuous QR scanning (`expo-camera`) with torch toggle, `1.5–2s` same-QR cooldown, haptic feedback (`expo-haptics`), and non-blocking result banner (`MOB-UI-007`).
  - Offline QR ticket parsing (`${qrPayload}.${qrSignature}`, matching Web `ticketCode()`) and pure-TypeScript RS256 (`SHA256withRSA`) signature verification using `expo-crypto` SHA-256 + `BigInt` modular exponentiation ([tooling.md](../../../../docs/client/mobile/tooling.md)).
  - Workshop binding check (`payload.workshopId === selectedWorkshopId`), local duplicate check against `mobile_sync_queue`, and atomic SQLite persistence with a stable UUIDv4 `sync_id` (`PENDING`).
  - Live counter pill inside the scanner (`Locally Recorded` | `Pending Sync`, tappable to return to Workspace Queue tab) and persistent Offline / Pending Sync status pill outside the camera view (`MOB-UI-004`, `MOB-UI-008`).
- **Out of Scope:** Batch upload/replay to `POST /api/v1/workshops/{workshopId}/attendances/sync` (`mobile-attendance-sync`), server-confirmed attendance dashboard/SSE (`mobile-attendance-monitoring`), and any backend/contract modifications.
- **Auth UX vs Provider Enforcement:** Offline signature verification gates fast venue capture; backend reconciliation remains authoritative for ticket status, duplicate scans across devices, and staff assignment when synced.

## Goals

1. Let authenticated `STAFF` scan and verify student QR tickets continuously at the venue entrance with zero network dependency once the workshop is prepared.
2. Guarantee zero silent loss and zero local duplication: every valid scan is persisted atomically in `mobile_sync_queue` with a stable UUIDv4 `sync_id` before displaying `success`.
3. Stay strictly honest about offline state: label captured tickets **`Recorded locally — Pending sync`** (`Đã lưu trên máy — Chờ đồng bộ`), never server-confirmed (`MOB-UI-008`).
4. Deliver predictable, accessible error recovery for camera permission denial, invalid/tampered QR codes, wrong-workshop tickets, duplicates, and Android Back / iOS gestures.

## Functional Requirements (FR)

- **FR-001 (Launch Entry & Readiness Gate):** Wire the `Start QR Check-in` button in `ReadinessHeroCard` (`MS-04`) to navigate to the full-screen QR scanner modal for the selected `workshopId`. Behavior for `stale` readiness follows `OQ-03`; `needs-prep` without a cached key and `completed-readonly` workshops cannot open the scanner.
- **FR-002 (Camera Permission Lifecycle):** Request camera permission via `useCameraPermissions()` (`expo-camera`). Distinguish:
  - `undetermined`: prompt nicely with `Grant Camera Access` CTA before mounting the live viewfinder.
  - `denied` (can ask again): show clear explanation + `Grant Permission` + `Back to Workspace`.
  - `denied` (`canAskAgain === false`): show settings guidance + `Open Settings` (`Linking.openSettings()`) + `Back to Workspace`.
- **FR-003 (QR Parsing & Schema Validation):** Parse raw scanned strings following the Web/contract format (`${qrPayload}.${qrSignature}`, splitting at `lastIndexOf(".")` because Base64 signatures contain no `.`). Validate the parsed `qrPayload` JSON with `zod`:
  - `registrationId`: valid UUID string.
  - `workshopId`: valid UUID string.
  - `studentId`: valid UUID string.
  - `issuedAt`: valid ISO-8601 UTC timestamp string.
  - `qrSignature`: non-empty valid Base64 string.
    Reject any malformed/empty/unrecognized QR immediately with outcome `invalid-format`.
- **FR-004 (Offline RS256 Signature Verification):** Implement pure-TypeScript X.509 SPKI RSA PEM parsing + PKCS#1 v1.5 `SHA256withRSA` verification in `src/shared/platform/` using `expo-crypto` SHA-256 digest and `BigInt` modular exponentiation (works identically in Expo Go and Jest without native OpenSSL/JSI). Key fallback behavior on rotation follows `OQ-04`.
- **FR-005 (Workshop Binding Check):** Verify `payload.workshopId === selectedWorkshopId` (case-insensitive UUID comparison). Reject mismatches with outcome `wrong-workshop` and **never** insert into `mobile_sync_queue`.
- **FR-006 (Atomic Local Duplicate Check & Persistence):** Check and insert valid scans atomically inside a SQLite transaction against `mobile_sync_queue`:
  - If an entry already exists for `(workshop_id, registration_id)` (scoped by `owner_user_id` per `OQ-02`), return outcome `duplicate` with the original `scanned_at` timestamp; do not insert or overwrite.
  - Otherwise generate a UUIDv4 `sync_id` via `expo-crypto` (`randomUUID()`), record `scanned_at = new Date().toISOString()`, `sync_status = 'PENDING'`, and persist atomically.
- **FR-007 (Scanner Viewfinder, Torch & Cooldown — `MS-05`):** Match [ui-design.md](../../../../docs/client/mobile/ui-design.md) (`MS-05`, `MOB-UI-007`):
  - Full-screen dark preview with translucent `cameraScrim` overlay and centered square scan window framed with `#DBF76A` (`accent`) / `#234BEB` (`brand`) corner brackets.
  - Top bar: Close button (`X`), selected workshop title + online/offline dot, Torch/Flashlight toggle (`enableTorch`).
  - Bottom floating area: live counter pill (`Locally Recorded: N` | `Pending Sync: M`, `tabular-nums`, tappable to close scanner and open the Workspace Queue tab) and non-blocking animated result banner (`success`, `warning`, `danger`) with `1.5–2s` cooldown ignoring repeated reads of the exact same QR string.
  - Haptics (`expo-haptics`): `Success` for valid capture, `Warning` for duplicate, `Error` for invalid/wrong-workshop. Respect `AccessibilityInfo.isReduceMotionEnabled()`.
- **FR-008 (Persistent Offline / Pending Sync Pill):** Display the persistent slim status banner outside the camera view (`MOB-UI-004`) whenever `!isOnline || pendingSyncCount > 0` inside the authenticated Workshop Workspace (showing offline state and/or exact count of scans waiting to sync; tapping switches to the `Queue` tab).
- **FR-009 (Bilingual & Theme Support):** All scanner copy, permission states, result banners, counters, and persistent status pills render in EN (default) and VI (`MOB-UI-006`) using semantic tokens (`MOB-UI-001`, `MOB-UI-005`). Camera viewfinder remains dark in both themes with light overlay ink.

## Business Rules (BR)

- **BR-001 (Staff-Only Access):** Only authenticated `STAFF` sessions may open the scanner and record local captures. If session expires while inside the scanner, close/redirect to Login **without** deleting any persisted `mobile_sync_queue` rows.
- **BR-002 (Offline Honesty):** Locally captured records must always carry `sync_status = 'PENDING'` and display `Recorded locally — Pending sync` / `Đã lưu trên máy — Chờ đồng bộ`. Never show "Server confirmed" during capture.
- **BR-003 (Zero-Trust Verification):** Never accept a ticket without passing cryptographic RS256 verification against a persisted `mobile_public_keys` entry. Reject unsigned, altered, or unrecognized payloads.
- **BR-004 (Stable Replay Identity):** Generate `sync_id` (UUIDv4) once at capture time. Never regenerate or mutate `sync_id` on duplicate re-scans or future sync retries.
- **BR-005 (No Network Dependency During Capture):** Capture, verification, duplicate detection, and counter updates operate purely against local SQLite (`mobile_public_keys`, `mobile_sync_queue`). Zero HTTP calls occur during scanning.
- **BR-006 (Durable Across Kill / Relaunch):** Counters (`Locally Recorded`, `Pending Sync`) and duplicate checks always derive from `mobile_sync_queue` SQLite queries — never from an ephemeral in-memory array or React state cache alone.
- **BR-007 (Account Isolation):** Pending queue reads and captures must follow the approved `owner_user_id` policy (`OQ-02`) so switching staff accounts never leaks or mixes another user's pending queue.

## Endpoint, Payload, Error Mapping & SQLite Schema

### HTTP Contracts Referenced (No New Live Requests During Capture)

| Contract                                                                                                                                                                                                | Usage in `mobile-ticket-capture`                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [public-key-distribution.md](../../../../contracts/http/features/public-key-distribution.md)                                                                                                            | Supplies X.509 SPKI RSA PEM key already cached in `mobile_public_keys`.                                                                                                                                 |
| [free-workshop-registration.md](../../../../contracts/http/features/free-workshop-registration.md) / [paid-workshop-registration.md](../../../../contracts/http/features/paid-workshop-registration.md) | Defines canonical `qrPayload` JSON (`registrationId`, `workshopId`, `studentId`, `issuedAt`) and Base64 `SHA256withRSA` `qrSignature`. Combined by Web `ticketCode()` as `${qrPayload}.${qrSignature}`. |
| [attendance-sync-reconciliation.md](../../../../contracts/http/features/attendance-sync-reconciliation.md)                                                                                              | Downstream sync vocabulary (`PENDING`, `SUCCESS`, `ALREADY_USED`, `INVALID_TICKET`, `FAILED`), `syncId` (UUIDv4), `registrationId` (UUID), and `scannedAt` (ISO-8601 UTC).                              |

### Local Error / Rejection Classification (No RFC 7807 Network Errors During Capture)

| Verification Outcome | Banner Tone |  Haptic   |   Persisted?    | User-Facing Reason                                        |
| -------------------- | :---------: | :-------: | :-------------: | --------------------------------------------------------- |
| `recorded`           |  `success`  | `Success` | Yes (`PENDING`) | Registration short ID + `Recorded locally — Pending sync` |
| `duplicate`          |  `warning`  | `Warning` |       No        | `Already scanned on this device` + original scan time     |
| `wrong-workshop`     |  `danger`   |  `Error`  |       No        | `Wrong workshop ticket`                                   |
| `invalid-signature`  |  `danger`   |  `Error`  |       No        | `Invalid ticket signature`                                |
| `invalid-format`     |  `danger`   |  `Error`  |       No        | `Unrecognized QR code`                                    |
| `missing-key`        |  `danger`   |  `Error`  |       No        | `Verification key unavailable — Prepare workshop first`   |
| `storage-error`      |  `danger`   |  `Error`  |       No        | `Could not save scan — Please try again`                  |

> **RFC 7807 Note:** Because capture is 100% offline, RFC 7807 errors (`401`/`403`/`404`/`429`/`503`) only arise in `mobile-offline-preparation` (key/detail refresh) or `mobile-attendance-sync` (batch upload). Existing error handling for preparation remains unchanged.

### Local SQLite Schema (`mobile_sync_queue` — Migration v3)

Extends [database-schema.md](../../../../docs/client/mobile/database-schema.md) (`OQ-02` Option A approved):

| Column            | Type | Constraints  | Notes                                                                                                  |
| ----------------- | ---- | ------------ | ------------------------------------------------------------------------------------------------------ |
| `sync_id`         | TEXT | PK, NOT NULL | UUIDv4 generated on device at capture (`expo-crypto`).                                                 |
| `owner_user_id`   | TEXT | NOT NULL     | Authenticated `STAFF` user ID for account isolation.                                                   |
| `workshop_id`     | TEXT | NOT NULL     | Workshop UUID from verified `qrPayload.workshopId`.                                                    |
| `registration_id` | TEXT | NOT NULL     | Registration UUID from verified `qrPayload.registrationId`.                                            |
| `scanned_at`      | TEXT | NOT NULL     | ISO-8601 UTC device capture timestamp.                                                                 |
| `sync_status`     | TEXT | NOT NULL     | `PENDING` on capture; future sync updates to `SUCCESS` / `ALREADY_USED` / `INVALID_TICKET` / `FAILED`. |

- **Constraint & Index:** `UNIQUE (owner_user_id, workshop_id, registration_id)` and `idx_sync_queue_owner_workshop_status` on `(owner_user_id, workshop_id, sync_status)`.

## Screen Flow and UI State Matrix (`MS-05`)

```text
/workshops/[id]  (WorkshopWorkspaceScreen)
  ├── Persistent Offline / Pending Pill (MOB-UI-004: shown when !isOnline || pendingCount > 0)
  ├── ReadinessHeroCard (MS-04) ── [Start QR Check-in] ──▶ /workshops/[id]/scan (Full-Screen Modal)
  └── Scanner Modal (MS-05)
        ├── Top Bar: [Close] | Workshop Title + Net Dot | [Torch]
        ├── Dark Viewfinder (cameraScrim + #DBF76A corners)
        │     └── Non-blocking Result Banner (1.5–2s cooldown)
        └── Bottom Counter Pill: Locally Recorded: N | Pending Sync: M (tap → back to Queue tab)
```

| State Family     | Trigger / Condition                                                                     | Expected UI Behavior                                                                                                                                     | Rule Refs                  |
| ---------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `initial`        | Scanner modal opens                                                                     | Load local counts (`locallyRecorded`, `pendingSync`) & stored public key(s) from SQLite; check camera permission.                                        | `BR-005`, `BR-006`         |
| `loading`        | Checking permission / SQLite / verifying scan                                           | Show concise spinner while initializing camera/DB; keep verification fast and non-blocking.                                                              | `MOB-UI-010`               |
| `empty`          | `locallyRecorded === 0`                                                                 | Counter pill displays `0` clearly with brief helper caption (`Align student QR inside frame`).                                                           | `MOB-UI-010`               |
| `error`          | Invalid format, invalid signature, wrong workshop, missing key, or SQLite write failure | Non-blocking `danger` banner with icon + concise reason + `Error` haptic; auto-dismiss after cooldown (missing-key/storage error includes recovery CTA). | `MOB-UI-007`, `MOB-UI-010` |
| `retry`          | Re-scanning after cooldown or retrying after SQLite error                               | Same QR ignored during `1.5–2s` cooldown; new/different QR scans immediately; tap to retry after transient storage error.                                | `MOB-UI-007`               |
| `success`        | Valid signature + matching workshop + new registration                                  | Atomic insert (`PENDING`), increment counters, `Success` haptic, `success` banner showing short ID + `Recorded locally — Pending sync`.                  | `MOB-UI-008`, `BR-002`     |
| `offline`        | Device has no connectivity                                                              | Scanning works identically; header shows offline dot; Workspace shows persistent Offline / Pending Sync pill outside camera.                             | `MOB-UI-004`, `BR-005`     |
| `permission`     | Camera permission denied or permanently denied                                          | Clean fallback view explaining camera usage with `Grant Permission` / `Open Settings` + `Back to Workspace`.                                             | `MOB-UI-010`               |
| `session-expiry` | No authenticated `STAFF` user (redirect/expiry)                                         | Do not record scans without `owner_user_id`; preserve existing `mobile_sync_queue` intact; redirect to Login.                                            | `BR-001`, `MOB-UI-011`     |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full dictionary parity for scanner title, torch label, permission screens, counter pills, banner outcomes (`Recorded locally — Pending sync` / `Đã lưu trên máy — Chờ đồng bộ`), and offline banner.
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Workspace status pill & permission fallback obey Light/Dark semantic tokens. Live camera viewfinder uses `cameraScrim`, dark canvas `#0B1222`, lime `#DBF76A` corner brackets, and light status bar text in both themes.
- **Hardware & Accessibility (`MOB-UI-009`, `MOB-UI-012`):** Touch targets ≥ 44×44 dp/pt (`Close`, `Torch`, `Grant Permission`, counter pill); `tabular-nums` on counts and timestamps; Android hardware Back closes scanner modal before popping workspace; `accessibilityLabel`/`accessibilityRole` and `isReduceMotionEnabled()` support.
- **Import Boundaries:** Pure RS256 helper in `src/shared/platform/` has no feature imports. `features/attendance/` owns `syncQueueLocalStore`, QR parser/service, scanner hook, and `QrScannerScreen`. `features/workshops/` stays decoupled (Workspace receives slots/props via `src/app/workshops/[id].tsx`).

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`FR-003`):** QR parser accurately splits `${qrPayload}.${qrSignature}` (using `lastIndexOf(".")`), validates UUIDs and ISO-8601 UTC `issuedAt`, and rejects malformed/truncated/non-JSON strings.
- **AC-002 (`FR-004`, `BR-003`):** Pure-TS RS256 verifier accepts a valid `SHA256withRSA` signature generated with a test RSA key pair, rejects tampered payload/signature, and handles key rotation fallback (per `OQ-04`).
- **AC-003 (`FR-005`, `FR-006`, `BR-004`, `BR-006`):** `syncQueueLocalStore` (Migration v3) inserts valid captures atomically with UUIDv4 `sync_id` & `PENDING`, rejects wrong-workshop tickets, detects duplicates returning original `scanned_at`, computes accurate `locallyRecorded` & `pendingSync` counts, and isolates data per `owner_user_id` (per `OQ-02`).
- **AC-004 (`FR-007`):** Cooldown logic ignores identical QR strings within `1.5–2s` while allowing a different QR immediately, and surfaces `recorded` / `duplicate` / `invalid-*` banner states accurately.
- **AC-005 (`FR-002`, `FR-008`, `FR-009`):** `QrScannerScreen` renders permission-undetermined, permission-denied, permanent-denied, viewfinder, counter pill, and result banners with EN/VI parity and accessible roles; persistent offline/pending pill renders outside camera when `!isOnline || pendingCount > 0`.
- **AC-006 (Migration & Boundaries):** Centralized migrations v1 + v2 + v3 run idempotently on fresh and upgraded databases; `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm test` all pass.

### Physical-Device Verification Checklist (Expo Go)

- **DEV-001 (Camera Permission & Recovery):** First tap → OS camera prompt; deny → fallback screen; permanently deny → `Open Settings` works; grant → live preview appears.
- **DEV-002 (Live QR Scan & Haptics):** Scan a real student ticket from `apps/web` for the prepared workshop → green banner **`Recorded locally — Pending sync`**, `Success` haptic, counter increments immediately. Test Torch toggle in dim light.
- **DEV-003 (Cooldown, Duplicate & Invalid):** Hold same ticket steady → no spam/double-alert during 1.5–2s; re-scan after cooldown → yellow **`Already scanned on this device`** with original timestamp & `Warning` haptic; scan wrong-workshop or random QR → red banner & `Error` haptic.
- **DEV-004 (Offline Kill / Relaunch Durability):** Enable Airplane Mode → scan 2–3 tickets → force-close & relaunch Expo Go → open workshop → verify persistent pending pill count matches SQLite and re-scanning those tickets still reports `Duplicate`.
- **DEV-005 (Android Back, Light/Dark, EN/VI & Font Scale):** Press Android Back inside scanner → closes modal back to Workspace (does not exit app). Verify permission fallback, Workspace pill, and banners in Light/Dark, EN/VI, and 130–150% font scale.

## Approved Decisions (`OQ-01`–`OQ-05`)

All decisions below were approved as **Option A** on 2026-12-25:

- **`OQ-01` (QR raw string format from Web/Backend):**
  - **Option A (Selected):** Match the actual live Web encoder (`apps/web/src/features/registrations/model/ticket.ts`: `ticketCode = "${qrPayload}.${qrSignature}"`, splitting at `lastIndexOf(".")`). _Why:_ Guarantees 100% compatibility with real student tickets displayed on `apps/web`.
  - **Option B:** Support both `${qrPayload}.${qrSignature}` and a JSON wrapper `{"qrPayload":"...","qrSignature":"..."}`. _Trade-off:_ Slightly more forgiving, but adds unnecessary parsing ambiguity.
- **`OQ-02` (`mobile_sync_queue` Migration v3 scoping & uniqueness):**
  - **Option A (Selected):** Add `owner_user_id TEXT NOT NULL` and `UNIQUE (owner_user_id, workshop_id, registration_id)` in Migration v3 (matching `mobile_assigned_workshops` isolation pattern). _Why:_ Prevents cross-account queue leakage and enforces duplicate protection atomically at the SQLite layer. `docs/client/mobile/database-schema.md` updated to match.
  - **Option B:** Keep the exact minimal columns from `database-schema.md` (no `owner_user_id`) with `UNIQUE (workshop_id, registration_id)`. _Trade-off:_ Zero doc delta, but weaker multi-account isolation on shared staff devices.
- **`OQ-03` (Allow scanning when readiness is `stale` > 24h):**
  - **Option A (Selected):** Allow opening the scanner when `readiness.status === "ready"` **or** `"stale"` (show a compact stale warning banner inside Workspace and scanner header), while blocking `"needs-prep"` (missing key) and `"completed-readonly"`. _Why:_ Matches `mobile-offline-preparation` `OQ-02` so staff at a venue without signal are not locked out of check-in by a 24h clock threshold.
  - **Option B:** Strictly block scanning when `stale` until refreshed online. _Trade-off:_ Safer freshness, high venue-disruption risk if offline.
- **`OQ-04` (Key rotation fallback during offline RS256 verification):**
  - **Option A (Selected):** Try the active (latest `issued_at`) public key first; if verification fails, fall back to verifying against any other stored key in `mobile_public_keys`. _Why:_ Leverages `mobile-offline-preparation` `OQ-03` (historical keys retained) so tickets signed right before key rotation still verify offline.
  - **Option B:** Verify against the single active key only. _Trade-off:_ Slightly stricter, but breaks pre-rotation tickets during rotation windows.
- **`OQ-05` (Delivery mode):**
  - **Option A (Selected):** Direct `INTEGRATION` mode (no `MOCK` adapter, no HTML prototype — matching `mobile-access`, `mobile-assigned-workshops`, and `mobile-offline-preparation`).
  - **Option B:** Create a mock adapter/HTML prototype first.
