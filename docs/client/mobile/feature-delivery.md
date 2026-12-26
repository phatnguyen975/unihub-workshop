# Mobile Feature Delivery

## Scope

This catalog tracks proposed and approved mobile capability bundles and their implementation, verification and human acceptance. Capability IDs belong to this platform and reference applicable product feature IDs.

## References

- [Product Features](../../product-features.md)
- [Source Structure](source-structure.md)
- [Mobile UI Design](ui-design.md)
- [Mobile Tooling Plan](tooling-plan.md)
- [Mobile Tooling](tooling.md)
- [Client Specifications](../../../specs/client/README.md)
- [Client Workflow](../../../.agents/workflows/client.md)
- [Client Templates](../../../.agents/templates/client/README.md)

The platform experience map and UI baseline live in `docs/client/mobile/experience-map.md` and `ui-design.md`; their revisions are recorded in capability artifacts.

## Lifecycle and Readiness

[Client Capability Planning](../feature-planning.md#lifecycle-readiness-and-check-results) is authoritative for lifecycle, readiness, mode/revision history and check-result meanings. This catalog records values for each capability; it does not redefine them. Scope approval alone does not set a capability to `APPROVED`: implementation also requires its approved dependency bundle.

## Delivery Index

> **Inventory Revision:** 1. **Inventory Status:** APPROVED. **Approval:** Human confirmed the 8 mobile capabilities, scope, recommended order and dependencies on 2026-11-11, aligned with experience-map revision 1. **Tooling:** Local implementation tooling (`lint`, `typecheck`, `test`, Expo SDK 58 packages and import boundaries) is verified under [Mobile Tooling](tooling.md) (2026-12-25). **UI Baseline:** [Mobile UI Design](ui-design.md) revision 1 is `APPROVED` (2026-12-25; no `foundation-prototype/` per scoped exception `MOB-EX-001`). Capability lifecycle remains `DRAFT` and readiness is `WAITING_BUNDLE` until each capability bundle is scoped and approved. This is scope/foundation approval, not implementation approval or acceptance.

Dependency and size definitions are owned by [Client Capability Planning](../feature-planning.md). [Experience Map](experience-map.md) owns the journey/screen/state inventory. Order is recommended; only named prerequisites are hard edges. All capabilities also require the common scope/tooling/foundation/bundle gates.

| Order | Capability ID                  | Outcome                             | Size | Hard Prerequisites                           | State   | Readiness        | Integration   |
| ----- | ------------------------------ | ----------------------------------- | ---- | -------------------------------------------- | ------- | ---------------- | ------------- |
| 01    | `mobile-access`                | Staff Access and Session            | M    | None                                         | `DONE`  | `VERIFIED`       | `ACCEPTED`    |
| 02    | `mobile-assigned-workshops`    | Assigned Workshop Selection         | M    | `mobile-access`                              | `DONE`  | `VERIFIED`       | `ACCEPTED`    |
| 03    | `mobile-offline-preparation`   | Offline Readiness and Preparation   | M    | `mobile-assigned-workshops`                  | `DONE`  | `VERIFIED`       | `ACCEPTED`    |
| 04    | `mobile-ticket-capture`        | Offline QR Attendance Capture       | L    | `mobile-offline-preparation`                 | `DONE`  | `VERIFIED`       | `ACCEPTED`    |
| 05    | `mobile-attendance-sync`       | Attendance Queue and Reconciliation | L    | `mobile-ticket-capture`                      | `DONE`  | `VERIFIED`       | `ACCEPTED`    |
| 06    | `mobile-attendance-monitoring` | Assigned Workshop Attendance Status | M    | `mobile-attendance-sync`                     | `DONE`  | `VERIFIED`       | `ACCEPTED`    |
| 07    | `mobile-account-settings`      | Staff Profile and Security          | M    | `mobile-access`                              | `DONE`  | `VERIFIED` | `ACCEPTED` |
| 08    | `mobile-notifications`         | Staff Notification Inbox            | M    | `mobile-access`, `mobile-assigned-workshops` | `DONE`  | `VERIFIED`       | `ACCEPTED`    |

When implementation artifacts exist, add links to their compatible spec/plan/prototype/verification revisions and the explicit human acceptance; do not link to missing files. Add a separate integration record only when integration work is scoped.

## Capability Scope and Traceability

### Staff Access and Session

**Capability:** `mobile-access`. **Source Owner:** `identity`.

STAFF-only login, mandatory initial password change, session restore/expiry/logout and wrong-role handling. Recovery links to the web recovery flow; no self-registration.

**Product References:** `authentication-and-session-management`.

### Assigned Workshop Selection

**Capability:** `mobile-assigned-workshops`. **Source Owner:** `workshops`.

Assigned workshop list/detail, date/location and selected-workshop context with loading/empty/access-loss feedback. Independent of organizer web UI through fixture assignment data.

**Product References:** `mobile-offline-checkin`.

### Offline Readiness and Preparation

**Capability:** `mobile-offline-preparation`. **Source Owner:** `workshops + attendance`.

Obtain/cache required assignment and verification data, check readiness/key freshness, show last successful preparation and download/refresh failure. Persist actual local data while mocking the provider.

**Product References:** `mobile-offline-checkin`, `public-key-distribution`.

### Offline QR Attendance Capture

**Capability:** `mobile-ticket-capture`. **Source Owner:** `attendance`.

Camera permission/recovery, scan and verify ticket against selected workshop, reject invalid/wrong-workshop/duplicate cases, atomically persist capture with stable identity and show locally recorded/pending feedback, not server-confirmed attendance.

**Product References:** `mobile-offline-checkin`.

### Attendance Queue and Reconciliation

**Capability:** `mobile-attendance-sync`. **Source Owner:** `attendance`.

Inspect durable pending/result records, sync/retry safely, reconcile accepted/duplicate/invalid/failure results and recover from network interruption/relaunch without losing captures or changing replay identity.

**Product References:** `attendance-sync-reconciliation`.

### Assigned Workshop Attendance Status

**Capability:** `mobile-attendance-monitoring`. **Source Owner:** `attendance`.

Assigned-workshop status with explicitly separate local pending and provider-confirmed totals, stale/offline state and refresh/live reconnect feedback. No organization-wide dashboard.

**Product References:** `live-attendance-monitoring`, `attendance-sync-reconciliation`.

### Staff Profile and Security

**Capability:** `mobile-account-settings`. **Source Owner:** `identity`.

Own profile/avatar, password change and active-session revocation; account-switch/unsent-data decisions obey approved retention policy, not silent queue deletion.

**Product References:** `user-profile-management`, `active-session-management`.

### Staff Notification Inbox

**Capability:** `mobile-notifications`. **Source Owner:** `notifications`.

Staff-relevant inbox/read state and safe workshop navigation. Explicit offline/unavailable behavior; notification delivery channels are not mobile infrastructure features.

**Product References:** `in-app-notification-management`.

## Prerequisite Output Records

Before a build task consumes a prerequisite, its task plan names the producer capability, required output (view/service/schema/transition), approved artifact revision and verification evidence. The catalog lists capability-level edges; an entire producer need not be accepted when only one approved, verified output is consumed. Common mock fixtures do not claim implemented provider/UI behavior.

## Blocking Relationships

| Prerequisite                 | Directly Blocks                                                                |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `mobile-access`              | `mobile-account-settings`, `mobile-assigned-workshops`, `mobile-notifications` |
| `mobile-assigned-workshops`  | `mobile-offline-preparation`, `mobile-notifications`                           |
| `mobile-offline-preparation` | `mobile-ticket-capture`                                                        |
| `mobile-ticket-capture`      | `mobile-attendance-sync`                                                       |
| `mobile-attendance-sync`     | `mobile-attendance-monitoring`                                                 |

Leaf capabilities can still be required for platform acceptance even when they block no other build. Transitive blockers follow the prerequisite chain.

## Verification and Acceptance

Record test commands/results, visual inspection, platform/device, artifact revisions and pending checks in the capability verification artifact. Required native evidence is supplied through proven device access or human review. Acceptance is recorded only after an explicit human decision.

## Mode and Revision Records

Use separate rows for each `(Capability ID, Mode)` pair. The plan column links `tasks.md` for `MOCK` and `integration-plan.md` for `INTEGRATION`. Link mode/revision-labelled verification and acceptance entries; preserve accepted mock evidence when integration begins. Required pending checks use `VERIFICATION_PENDING`, not `VERIFIED` or `ACCEPTED`. An accepted historical revision does not approve changed dependencies.

| Capability ID                  | Mode          | Spec Revision                                                                                               | Design Baseline                     | Notes                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mobile-access`                | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-access/SPEC.md) (rev 1, `APPROVED` 2026-12-25)                | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-05` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-access/tasks.md) (`T-01`–`T-06` completed). Automated checks PASS (9 suites, 34 tests) and live Expo Go flow confirmed; `DONE` / `VERIFIED` / `ACCEPTED` (PR #76).                                                                                         |
| `mobile-assigned-workshops`    | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-assigned-workshops/SPEC.md) (rev 1, `APPROVED` 2026-12-25)    | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-05` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-assigned-workshops/tasks.md) (Phase A `MA-FX-01`–`MA-FX-06` and Phase B/C `T-01`–`T-06` completed). Automated checks PASS (15 suites, 53 tests; Prettier, ESLint, strict TS) and live Expo Go UI/flow confirmed; `DONE` / `VERIFIED` / `ACCEPTED`. |
| `mobile-offline-preparation`   | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-offline-preparation/SPEC.md) (rev 1, `APPROVED` 2026-12-25)   | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-05` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-offline-preparation/tasks.md) (`T-01`–`T-06` completed + UI polish & `MarkdownText`). Automated checks PASS (22 suites, 81 tests; Prettier, ESLint, strict TS) and live Expo Go UI/flow confirmed; `DONE` / `VERIFIED` / `ACCEPTED`.               |
| `mobile-ticket-capture`        | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-ticket-capture/SPEC.md) (rev 1, `APPROVED` 2026-12-25)        | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-05` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-ticket-capture/tasks.md) (`T-01`–`T-06` completed). Automated checks PASS (`format:check`, `lint`, `typecheck`, unit tests, and local `OfflineSyncBanner.test.tsx`) and live Expo Go flow accepted (2026-12-26); `DONE` / `VERIFIED` / `ACCEPTED`. |
| `mobile-attendance-sync`       | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-attendance-sync/SPEC.md) (rev 1, `APPROVED` 2026-12-26)       | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-06` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-attendance-sync/tasks.md) (`T-01`–`T-06` completed). Automated checks PASS (`format:check`, `lint`, `typecheck`, 33 suites / 128 tests) and live Expo Go flow accepted (2026-12-26); `DONE` / `VERIFIED` / `ACCEPTED`.                             |
| `mobile-attendance-monitoring` | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-attendance-monitoring/SPEC.md) (rev 1, `APPROVED` 2026-12-26) | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-06` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-attendance-monitoring/tasks.md) (`T-01`–`T-06` completed + Expo Go UI polish). Automated checks PASS (`format:check`, `lint`, `typecheck`, 40 suites / 157 tests) and live Expo Go flow accepted (2026-12-26); `DONE` / `VERIFIED` / `ACCEPTED`.   |
| `mobile-notifications`         | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-notifications/SPEC.md) (rev 1, `APPROVED` 2026-12-26)         | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-06` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-notifications/tasks.md) (`T-01`–`T-06` completed + SQLite `serializeTransactions` fix & Expo Go UI polish). Automated checks PASS (`format:check`, `lint`, `typecheck`, 48 suites / 199 tests) and live Expo Go flow accepted (2026-12-26); `DONE` / `VERIFIED` / `ACCEPTED`. |
| `mobile-account-settings`      | `INTEGRATION` | [SPEC.md](../../../specs/client/mobile/mobile-account-settings/SPEC.md) (rev 1, `APPROVED` 2026-12-26)      | `ui-design.md` rev 1 (`MOB-EX-001`) | Direct `INTEGRATION` approved (`OQ-01`–`OQ-06` = A; no `MOCK`/HTML prototype). Plan: [tasks.md](../../../specs/client/mobile/mobile-account-settings/tasks.md) (`T-01`–`T-06` completed + XHR FormData upload fix, avatar initials fallback & UI polish). Automated checks PASS (`format:check`, `lint`, `typecheck`, 55 suites / 227 tests) and live Expo Go flow accepted (2026-12-26); `DONE` / `VERIFIED` / `ACCEPTED`. |

## Platform Mock Acceptance

When `client-accept all-mock` is requested, record the explicit capability inventory/revisions, cross-capability journey checks, pending evidence and human decision here. Link each capability verification record. Keep this section without an acceptance claim until the human confirms the declared scope.
