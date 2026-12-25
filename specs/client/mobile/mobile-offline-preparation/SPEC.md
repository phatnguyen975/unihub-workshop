# Capability: Offline Readiness and Preparation (`mobile-offline-preparation`)

> **Platform:** `mobile` (`apps/mobile`)<br>
> **Status:** `APPROVED`<br>
> **Revision:** 1<br>
> **Approval:** Human approved `SPEC.md` Revision 1 and `OQ-01`–`OQ-05` (all Option A) on 2026-12-25.<br>
> **Mode:** Direct `INTEGRATION` (HTTP adapters against approved contracts + durable `expo-sqlite` local storage; no `MOCK` adapter, no HTML prototype — scoped exception `MOB-EX-001`)<br>
> **Experience/UI Baseline:** [experience-map.md](../../../../docs/client/mobile/experience-map.md) (rev 1, `APPROVED`), [ui-design.md](../../../../docs/client/mobile/ui-design.md) (rev 1, `APPROVED`, `MOB-EX-001`)<br>
> **HTTP Contracts:** [public-key-distribution.md](../../../../contracts/http/features/public-key-distribution.md) (`APPROVED`), [mobile-offline-checkin.md](../../../../contracts/http/features/mobile-offline-checkin.md) (`APPROVED`)<br>
> **Persistence Reference:** [database-schema.md](../../../../docs/client/mobile/database-schema.md) (`mobile_assigned_workshops`, `mobile_public_keys`)<br>
> **Hard Prerequisite:** `mobile-assigned-workshops` (`DONE` / `VERIFIED` / `ACCEPTED`, PR #77)

## Actors, Scope and Preconditions

- **Capability ID:** `mobile-offline-preparation` (Logical Screen: `MS-04`, Journeys: `MJ-02`, `MJ-03`).
- **Source Owner:** `workshops + attendance` (public key retrieval/storage & readiness evaluation isolated in `features/attendance`; workshop detail refresh & workspace shell remain in `features/workshops`, composed via `src/bootstrap/` and `src/app/workshops/[id].tsx` to respect ESLint import boundaries).
- **Primary Actor:** Authenticated Check-in `STAFF` only (`user.role === "STAFF"`).
- **Included:**
  - Fetch, validate, and durably persist the active RSA public key (`GET /api/v1/auth/public-key` → `mobile_public_keys`).
  - Refresh the selected workshop detail snapshot (`GET /api/v1/workshops/assigned/{workshopId}` → `mobile_assigned_workshops`).
  - Evaluate and display offline readiness (`Ready`, `Required / Stale`, `Failed`) inside the `Overview & Prep` tab of `WorkshopWorkspaceScreen` (`MS-04`), including shortened public-key fingerprint, key fetched timestamp (`issuedAt`), workshop snapshot cached timestamp (`lastSyncedAt`), and clear recovery actions.
  - Optional readiness indicator badge on `AssignedWorkshopsScreen` cards (per `OQ-04`).
  - Centralized SQLite migration orchestration in `src/bootstrap/lifecycle/` for v1 (`mobile_assigned_workshops`) and v2 (`mobile_public_keys`) (per `OQ-01`).
- **Out of Scope:** Camera/QR scanning and offline RS256 signature verification (`mobile-ticket-capture`), `mobile_sync_queue` creation/replay (`mobile-attendance-sync`), attendance counters/SSE (`mobile-attendance-monitoring`), and any backend/contract changes.
- **Auth UX vs Provider Enforcement:** Client readiness checks guide venue staff; backend JWT verification, `STAFF` role enforcement, and assignment lookup remain authoritative.

## Goals

1. Let authenticated `STAFF` explicitly prepare a selected assigned workshop for offline check-in by caching both the latest workshop detail and the active RSA public key in durable SQLite storage.
2. Make readiness unmistakably honest: clearly distinguish `Ready`, `Preparation Required / Stale`, and `Preparation Failed`, always surfacing exact cached timestamps and shortened key fingerprint.
3. Recover cleanly from partial failures, network loss, Redis fail-closed `503`, rate limits `429`, revoked assignments `404`, and expired sessions `401` without ever discarding a previously valid offline cache.
4. Establish the `attendance` public-key service/local-store boundary and centralized migration runner cleanly for `mobile-ticket-capture`.

## Functional Requirements (FR)

- **FR-001 (Public Key Fetch & Validation):** Fetch the active server public key via `GET /api/v1/auth/public-key`. Validate the response with `zod`: non-empty `keyId` (SHA-256 hex lowercase), `publicKeyPem` bounded by `-----BEGIN PUBLIC KEY-----` and `-----END PUBLIC KEY-----`, and valid ISO-8601 UTC `issuedAt`. Reject malformed payloads before writing to SQLite.
- **FR-002 (Durable Public Key Storage):** Persist validated keys in local SQLite (`mobile_public_keys`) with `key_id` as primary key, `public_key_pem`, and `issued_at`. Provide read helpers returning the most recently issued active key (`ORDER BY issued_at DESC LIMIT 1`) and lookup by `key_id` (retention policy governed by `OQ-03`).
- **FR-003 (Prepare for Offline Action):** Provide a single `Prepare for Offline` / `Refresh Offline Data` / `Retry Preparation` action in the `Overview & Prep` tab of `WorkshopWorkspaceScreen`. Execute both:
  1. Workshop snapshot refresh (`GET /api/v1/workshops/assigned/{workshopId}` → `upsertWorkshops` for `owner_user_id`), and
  2. Public key fetch (`GET /api/v1/auth/public-key` → persist into `mobile_public_keys`).
     Treat each step independently so a failure in one step reports the exact failing step without corrupting valid data stored by the other.
- **FR-004 (Readiness Evaluation):** Compute a deterministic readiness state for `(owner_user_id, workshopId)` from durable local state (no fake in-memory readiness):
  - `ready`: Valid cached workshop exists for `owner_user_id`, valid active public key exists in `mobile_public_keys`, and neither exceeds the staleness threshold (`OQ-02`).
  - `needs-prep`: Missing public key or missing cached workshop snapshot for this `owner_user_id`.
  - `stale`: Both exist locally, but the public key `issuedAt` or workshop `lastSyncedAt` is older than the staleness threshold (`OQ-02`).
  - `failed`: The most recent preparation attempt failed (captures failing step(s), mapped error message, and optional `retryAfterSeconds`) while retaining any previous valid cache metadata.
- **FR-005 (Readiness Hero Card UI — `MS-04`):** Replace the `prepPlaceholder` card at the top of the `Overview & Prep` tab with the Readiness Hero Card matching [ui-design.md](../../../../docs/client/mobile/ui-design.md) (`MS-04`):
  - **Ready (`success`):** Icon + title, shortened `keyId` fingerprint (e.g., first 8 + last 8 hex chars or grouped prefix), key fetched timestamp (`issuedAt`), workshop cached timestamp (`lastSyncedAt`), `Refresh` secondary action, and `Start QR Check-in` CTA (behavior pending `mobile-ticket-capture` per `OQ-05`).
  - **Needs Prep / Stale (`warning`):** Explains specifically what is missing or stale (key, workshop snapshot, or both), shows existing timestamps if present, and primary `Prepare for Offline` CTA.
  - **Failed (`danger`):** Actionable error reason (network, auth, `429`/`503` with `Retry-After`, malformed key, or partial failure), states whether a previous valid cache is still retained with its timestamp, and `Retry Preparation` CTA.
- **FR-006 (Assignment Loss / `404` & `403` Handling):** If workshop refresh returns `404 Not Found` (unassigned, missing, `DRAFT`, or `CANCELED`), remove the workshop row from `owner_user_id`'s `mobile_assigned_workshops` cache (do NOT delete `mobile_public_keys` or `mobile_sync_queue`), never mark the workshop `Ready`, and display an access-loss state with `Back to Workshops`. On `403 Forbidden`, show role/permission error without modifying cached keys.
- **FR-007 (Offline Honesty & Account Isolation):** Never show `Ready` based solely on network status or workshop list cache without a persisted valid public key. Scope workshop readiness strictly to `owner_user_id` (`state.user.id`); `mobile_public_keys` is server-wide asymmetric key material (contains no user PII) and may be shared safely across staff sessions on the same device.
- **FR-008 (Bilingual & Theme Support):** Render all readiness states, step labels, timestamps (`Intl.DateTimeFormat` with `tabular-nums`), error/recovery messages, and helper text in EN (default) and VI (`MOB-UI-006`) using semantic theme tokens in Light and Dark modes (`MOB-UI-001`, `MOB-UI-005`).

## Business Rules (BR)

- **BR-001 (Staff-Only Access):** Only `user.role === "STAFF"` may call `/api/v1/auth/public-key` and `/api/v1/workshops/assigned/{workshopId}`. Non-`STAFF` receives `403`.
- **BR-002 (Fail-Closed Preservation):** Never wipe or overwrite a previously valid `mobile_public_keys` row or `mobile_assigned_workshops` row when a refresh fails (`0`, `401`, `403`, `429`, `500`, `503`, or malformed payload).
- **BR-003 (Atomic Write & Validation):** Validate PEM delimiters and non-empty `keyId`/`issuedAt` before inserting/updating `mobile_public_keys`. Persist each row inside SQLite safely (`INSERT OR REPLACE`).
- **BR-004 (Offline Verification Separation):** `mobile-offline-preparation` prepares and validates key format/metadata only. Actual RS256 QR signature verification (`expo-crypto` SHA-256 + `BigInt`) executes in `mobile-ticket-capture`.
- **BR-005 (No Tight Auto-Retry):** On `429` or `503` (including Redis fail-closed `Retry-After: 30`), surface `Retry-After` seconds when provided and wait for explicit user `Retry Preparation`.
- **BR-006 (Key Rotation Readiness):** When `GET /api/v1/auth/public-key` returns a new `keyId`, update the active key so subsequent captures verify against the rotated key; previous key retention follows `OQ-03`.
- **BR-007 (Anti-Enumeration `404`):** On `404` during workshop refresh, state simply that the workshop is unavailable or no longer assigned to this account (matching `mobile-assigned-workshops` `BR-007`).
- **BR-008 (Completed Workshops):** Behavior for `COMPLETED` workshops (hide/disable vs allow read-only preparation) follows `OQ-05`.

## Endpoint, Payload, Error Mapping & SQLite Schema

### HTTP Endpoint Mapping

| Operation        | Method & Path                                 |  Auth  | Request Params / Headers                                 | Success Response (`data`)                                                                   |
| ---------------- | --------------------------------------------- | :----: | -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Fetch Public Key | `GET /api/v1/auth/public-key`                 | Bearer | `Authorization`, `Accept-Language?`, `X-Correlation-ID?` | `200`: `{ keyId: string, publicKeyPem: string, issuedAt: string (ISO-8601 UTC) }`           |
| Refresh Workshop | `GET /api/v1/workshops/assigned/{workshopId}` | Bearer | `workshopId` (UUID), `Authorization`, `Accept-Language?` | `200`: `StaffAssignedWorkshopDetailResponse` (already integrated in `workshopsHttpAdapter`) |

### RFC 7807 Error Mapping

| HTTP / `error.type`                                | Operations | Client Behavior & User-Facing Feedback                                                                                     |
| -------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| `400 urn:unihub:error:bad-request`                 | Detail     | Invalid workshop ID; mark failed, offer `Back to Workshops`.                                                               |
| `401 urn:unihub:error:unauthorized`                | Both       | Single-flight token refresh in `httpClient`; if refresh fails, redirect to Login while preserving SQLite cache & keys.     |
| `403 urn:unihub:error:forbidden`                   | Both       | Show forbidden message (`STAFF`-only / no access); preserve existing cached keys.                                          |
| `404 urn:unihub:error:not-found`                   | Detail     | Evict workshop from current user's `mobile_assigned_workshops` cache; show unavailable state + `Back to Workshops`.        |
| `429 urn:unihub:error:rate-limited`                | Both       | Show rate-limit warning with `Retry-After` seconds if present; keep previous valid cache marked with its timestamp.        |
| `503 urn:unihub:error:service-unavailable`         | Public Key | Redis unavailable (fail-closed, `Retry-After: 30`); show actionable error, retain previous valid key if any.               |
| `503 urn:unihub:error:service-unavailable`         | Detail     | Primary DB unavailable; show actionable error + `Retry-After` hint, retain previous valid workshop snapshot if any.        |
| `500 urn:unihub:error:internal`                    | Both       | Unexpected server error; show generic retryable error, retain valid cache.                                                 |
| Network error (`isNetworkError: true`, status `0`) | Both       | Mark offline/failed with clear message; keep previous valid cache visible so staff know if they can still proceed offline. |
| Malformed payload (`ZodError` / invalid PEM)       | Public Key | Reject write; show invalid verification-key response error + `Retry Preparation`; preserve previous valid key.             |

### Local SQLite Schema (`mobile_public_keys` — Migration v2)

Matches [database-schema.md](../../../../docs/client/mobile/database-schema.md):

| Column           | Type | Constraints  | Notes                                                                 |
| ---------------- | ---- | ------------ | --------------------------------------------------------------------- |
| `key_id`         | TEXT | PK, NOT NULL | SHA-256 hex lowercase fingerprint of DER-encoded SPKI RSA public key. |
| `public_key_pem` | TEXT | NOT NULL     | X.509 SubjectPublicKeyInfo PEM string.                                |
| `issued_at`      | TEXT | NOT NULL     | ISO-8601 UTC timestamp returned by the server (device fetch time).    |

- `mobile_assigned_workshops` (Migration v1) is reused as-is unless `OQ-04` selects caching `capacity`/`speakers` offline.

## Screen Flow and UI State Matrix (`MS-04`)

```text
/workshops/[id]  (WorkshopWorkspaceScreen — Overview & Prep tab)
  ├── Readiness Hero Card (MS-04 — top of Overview & Prep)
  │     ├── Ready (success): key fingerprint + issuedAt + lastSyncedAt
  │     │     ├── [Start QR Check-in] (pending mobile-ticket-capture per OQ-05)
  │     │     └── [Refresh Offline Data]
  │     ├── Needs Prep / Stale (warning): missing/stale details + existing timestamps
  │     │     └── [Prepare for Offline]
  │     └── Failed (danger): failing step(s) + reason + retained cache notice
  │           └── [Retry Preparation]
  └── Workshop Detail Cards (banner, schedule w/ timezone, location, capacity, description, speakers)
```

| State Family     | Trigger / Condition                                   | Expected UI Behavior                                                                                              | Rule Refs              |
| ---------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `initial`        | Workspace mounts                                      | Immediately read local readiness from SQLite (`mobile_public_keys` + `mobile_assigned_workshops`) before network. | `MOB-UI-004`, `BR-002` |
| `loading`        | Checking SQLite or running `Prepare for Offline`      | Inline spinner on primary CTA (preserving button width); step progress indicator without blocking workshop info.  | `MOB-UI-010`           |
| `empty`          | No public key cached yet (`needs-prep`)               | Clearly state no verification key is downloaded yet and show `Prepare for Offline` CTA.                           | `MOB-UI-010`, `FR-004` |
| `invalid-input`  | N/A (no free-text form on `MS-04`)                    | Not applicable — only action buttons trigger preparation; malformed server key payload is handled under `error`.  | `FR-001`               |
| `error`          | Full or partial failure (`400`/`500`/`503`/`429`/Zod) | `danger` Readiness card naming failing step (public key and/or workshop data) + `Retry-After` if present.         | `MOB-UI-010`, `BR-005` |
| `retry`          | Tap `Retry Preparation` / `Refresh Offline Data`      | Re-runs failed/all preparation steps cleanly; clears prior error banner on success.                               | `FR-003`, `MOB-UI-010` |
| `success`        | Both key and workshop snapshot persisted & fresh      | `success` Readiness card with shortened `keyId` fingerprint, `issuedAt`, `lastSyncedAt`, and primary CTA.         | `MOB-UI-008`, `FR-005` |
| `offline`        | Device offline (`!isOnline` or network error)         | Disable/warn preparation while offline; keep valid cached `Ready`/`Stale` status + timestamps honestly visible.   | `MOB-UI-004`, `BR-002` |
| `permission`     | `403` role mismatch or `404` unassigned workshop      | Clear forbidden / unavailable state with `Back to Workshops` on `404`; never mark workshop `Ready`.               | `BR-001`, `BR-007`     |
| `session-expiry` | `401` after failed refresh                            | Handled by `mobile-access` `onSessionExpired`; clears tokens, preserves SQLite cache & keys, redirects to Login.  | `BR-002`, `MOB-UI-011` |

## Localization, Theme and Platform Concerns

- **EN / VI (`MOB-UI-006`):** Default `"en"`; full key parity for readiness titles, missing/stale reasons, step names, `Retry-After` hints, fingerprint label, timestamps, and CTA labels (`Prepare for Offline` / `Chuẩn bị ngoại tuyến`, `Start QR Check-in` / `Quét mã QR`).
- **Light / Dark (`MOB-UI-001`, `MOB-UI-005`):** Semantic tokens only (`success`/`successSurface`, `warning`/`warningSurface`, `danger`/`dangerSurface`); pair icon + concise label + semantic surface (never color alone).
- **Ergonomics & Accessibility (`MOB-UI-009`, `MOB-UI-012`):** Primary action buttons ≥ 48 pt height; secondary/icon touch targets ≥ 44 pt; `tabular-nums` on timestamps and fingerprint; `accessibilityLabel`/`accessibilityRole` on Readiness card actions; no clipping at 130–150% font scaling.
- **Import Boundaries:** `src/features/attendance/` and `src/features/workshops/` must not import each other directly; composition occurs in `src/bootstrap/` and `src/app/workshops/[id].tsx`.

## Acceptance Criteria (AC)

### Automated Verification (Jest + RNTL v14)

- **AC-001 (`FR-001`, `BR-003`):** `publicKeyHttpAdapter` calls `GET /api/v1/auth/public-key`, validates valid SPKI PEM + `keyId` + `issuedAt`, and rejects malformed PEM or missing fields without throwing unhandled errors.
- **AC-002 (`FR-002`, `BR-002`, `BR-006`):** `publicKeysLocalStore` persists keys via migration v2, returns active key (`ORDER BY issued_at DESC LIMIT 1`), handles key rotation cleanly, and retains prior valid keys on failed refresh (per `OQ-03`).
- **AC-003 (`FR-003`, `FR-004`):** Pure readiness evaluator accurately returns `needs-prep`, `stale`, `ready`, and `failed` across combinations of missing/stale/fresh workshop snapshot and public key.
- **AC-004 (`FR-003`, `BR-002`):** Partial failure (public key succeeds + workshop detail fails, or vice versa) reports exact failing step, preserves previously valid cached data, and succeeds cleanly on retry.
- **AC-005 (`FR-006`, `BR-005`, `BR-007`):** `404` on workshop refresh evicts only that user's workshop row and never marks `Ready` (keeps `mobile_public_keys`); `429` and `503` surface `Retry-After` without tight auto-retry loops.
- **AC-006 (`FR-005`, `FR-007`, `FR-008`):** `ReadinessHeroCard` / `WorkshopWorkspaceScreen` renders `Ready`, `Needs Prep / Stale`, `Failed`, offline, and loading states cleanly in EN/VI and Light/Dark with semantic tokens and accessible roles; EN/VI key parity passes.
- **AC-007 (Migration & Boundaries):** Centralized migrations v1 + v2 run idempotently on fresh and upgraded databases (`PRAGMA user_version`); `npm run lint` (ESLint import boundaries), `npm run typecheck`, and `npm test` all pass.

### Physical-Device Verification Checklist (Expo Go)

- **DEV-001 (Live Preparation Flow):** Open an assigned workshop online → confirm initial `Needs Prep` (if no key cached) → tap `Prepare for Offline` → verify `Ready` state with shortened `keyId` fingerprint, `issuedAt`, and `lastSyncedAt`.
- **DEV-002 (Offline Cold-Start Durability):** After preparing online → enable Airplane Mode → force-close and relaunch Expo Go → open the prepared workshop → confirm `Ready` (or `Stale` if past threshold) persists from SQLite with accurate timestamps.
- **DEV-003 (Offline / Error Recovery):** Attempt `Prepare for Offline` / `Refresh` while offline (or simulated failure) → confirm `Failed` / offline feedback retains the previously cached `Ready` state/timestamp and recovers on reconnect + `Retry`.
- **DEV-004 (Light / Dark & EN / VI):** Verify `MS-04` Readiness Hero Card in both Light and Dark themes, EN ↔ VI switch, and 130–150% font scaling without clipping primary CTAs (`MOB-UI-005`, `MOB-UI-006`, `MOB-UI-012`).

## Approved Decisions (`OQ-01`–`OQ-05`)

All decisions below were approved as **Option A** on 2026-12-25:

- **`OQ-01` (Module ownership & SQLite migration orchestration):**
  - **Option A (Selected):** Create `src/features/attendance/` owning the public-key HTTP adapter, `mobile_public_keys` local store, and readiness model; compose it with `WorkshopWorkspaceScreen` inside `src/app/workshops/[id].tsx` + `src/bootstrap/`; move SQLite migration registration (v1 + v2) to `src/bootstrap/lifecycle/`. _Why:_ Strictly follows `source-structure.md` and ESLint import boundaries, and prepares `features/attendance/` for `mobile-ticket-capture` & `mobile-attendance-sync`.
  - **Option B:** Keep public-key code inside `src/features/workshops/` temporarily. _Trade-off:_ Faster short-term, but requires refactoring when `mobile-ticket-capture` arrives.
- **`OQ-02` (Staleness threshold for `Stale` readiness warning):**
  - **Option A (Selected):** Mark `stale` when `mobile_public_keys.issued_at` OR `mobile_assigned_workshops.last_synced_at` is older than **24 hours** (configurable constant). Still allows offline check-in with a `warning` banner encouraging refresh. _Why:_ Matches typical 1-day campus event prep and balances freshness vs venue offline reality.
  - **Option B:** Mark `stale` after **12 hours**.
  - **Option C:** Never mark `stale` purely by age (only show timestamps; warn only when missing).
- **`OQ-03` (`mobile_public_keys` retention on key rotation):**
  - **Option A (Selected):** Keep historical keys keyed by `key_id` PK (`INSERT OR REPLACE`), selecting the latest `issued_at` as active. _Why:_ Matches `database-schema.md` (`key_id` PK), zero extra schema needed, and preserves older keys if a ticket signed before rotation still needs verification.
  - **Option B:** Delete old keys on rotation and keep only 1 row.
- **`OQ-04` (Scope of `mobile_assigned_workshops` & `MS-03` card badge):**
  - **Option A (Selected):** Keep `mobile_assigned_workshops` schema at v1 (no extra `capacity`/`speakers` columns yet) and show the compact readiness badge (`Ready Offline` / `Needs Prep`) only inside `MS-04` Workspace first — defer `MS-03` list card badges or compute them later once offline ticket capture needs them. _Why:_ Smallest complete change without speculative schema churn.
  - **Option B:** Also add `Ready Offline` / `Needs Prep` badge on `AssignedWorkshopsScreen` cards (computed from existing `mobile_public_keys` + `last_synced_at`) right now.
  - **Option C:** Also extend `mobile_assigned_workshops` (migration v2/v3) to cache `capacity` and `speakers_json` offline.
- **`OQ-05` (`Start QR Check-in` CTA & `COMPLETED` workshop behavior):**
  - **Option A (Selected):** When `Ready`, render `Start QR Check-in` as a disabled button with a concise helper note (_"Available after QR scanner setup"_ / `mobile-ticket-capture`); for `COMPLETED` workshops, keep `Prepare for Offline` hidden/secondary and show a neutral read-only note (_"Workshop completed — offline check-in preparation not required"_). _Why:_ Honest UX with no dead taps or misleading errors.
  - **Option B:** Hide `Start QR Check-in` completely until `mobile-ticket-capture` is implemented, and allow `Prepare for Offline` for `COMPLETED` workshops too.
