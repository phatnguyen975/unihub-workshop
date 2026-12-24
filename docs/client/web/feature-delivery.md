# Web Feature Delivery

## Scope

This catalog tracks proposed and approved web capability bundles and their implementation, verification and human acceptance. Capability IDs belong to this platform and reference applicable product feature IDs.

## References

- [Product Features](../../product-features.md)
- [Source Structure](source-structure.md)
- [Client Specifications](../../../specs/client/README.md)
- [Client Workflow](../../../.agents/workflows/client.md)
- [Client Templates](../../../.agents/templates/client/README.md)

The platform experience map and UI baseline live in `docs/client/web/experience-map.md` and `ui-design.md`; their revisions are recorded in capability artifacts.

## Lifecycle and Readiness

[Client Capability Planning](../feature-planning.md#lifecycle-readiness-and-check-results) is authoritative for lifecycle, readiness, mode/revision history and check-result meanings. This catalog records values for each capability; it does not redefine them. Scope approval alone does not set a capability to `APPROVED`: implementation also requires its approved dependency bundle.

## Delivery Index

> **Inventory Revision:** 1. **Inventory Status:** APPROVED. **Approval:** Human confirmed the 22 web capabilities, scope, recommended order and dependencies on 2026-11-11, aligned with experience-map revision 1. **Mode:** MOCK. The initial inventory lifecycle was `DRAFT`; the inventory state recorded below is `MOCK`; scoped `INTEGRATION` status is summarized in the `Integration` column and detailed in each capability entry and its verification artifact. Local implementation tooling/code/browser smoke is verified under [Web Tooling](tooling.md). Human approved [Web UI Design](ui-design.md) revision 6 and its foundation prototype revision 6 on 2026-11-12. Initial readiness was `WAITING_BUNDLE`; each capability requires compatible spec/prototype/task approval and its declared prerequisites, with subsequent decisions recorded below. Platform scope/foundation approval does not approve capability implementation or acceptance.

Dependency and size definitions are owned by [Client Capability Planning](../feature-planning.md). [Experience Map](experience-map.md) owns the journey/screen/state inventory. Order is recommended; only named prerequisites are hard edges. All capabilities also require the common scope/tooling/foundation/bundle gates.

| Order | Capability ID                   | Outcome                               | Size | Hard Prerequisites                                                                  | State  | Readiness  | Integration |
| ----- | ------------------------------- | ------------------------------------- | ---- | ----------------------------------------------------------------------------------- | ------ | ---------- | ----------- |
| 01    | `web-access`                    | Access and Role Navigation            | M    | None                                                                                | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 02    | `web-workshop-discovery`        | Workshop Discovery and Details        | M    | None                                                                                | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 03    | `web-student-onboarding`        | Student Registration and Verification | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 04    | `web-account-recovery`          | Account Recovery                      | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 05    | `web-account-settings`          | Profile and Account Security          | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 06    | `web-ticket-wallet`             | Registrations and QR Tickets          | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 07    | `web-free-registration`         | Free Workshop Registration            | M    | `web-access`, `web-workshop-discovery`, `web-ticket-wallet`                         | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 08    | `web-paid-registration`         | Paid Workshop Registration            | L    | `web-access`, `web-workshop-discovery`, `web-ticket-wallet`                         | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 09    | `web-registration-cancellation` | Registration Cancellation             | M    | `web-ticket-wallet`                                                                 | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 10    | `web-payment-history`           | Payment History and Status            | M    | `web-access`, `web-ticket-wallet`                                                   | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 11    | `web-member-administration`     | Organization Member Administration    | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 12    | `web-workshop-authoring`        | Workshop Draft Authoring              | L    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 13    | `web-workshop-publishing`       | Workshop Publishing and Updates       | M    | `web-workshop-authoring`                                                            | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 14    | `web-workshop-rescheduling`     | Workshop Rescheduling                 | M    | `web-workshop-publishing`                                                           | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 15    | `web-workshop-cancellation`     | Workshop Cancellation                 | M    | `web-workshop-publishing`                                                           | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 16    | `web-staff-assignment`          | Workshop Staff Assignment             | M    | `web-member-administration`, `web-workshop-publishing`                              | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 17    | `web-registration-roster`       | Organizer Registration Roster         | M    | `web-workshop-publishing`                                                           | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 18    | `web-attendance-monitoring`     | Organizer Attendance Monitoring       | M    | `web-workshop-publishing`, `web-registration-roster`                                | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 19    | `web-staff-workshops`           | Staff Assigned Workshop Portal        | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 20    | `web-notifications`             | In-App Notification Inbox             | M    | `web-access`, `web-ticket-wallet`, `web-workshop-publishing`, `web-staff-workshops` | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 21    | `web-brochure-summary`          | AI Brochure Summary Review            | M    | `web-workshop-authoring`                                                            | `DONE` | `VERIFIED` | `ACCEPTED`  |
| 22    | `web-ingestion-reports`         | Student Ingestion Reject Reports      | M    | `web-access`                                                                        | `DONE` | `VERIFIED` | `ACCEPTED`  |

When implementation artifacts exist, add links to their compatible spec/plan/prototype/verification revisions and the explicit human acceptance; do not link to missing files. Add a separate integration record only when integration work is scoped. The `Integration` column reports the separate `INTEGRATION` lifecycle for each capability: `NOT_STARTED` until integration is scoped, `VERIFICATION_PENDING` while adapter or required checks remain incomplete, and `ACCEPTED` only within the scope recorded in that capability's entry.

## Capability Scope and Traceability

### Access and Role Navigation

**Capability:** `web-access`. **Source Owner:** `identity`.

Visitor entry, role-specific login, initial temporary-password change, session restore/expiry, logout and access/error navigation. No separate dashboard with invented analytics.

**Product References:** `authentication-and-session-management`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-access/SPEC.md) revision 1 on 2026-11-14, [Capability Prototype](../../../specs/client/web/web-access/prototype-review.md) revision 2 and [Task Plan](../../../specs/client/web/web-access/tasks.md) revision 1 as a coherent MOCK bundle on 2026-11-15, with experience/inventory 1 and UI baseline/foundation 6. The explicitly requested React presentation corrections through implementation `72d1160` are approved scoped exceptions recorded at [Web UI Design](ui-design.md#approved-scoped-exceptions-and-dependent-artifacts); historical HTML artifacts retain their original revisions.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-11-16 for implementation `72d116078aba07ce9ee4528eefa98f5d198d2823`. The user explicitly accepted the current capability and confirmed real browser 200% zoom, screen-reader and Edge password-reveal checks passed. [Verification and Acceptance](../../../specs/client/web/web-access/verification.md#human-mock-acceptance-2026-11-16) records 53 unit/component and 76 browser tests, inspected visuals, technical review, human-reported evidence and task closure WA-T01 through WA-T06. No required MOCK check or blocking finding remains. Readiness remains `READY_FOR_BUILD` because all dependency gates are satisfied; lifecycle records completed acceptance. No live API integration, platform all-mock acceptance or next capability was part of that MOCK acceptance.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-15, scoped to login and temporary-password behavior only. See [Integration Plan](../../../specs/client/web/web-access/integration-plan.md) and [Verification](../../../specs/client/web/web-access/verification.md#human-integration-verification-and-acceptance-2026-12-15) for scope, evidence and pending checks. Session-lifecycle and related checks remain pending, as recorded in the verification artifact.

### Workshop Discovery and Details

**Capability:** `web-workshop-discovery`. **Source Owner:** `workshops`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-workshop-discovery/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-workshop-discovery/prototype-review.md) revision 3 and [Task Plan](../../../specs/client/web/web-workshop-discovery/tasks.md) revision 1 as a coherent MOCK bundle on 2026-11-25. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum. Capability lifecycle/readiness are `APPROVED / READY_FOR_BUILD`.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-16, scoped to the manually verified catalog, search/filter, paging and public detail behavior. See [Integration Plan](../../../specs/client/web/web-workshop-discovery/integration-plan.md) and [Verification](../../../specs/client/web/web-workshop-discovery/verification.md#human-integration-verification-and-acceptance-2026-12-16) for evidence and pending checks. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

Public catalog, text/filter search, pagination, workshop schedule/speaker/location/brochure details and available-seat presentation; preserve intended destination when login is needed.

**Product References:** `workshop-catalog-browsing`, `workshop-full-text-search`.

### Student Registration and Verification

**Capability:** `web-student-onboarding`. **Source Owner:** `identity`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-student-onboarding/SPEC.md) revision 1 and [Capability Prototype](../../../specs/client/web/web-student-onboarding/prototype-review.md) revision 1 on 2026-11-30. Human approved [Task Plan](../../../specs/client/web/web-student-onboarding/tasks.md) revision 1 and the coherent MOCK bundle on 2026-12-01. Lifecycle/readiness are `ACCEPTED / READY_FOR_BUILD`. Human MOCK acceptance is recorded in the capability verification artifact; this does not authorize API integration.

Student registration, directory eligibility feedback, identity verification/OTP and activation/retry outcomes. Staff/organizer self-registration excluded.

**Product References:** `user-registration-and-identity-verification`.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-16, scoped to the manually verified registration, activation and resend behavior. See [Integration Plan](../../../specs/client/web/web-student-onboarding/integration-plan.md) and [Verification](../../../specs/client/web/web-student-onboarding/verification.md#human-integration-verification-and-acceptance-2026-12-16) for evidence and pending checks. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

### Account Recovery

**Capability:** `web-account-recovery`. **Source Owner:** `identity`.

Forgot-password request, verification, reset and return to login with anti-enumeration and expired/reused challenge states.

**Product References:** `password-reset`.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-16, scoped to the manually verified password-reset behavior. See [Integration Plan](../../../specs/client/web/web-account-recovery/integration-plan.md) and [Verification](../../../specs/client/web/web-account-recovery/verification.md#human-integration-verification-and-acceptance-2026-12-16) for evidence and pending checks. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

### Profile and Account Security

**Capability:** `web-account-settings`. **Source Owner:** `identity`.

Own profile/avatar, authenticated password change, active sessions and session revocation for supported web roles. Temporary-password entry remains owned by access.

**Product References:** `user-profile-management`, `active-session-management`.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-16, scoped to the manually verified profile, avatar, password-change and active-session behavior. See [Integration Plan](../../../specs/client/web/web-account-settings/integration-plan.md) and [Verification](../../../specs/client/web/web-account-settings/verification.md#human-integration-verification-and-acceptance-2026-12-16) for evidence and pending checks. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

### Registrations and QR Tickets

**Capability:** `web-ticket-wallet`. **Source Owner:** `registrations`.

Own registration list/detail, pending/confirmed/cancelled outcomes, QR ticket visibility and workshop reference. Historical fixtures make this usable before booking UIs.

**Product References:** `free-workshop-registration`, `paid-workshop-registration`, `registration-reconciliation-and-cancellation`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-ticket-wallet/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-ticket-wallet/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-ticket-wallet/tasks.md) revision 1 as a coherent MOCK bundle on 2026-12-06, including the FR-001 registration-date line on each list card, and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-07 on branch `feat/web-ticket-wallet`. The user explicitly accepted the `web-ticket-wallet` MOCK implementation after reviewing the prototype-aligned UI, data fixtures, and automated verification (`npm run format:check`, `npm run verify`: 22 test files, 123 tests passed, production build succeeded). [Verification Record](../../../specs/client/web/web-ticket-wallet/verification.md) tracks the automated checks and remaining human-only checks. No live API integration is started.

**INTEGRATION:** `ACCEPTED`, acceptance revision 1 on 2026-12-18 on branch `feat/web-registration-payments-integration`, scoped to the student ticket-wallet HTTP read surface (`GET /api/v1/registrations/me`, `GET /api/v1/registrations/{id}`, active lookup, QR/download session behavior and runtime composition). The user reviewed the integrated code and completed the feature 06 target checklist in [INTEGRATION-VERIFICATION-PLAN.md](../../../INTEGRATION-VERIFICATION-PLAN.md#4-feature-06--web-ticket-wallet). Automated checks passed on 2026-12-17 (`npm run verify`: 45 test files, 324 tests, ESLint, TypeScript and production build). See [Integration Plan](../../../specs/client/web/web-ticket-wallet/integration-plan.md) and [Verification](../../../specs/client/web/web-ticket-wallet/verification.md#integration---ticket-wallet-http). Integrated browser automation, real 200% zoom, screen-reader certification, real QR scanning and deployment remain pending and are separate decisions.

### Free Workshop Registration

**Capability:** `web-free-registration`. **Source Owner:** `registrations`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-free-registration/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-free-registration/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-free-registration/tasks.md) revision 1 as a coherent MOCK bundle on 2026-12-07 and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-07 on branch `feat/web-free-registration` (`f0b9ce7`). Automated verification passed (`npm run format:check`, `npm run verify`: 24 test files, 129 tests passed, production build succeeded); [Verification Record](../../../specs/client/web/web-free-registration/verification.md) tracks the checks. No live API integration is started.

**INTEGRATION:** `ACCEPTED`, acceptance revision 1 on 2026-12-20 on branch `feat/web-registration-payments-integration` - [Integration Plan](../../../specs/client/web/web-free-registration/integration-plan.md) revision 1 approved on 2026-12-16; HTTP free-registration adapter implemented and user-accepted after target-environment checks (`npm run verify`: 47 test files, 346 tests, ESLint, TypeScript and production build). See [Verification](../../../specs/client/web/web-free-registration/verification.md#integration---free-workshop-registration-http).

From workshop detail, confirm eligible free registration, prevent duplicate submissions, show capacity/conflict/rate-limit outcomes and reach the confirmed ticket.

**Product References:** `free-workshop-registration`.

### Paid Workshop Registration

**Capability:** `web-paid-registration`. **Source Owner:** `payments + registrations`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-paid-registration/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-paid-registration/prototype/index.html) + [prototype review](../../../specs/client/web/web-paid-registration/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-paid-registration/tasks.md) revision 1 as a coherent MOCK bundle on 2026-12-07 and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `NOT RECORDED` — tasks `WPR-T01`–`WPR-T05` are complete and implementation/E2E commits exist (`1b1e18e`–`2fa46f7`), but no capability verification record or explicit human MOCK acceptance line was recorded at delivery. See [Verification Record](../../../specs/client/web/web-paid-registration/verification.md).

**INTEGRATION:** `ACCEPTED`, acceptance revision 1 on 2026-12-20 on branch `feat/web-registration-payments-integration` — [Integration Plan](../../../specs/client/web/web-paid-registration/integration-plan.md) revision 1 approved on 2026-12-16; HTTP paid-registration adapter, Stripe Elements capture (`VITE_STRIPE_PUBLISHABLE_KEY`), and reload-safe pending-resume (`Check status`) implemented (`WPRI-T01`–`WPRI-T04`), verified against `http://localhost` with Stripe test sandbox webhooks, and accepted by the user after refactor (`npm run verify`: 48 test files, 357 tests, ESLint, TypeScript and production build). See [Verification](../../../specs/client/web/web-paid-registration/verification.md#integration---paid-workshop-registration-http).

Reservation/payment UI, user action/redirect recovery, pending/failure/timeout and canonical final status/ticket; retry safely without duplicate charges. No client-created payment confirmation.

**Product References:** `paid-workshop-registration`, `payment-history-and-status`.

### Registration Cancellation

**Capability:** `web-registration-cancellation`. **Source Owner:** `registrations`.

**MOCK Record:** `VERIFICATION_PENDING` — the delivery catalog historically recorded `DONE` / `VERIFIED` on 2026-12-08 and tasks `T-01`–`T-06` are complete (commits `d2c76a3`–`ac85b6e`, PR #59), but `SPEC.md` recorded bundle approval as pending and no capability verification record or explicit human MOCK acceptance line was recorded. See [Verification Record](../../../specs/client/web/web-registration-cancellation/verification.md).

**INTEGRATION:** `ACCEPTED`, acceptance revision 1 on 2026-12-20 on branch `feat/web-registration-payments-integration` — [Integration Plan](../../../specs/client/web/web-registration-cancellation/integration-plan.md) revision 1 approved on 2026-12-16; HTTP cancellation & reconciliation adapter implemented (`WCI-T01`–`WCI-T03`), verified against `http://localhost` (including paid refund flow), and accepted by the user after refactor (`npm run verify`: 48 test files, 357 tests, ESLint, TypeScript and production build). See [Verification](../../../specs/client/web/web-registration-cancellation/verification.md#integration---registration-cancellation-http).

Inspect cancellation eligibility and consequences, confirm once and reconcile the resulting ticket/registration state; existing paid fixtures cover restrictions without requiring the payment UI.

**Product References:** `registration-reconciliation-and-cancellation`.

### Payment History and Status

**Capability:** `web-payment-history`. **Source Owner:** `payments`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-payment-history/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-payment-history/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-payment-history/tasks.md) revision 1 as a coherent Web / `MOCK` bundle on 2026-12-08 and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-08 on branch `feat/web-payment-history`. The user explicitly accepted the `web-payment-history` MOCK implementation after automated verification (`npm run format:check`, `npm run verify`: 32 test files, 181 tests passed, production build succeeded). [Verification Record](../../../specs/client/web/web-payment-history/verification.md) tracks the checks. No live API integration is started.

**INTEGRATION:** `ACCEPTED`, acceptance revision 1 on 2026-12-20 on branch `feat/web-registration-payments-integration` — [Integration Plan](../../../specs/client/web/web-payment-history/integration-plan.md) revision 1 approved on 2026-12-16; HTTP payment history & detail adapter implemented (`PHI-T01`–`PHI-T03`), verified against `http://localhost`, and accepted by the user after refactor (`npm run verify`: 48 test files, 357 tests, ESLint, TypeScript and production build). See [Verification](../../../specs/client/web/web-payment-history/verification.md#integration---payment-history-http).

Own payment list/detail, related registration navigation, pending/failure/reconciled status and empty/error states; no finance administration or unsupported refund actions.

**Product References:** `payment-history-and-status`.

### Organization Member Administration

**Capability:** `web-member-administration`. **Source Owner:** `identity`.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-21 on branch `feat/web-member-administration` (`7a39d37`). The user manually verified the integrated live behavior (including suspend/restore after the read-only transaction fix `cd756ed`) and the polished React/Tailwind UI. Automated checks passed (`apps/web`: `npm run format:check`, `npm run verify`: 54 test files / 375 tests; `apps/backend`: targeted IAM member detail and status tests). See [Verification](../../../specs/client/web/web-member-administration/verification.md).

Organization-scoped member list/detail, staff/organizer provisioning and active-status management with confirmation and self/role restrictions. No cross-tenant powers.

**Product References:** `organization-member-management`.

### Workshop Draft Authoring

**Capability:** `web-workshop-authoring`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-workshop-authoring/SPEC.md) revision 1 (with decisions `D-01`–`D-08`) and [Task Plan](../../../specs/client/web/web-workshop-authoring/tasks.md) revision 1 on 2026-12-22 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-22 on branch `feat/web-workshop-authoring` (`1248c40`). The user manually verified the integrated live behavior (list, filters/sort, cursor load-more, create/edit/delete draft, cover & speaker media uploads, `organizationName` display, and polished React/Tailwind UI). See [Verification](../../../specs/client/web/web-workshop-authoring/verification.md).

Organizer workshop list, create/save/edit draft, validation, speakers/schedule/location/capacity/pricing and supported media/brochure attachment. Split tasks by vertical slice, not separate unrelated screen features.

**Product References:** `workshop-creation-and-draft-management`.

### Workshop Publishing and Updates

**Capability:** `web-workshop-publishing`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-workshop-publishing/SPEC.md) revision 1 (with decisions `D-01`–`D-06`) and [Task Plan](../../../specs/client/web/web-workshop-publishing/tasks.md) revision 1 on 2026-12-22 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-23 on branch `feat/web-workshop-publishing` (`d71b044`). The user manually verified the integrated live behavior (publish readiness checklist, `DRAFT` → `PUBLISHED` transition, post-publish editing, capacity floor validation, worker TTL cleanup fix, and 60s SWR cache refresh). See [Verification](../../../specs/client/web/web-workshop-publishing/verification.md).

Review publish readiness, publish and inspect/manage the allowed post-publish fields/transitions. Reuse authoring UI with lifecycle constraints.

**Product References:** `workshop-publishing-and-update`.

### Workshop Rescheduling

**Capability:** `web-workshop-rescheduling`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-workshop-rescheduling/SPEC.md) revision 1 (with decisions `D-01`–`D-06`) and [Task Plan](../../../specs/client/web/web-workshop-rescheduling/tasks.md) revision 1 on 2026-12-23 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-23 on branch `feat/web-workshop-rescheduling` (`1a8a909`). The user manually verified the integrated live behavior (status-gated **Reschedule** actions across List, Detail, and Published Editor; client validation; `200 OK` reschedule preserving unsaved editor fields; `422` speaker/location collision error handling; and polished dialog UI). Automated checks passed (`npm run format:check`, `npm run lint`: 0 errors / 0 warnings, `npm run typecheck`, `npm test`: 63 test files / 423 tests, `npm run build`). See [Verification](../../../specs/client/web/web-workshop-rescheduling/verification.md).

Review schedule change, affected participants and allowed lifecycle constraints, confirm and display resulting schedule/notification outcome without implementing notification delivery.

**Product References:** `workshop-rescheduling`.

### Workshop Cancellation

**Capability:** `web-workshop-cancellation`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-workshop-cancellation/SPEC.md) revision 1 (with decisions `D-01`–`D-06`) and [Task Plan](../../../specs/client/web/web-workshop-cancellation/tasks.md) revision 1 on 2026-12-23 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-23 on branch `feat/web-workshop-cancellation` (`5c26baa`). The user manually verified the integrated live behavior (status- and `endsAt`-gated **Cancel workshop** actions across List, Detail, and Published Editor; `CancelWorkshopDialog` impact notice and `reason` validation; `200 OK` cancellation displaying `canceledAt`; and `btnDanger` hover/tooltip polish). Automated checks passed (`npm run format:check`, `npm run lint`: 0 errors / 0 warnings, `npm run typecheck`, `npm test`: 64 test files / 433 tests, `npm run build`). See [Verification](../../../specs/client/web/web-workshop-cancellation/verification.md).

Review event cancellation impact, confirm destructive action and present final lifecycle plus applicable registration/payment consequences; no invented automatic refunds.

**Product References:** `workshop-cancellation`.

### Workshop Staff Assignment

**Capability:** `web-staff-assignment`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-staff-assignment/SPEC.md) revision 1 (with decisions `D-01`–`D-07`) and [Task Plan](../../../specs/client/web/web-staff-assignment/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-staff-assignment` (`c4de14c`). The user manually verified the integrated live behavior and polished React/Tailwind UI (assigned staff roster across statuses, debounced search + persistent multi-select batch assign, single revoke, backdrop dismiss, balanced dialog spacing, avatar borders). Automated checks passed (`npm run format:check`, `npm run lint`: 0 errors / 0 warnings, `npm run typecheck`, `npm test`: 67 test files / 447 tests, `npm run build`). See [Verification](../../../specs/client/web/web-staff-assignment/verification.md).

List eligible organization staff, assign/unassign to an owned workshop and display eligibility/conflict results. User provisioning and workshop context are prerequisite outputs.

**Product References:** `workshop-staff-assignment`.

### Organizer Registration Roster

**Capability:** `web-registration-roster`. **Source Owner:** `registrations`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-registration-roster/SPEC.md) revision 1 (with decisions `D-01`–`D-07`) and [Task Plan](../../../specs/client/web/web-registration-roster/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-registration-roster`. The user manually verified the integrated live behavior (summary KPIs, status filters, cursor pagination, live SSE `registration.updated` after `SecurityConfig` ASYNC dispatch and `RealtimeRedisConfig` fixes, 401 stream token refresh) and the polished React/Tailwind UI (no refresh banner, semantic `Live`/`Manual` badge, clean status chips without dots). Automated checks passed (`apps/web`: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`: 71 test files / 465 tests, `npm run build`; `apps/backend`: `gradlew :compileJava`). See [Verification](../../../specs/client/web/web-registration-roster/verification.md).

Organization/workshop-scoped roster, registration states, supported filters and totals; respect participant privacy. Use fixtures rather than waiting for student booking UI.

**Product References:** `workshop-registration-monitoring-and-roster`.

### Organizer Attendance Monitoring

**Capability:** `web-attendance-monitoring`. **Source Owner:** `attendance`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-attendance-monitoring/SPEC.md) revision 1 (with decisions `D-01`–`D-07`) and [Task Plan](../../../specs/client/web/web-attendance-monitoring/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype, plus additive `D-03` backend student enrichment).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-attendance-monitoring`. The user manually verified the integrated live behavior (KPIs, `D-03` student enrichment on `recentScans`, cross-links between `Registrations` and `Attendance`, aligned layout/stream badge/title, and shared multiplexed SSE hub across route transitions). Automated checks passed (`apps/web`: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`: 75 test files / 481 tests, `npm run build`; `apps/backend`: `gradlew.bat :test --tests "com.unihub.workshop.attendances.*" --no-daemon`). See [Verification](../../../specs/client/web/web-attendance-monitoring/verification.md).

Workshop attendance summary/detail alongside participant context, loading/stale/reconnect outcomes and reconciled counts. No organizer scan controls or device queue editor.

**Product References:** `live-attendance-monitoring`, `attendance-sync-reconciliation`.

### Staff Assigned Workshop Portal

**Capability:** `web-staff-workshops`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-staff-workshops/SPEC.md) revision 1 (with decisions `D-01`–`D-06`) and [Task Plan](../../../specs/client/web/web-staff-workshops/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype, plus additive `D-02`/`D-03` backend detail endpoint and metadata).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-staff-workshops` (`0d7db44`). The user manually verified the integrated live behavior (assigned list with `CustomSelect` status filter, URL-synced search/date filters, cursor pagination, `PUBLISHED` & `COMPLETED` detail view, read-only attendance snapshot without PII, mobile hand-off card, and UI polish). Automated checks passed (`apps/web`: `npm run format:check`, `npm run lint`: 0 errors / 0 warnings, `npm run typecheck`, `npm test`: 79 test files / 496 tests, `npm run build`; `apps/backend`: targeted `workshops` staff tests). See [Verification](../../../specs/client/web/web-staff-workshops/verification.md).

STAFF list/detail of assigned workshops, schedule/location and preparation guidance; hand off scanning to mobile. No web camera, offline capture or sync queue.

**Product References:** `mobile-offline-checkin`.

### In-App Notification Inbox

**Capability:** `web-notifications`. **Source Owner:** `notifications`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-notifications/SPEC.md) revision 1 (with decisions `D-01`–`D-06`) and [Task Plan](../../../specs/client/web/web-notifications/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-notifications` (`7051174`). The user manually verified the live header bell badge/popover, `/notifications` inbox (`All`/`Unread` chips, cursor **Load more**), SSE realtime sync, multi-account isolation (`key={userId}`), cumulative `readIds` mark-read state, and UI polish. See [Verification](../../../specs/client/web/web-notifications/verification.md).

Role-scoped inbox, unread/read/read-all behavior and safe navigation to accessible tickets/workshops. Typed notification links may add targets as their capabilities are available.

**Product References:** `in-app-notification-management`.

### AI Brochure Summary Review

**Capability:** `web-brochure-summary`. **Source Owner:** `workshops`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-brochure-summary/SPEC.md) revision 1 (with decisions `D-01`–`D-08`) and [Task Plan](../../../specs/client/web/web-brochure-summary/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype, Tiptap v3 review editor, additive `fileName`/`byteSize`/`uploadedAt` metadata on `GET .../summary-job`).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-brochure-summary` (`b315155`). The user manually verified the integrated live behavior (PDF upload, SSE + fallback polling, Tiptap review editor with `trailingNode: false` and even Markdown padding, `Replace`/`Append`/`Copy` + 5,000-char guard, Markdown rendering on detail/discovery/staff views, and `Cancel workshop` header alignment). Automated checks passed (`apps/web`: `npm run lint`, `npm run typecheck`, `npm test`: 89 test files / 529 tests, `npm run build`; workshops re-run: 27 test files / 124 tests; `apps/backend`: targeted brochure unit/controller tests). See [Verification](../../../specs/client/web/web-brochure-summary/verification.md).

Request summary for attached brochure, inspect processing/success/failure, review suggested text and apply through allowed draft editing. No automatic overwrite or requirement that all events use AI.

**Product References:** `ai-brochure-summarization`.

### Student Ingestion Reject Reports

**Capability:** `web-ingestion-reports`. **Source Owner:** `operations`.

**INTEGRATION Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-ingestion-reports/SPEC.md) revision 1 (with decisions `D-01`–`D-07`) and [Task Plan](../../../specs/client/web/web-ingestion-reports/tasks.md) revision 1 on 2026-12-24 for direct React + Tailwind CSS v4 integration against the live backend API (`INTEGRATION` mode; no mock build or HTML prototype, plus targeted `D-06`/`D-07` backend and worker alignment).

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-24 on branch `feat/web-ingestion-reports` (`dab07c4`). The user verified the integrated live behavior and polished React/Tailwind UI (responsive table/cards, KPI strip, outcome filter chips, cursor pagination, detail dialog with copy ID and clean Reject Artifact padding, MinIO path-style + `public-url-base` presigning, `size` clamping, notification deep link, and bold sidebar organization title). All 22 web capabilities in this catalog are now `DONE / ACCEPTED`. See [Verification](../../../specs/client/web/web-ingestion-reports/verification.md).

Authorized organizer lists organization-scoped ingestion job reports, inspects outcomes/rejected-record context and downloads the available reject artifact with expiry/access/error feedback. Notifications provide an alternate entry point. No CSV upload, schedule control or infrastructure administration.

**Product References:** `ingestion-reject-report`.

## Prerequisite Output Records

Before a build task consumes a prerequisite, its task plan names the producer capability, required output (view/service/schema/transition), approved artifact revision and verification evidence. The catalog lists capability-level edges; an entire producer need not be accepted when only one approved, verified output is consumed. Common mock fixtures do not claim implemented provider/UI behavior.

## Blocking Relationships

| Prerequisite                | Directly Blocks                                                                                                                                                                                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web-access`                | `web-student-onboarding`, `web-account-recovery`, `web-account-settings`, `web-ticket-wallet`, `web-free-registration`, `web-paid-registration`, `web-payment-history`, `web-member-administration`, `web-workshop-authoring`, `web-staff-workshops`, `web-notifications`, `web-ingestion-reports` |
| `web-workshop-discovery`    | `web-free-registration`, `web-paid-registration`                                                                                                                                                                                                                                                   |
| `web-ticket-wallet`         | `web-free-registration`, `web-paid-registration`, `web-registration-cancellation`, `web-payment-history`, `web-notifications`                                                                                                                                                                      |
| `web-member-administration` | `web-staff-assignment`                                                                                                                                                                                                                                                                             |
| `web-workshop-authoring`    | `web-workshop-publishing`, `web-brochure-summary`                                                                                                                                                                                                                                                  |
| `web-workshop-publishing`   | `web-workshop-rescheduling`, `web-workshop-cancellation`, `web-staff-assignment`, `web-registration-roster`, `web-attendance-monitoring`, `web-notifications`                                                                                                                                      |
| `web-registration-roster`   | `web-attendance-monitoring`                                                                                                                                                                                                                                                                        |
| `web-staff-workshops`       | `web-notifications`                                                                                                                                                                                                                                                                                |

Leaf capabilities can still be required for platform acceptance even when they block no other build. Transitive blockers follow the prerequisite chain.

## Verification and Acceptance

Record test commands/results, visual inspection, platform/device, artifact revisions and pending checks in the capability verification artifact. Required native evidence is supplied through proven device access or human review. Acceptance is recorded only after an explicit human decision.

## Presentation Implementation (Tailwind Utilities)

Web product surfaces follow a utility-first presentation convention. Use Tailwind CSS v4 utilities for new and revised UI; keep `src/app/styles/global.css` limited to `@theme` token mappings, base resets and shared keyframes, and place recurring compositions in `src/shared/ui/styles.ts`. Semantic marker classes may remain as automated-test and accessibility hooks while appearance comes from utility classes. New capabilities must not reintroduce component CSS that can silently override the utility layer or duplicate shared compositions.

Verify presentation changes against the affected capability and record commands, viewports, locales, themes, inspection results and pending human checks in that capability's `verification.md`. Capability-level presentation evidence does not imply platform-wide verification, MOCK acceptance or integration acceptance, and each capability's verification record owns its own scope and status.

## Mode and Revision Records

Use separate rows for each `(Capability ID, Mode)` pair. The plan column links `tasks.md` for `MOCK` and `integration-plan.md` for `INTEGRATION`. Link mode/revision-labelled verification and acceptance entries; preserve accepted mock evidence when integration begins. Required pending checks use `VERIFICATION_PENDING`, not `VERIFIED` or `ACCEPTED`. An accepted historical revision does not approve changed dependencies.

This catalog is the shared web delivery index for every current and future capability. Capability entries follow the same pattern regardless of scope:

1. `Capability`, source owner, outcome scope and product references.
2. `MOCK` design and acceptance summaries, linked to the capability `SPEC.md`, prototype review, `tasks.md` and `verification.md` when those artifacts exist.
3. `INTEGRATION` status or acceptance summary, added only when integration is scoped for that capability, linked to its `integration-plan.md` and the `INTEGRATION` section of its `verification.md`.

Keep detailed scope boundaries, mappings, commands, targets, evidence and pending checks in the capability artifacts, not repeated here. A catalog entry records only the capability ID, mode, linked revision, decision state and any explicit acceptance scope needed to interpret that evidence. Acceptance is capability- and mode-scoped: it does not imply acceptance of another capability, a sibling integration plan, platform-wide integration, or deployment.

New capabilities use the same entry pattern from the delivery index: add the capability row and section skeleton when the capability is established, then fill design, acceptance and integration fields only as their artifacts and human decisions exist.

## Platform Mock Acceptance

When `client-accept all-mock` is requested, record the explicit capability inventory/revisions, cross-capability journey checks, pending evidence and human decision here. Link each capability verification record. Keep this section without an acceptance claim until the human confirms the declared scope.
