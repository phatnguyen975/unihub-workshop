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

> **Inventory Revision:** 1. **Inventory Status:** APPROVED. **Approval:** Human confirmed the 22 web capabilities, scope, recommended order and dependencies on 2026-11-11, aligned with experience-map revision 1. **Mode:** MOCK. The initial inventory lifecycle was `DRAFT`; current capability states are recorded below; local implementation tooling/code/browser smoke is verified under [Web Tooling](tooling.md). Human approved [Web UI Design](ui-design.md) revision 6 and its foundation prototype revision 6 on 2026-11-12. Initial readiness was `WAITING_BUNDLE`; each capability requires compatible spec/prototype/task approval and its declared prerequisites, with subsequent decisions recorded below. Platform scope/foundation approval does not approve capability implementation or acceptance.

Dependency and size definitions are owned by [Client Capability Planning](../feature-planning.md). [Experience Map](experience-map.md) owns the journey/screen/state inventory. Order is recommended; only named prerequisites are hard edges. All capabilities also require the common scope/tooling/foundation/bundle gates.

| Order | Capability ID                   | Outcome                               | Size | Hard Prerequisites                                                                  | State   | Readiness        |
| ----- | ------------------------------- | ------------------------------------- | ---- | ----------------------------------------------------------------------------------- | ------- | ---------------- |
| 01    | `web-access`                    | Access and Role Navigation            | M    | None                                                                                | `DONE`  | `VERIFIED`       |
| 02    | `web-workshop-discovery`        | Workshop Discovery and Details        | M    | None                                                                                | `DONE`  | `VERIFIED`       |
| 03    | `web-student-onboarding`        | Student Registration and Verification | M    | `web-access`                                                                        | `DONE`  | `VERIFIED`       |
| 04    | `web-account-recovery`          | Account Recovery                      | M    | `web-access`                                                                        | `DONE`  | `VERIFIED`       |
| 05    | `web-account-settings`          | Profile and Account Security          | M    | `web-access`                                                                        | `DONE`  | `VERIFIED`       |
| 06    | `web-ticket-wallet`             | Registrations and QR Tickets          | M    | `web-access`                                                                        | `DONE`  | `VERIFIED`       |
| 07    | `web-free-registration`         | Free Workshop Registration            | M    | `web-access`, `web-workshop-discovery`, `web-ticket-wallet`                         | `DONE`  | `VERIFIED`       |
| 08    | `web-paid-registration`         | Paid Workshop Registration            | L    | `web-access`, `web-workshop-discovery`, `web-ticket-wallet`                         | `DONE`  | `VERIFIED`       |
| 09    | `web-registration-cancellation` | Registration Cancellation             | M    | `web-ticket-wallet`                                                                 | `DONE`  | `VERIFIED`       |
| 10    | `web-payment-history`           | Payment History and Status            | M    | `web-access`, `web-ticket-wallet`                                                   | `DONE`     | `VERIFIED`       |
| 11    | `web-member-administration`     | Organization Member Administration    | M    | `web-access`                                                                        | `DRAFT` | `WAITING_BUNDLE` |
| 12    | `web-workshop-authoring`        | Workshop Draft Authoring              | L    | `web-access`                                                                        | `DRAFT` | `WAITING_BUNDLE` |
| 13    | `web-workshop-publishing`       | Workshop Publishing and Updates       | M    | `web-workshop-authoring`                                                            | `DRAFT` | `WAITING_BUNDLE` |
| 14    | `web-workshop-rescheduling`     | Workshop Rescheduling                 | M    | `web-workshop-publishing`                                                           | `DRAFT` | `WAITING_BUNDLE` |
| 15    | `web-workshop-cancellation`     | Workshop Cancellation                 | M    | `web-workshop-publishing`                                                           | `DRAFT` | `WAITING_BUNDLE` |
| 16    | `web-staff-assignment`          | Workshop Staff Assignment             | M    | `web-member-administration`, `web-workshop-publishing`                              | `DRAFT` | `WAITING_BUNDLE` |
| 17    | `web-registration-roster`       | Organizer Registration Roster         | M    | `web-workshop-publishing`                                                           | `DRAFT` | `WAITING_BUNDLE` |
| 18    | `web-attendance-monitoring`     | Organizer Attendance Monitoring       | M    | `web-workshop-publishing`, `web-registration-roster`                                | `DRAFT` | `WAITING_BUNDLE` |
| 19    | `web-staff-workshops`           | Staff Assigned Workshop Portal        | M    | `web-access`                                                                        | `DRAFT` | `WAITING_BUNDLE` |
| 20    | `web-notifications`             | In-App Notification Inbox             | M    | `web-access`, `web-ticket-wallet`, `web-workshop-publishing`, `web-staff-workshops` | `DRAFT` | `WAITING_BUNDLE` |
| 21    | `web-brochure-summary`          | AI Brochure Summary Review            | M    | `web-workshop-authoring`                                                            | `DRAFT` | `WAITING_BUNDLE` |
| 22    | `web-ingestion-reports`         | Student Ingestion Reject Reports      | M    | `web-access`                                                                        | `DRAFT` | `WAITING_BUNDLE` |

When implementation artifacts exist, add links to their compatible spec/plan/prototype/verification revisions and the explicit human acceptance; do not link to missing files. Add a separate integration record only when integration work is scoped.

## Capability Scope and Traceability

### Access and Role Navigation

**Capability:** `web-access`. **Source Owner:** `identity`.

Visitor entry, role-specific login, initial temporary-password change, session restore/expiry, logout and access/error navigation. No separate dashboard with invented analytics.

**Product References:** `authentication-and-session-management`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-access/SPEC.md) revision 1 on 2026-11-14, [Capability Prototype](../../../specs/client/web/web-access/prototype-review.md) revision 2 and [Task Plan](../../../specs/client/web/web-access/tasks.md) revision 1 as a coherent MOCK bundle on 2026-11-15, with experience/inventory 1 and UI baseline/foundation 6. The explicitly requested React presentation corrections through implementation `72d1160` are approved scoped exceptions recorded at [Web UI Design](ui-design.md#approved-scoped-exceptions-and-dependent-artifacts); historical HTML artifacts retain their original revisions.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-11-16 for implementation `72d116078aba07ce9ee4528eefa98f5d198d2823`. The user explicitly accepted the current capability and confirmed real browser 200% zoom, screen-reader and Edge password-reveal checks passed. [Verification and Acceptance](../../../specs/client/web/web-access/verification.md#human-mock-acceptance-2026-11-16) records 53 unit/component and 76 browser tests, inspected visuals, technical review, human-reported evidence and task closure WA-T01 through WA-T06. No required MOCK check or blocking finding remains. Readiness remains `READY_FOR_BUILD` because all dependency gates are satisfied; lifecycle records completed acceptance. No live API integration, platform all-mock acceptance or next capability is started.

**INTEGRATION Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-15 on branch `feat/web-student-onboarding-integration` (`b5a3328`), scoped to login and temporary-password behavior. The user completed the manual IAM checklist section 2 against the local target environment and confirmed every case passed, including role redirect, `next` return, generic invalid-credential feedback, disabled account, rate limiting, temporary-password redirect and replacement with automatic sign-in, password-policy and confirmation errors, backend unavailability, and a clean session after logout and re-login. [Verification](../../../specs/client/web/web-access/verification.md#human-integration-verification-and-acceptance-2026-12-15) records the scope and evidence. The section-4 session lifecycle checks (restore, refresh, expiry, expired-token logout, unavailable restore/logout, multiple tabs, deep links), integrated browser automation, 200% zoom, screen reader and deployment remain pending. This acceptance does not cover recovery, settings or the full IAM integration plan.

### Workshop Discovery and Details

**Capability:** `web-workshop-discovery`. **Source Owner:** `workshops`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-workshop-discovery/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-workshop-discovery/prototype-review.md) revision 3 and [Task Plan](../../../specs/client/web/web-workshop-discovery/tasks.md) revision 1 as a coherent MOCK bundle on 2026-11-25. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum. Capability lifecycle/readiness are `APPROVED / READY_FOR_BUILD`.

Public catalog, text/filter search, pagination, workshop schedule/speaker/location/brochure details and available-seat presentation; preserve intended destination when login is needed.

**Product References:** `workshop-catalog-browsing`, `workshop-full-text-search`.

### Student Registration and Verification

**Capability:** `web-student-onboarding`. **Source Owner:** `identity`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-student-onboarding/SPEC.md) revision 1 and [Capability Prototype](../../../specs/client/web/web-student-onboarding/prototype-review.md) revision 1 on 2026-11-30. Human approved [Task Plan](../../../specs/client/web/web-student-onboarding/tasks.md) revision 1 and the coherent MOCK bundle on 2026-12-01. Lifecycle/readiness are `ACCEPTED / READY_FOR_BUILD`. Human MOCK acceptance is recorded in the capability verification artifact; this does not authorize API integration.

Student registration, directory eligibility feedback, identity verification/OTP and activation/retry outcomes. Staff/organizer self-registration excluded.

**Product References:** `user-registration-and-identity-verification`.

**Scoped UI Correction:** On 2026-12-12, direct human review of the feature-1 web UI requested a bounded presentation correction. Implementation `5ab642b` aligned the header sign-in control with the appearance/locale controls at every width, centered and evenly spaced the verification secondary actions, increased the verify-button gap, centered the resume back link, simplified the activation success to a centered tick with an accessible hidden heading and description, and compacted the duplicate-registration recovery links. [Verification](../../../specs/client/web/web-student-onboarding/verification.md#integration--scoped-ui-correction-2026-12-12) records the checks. A follow-up on 2026-12-15 (`b5a3328`) placed "Change email" and "Back to sign in" in one centered row directly under "Send a new code", as recorded in the [spacing check](../../../specs/client/web/web-student-onboarding/verification.md#integration--secondary-link-spacing-2026-12-15). Behavior, contracts and MOCK acceptance are unchanged; `INTEGRATION` acceptance and human visual/zoom/screen-reader confirmation remain open.

**Feature-1 Hygiene Pass:** On 2026-12-15 a content-preserving cleanup removed dead web types and i18n keys, shared the `readString` and fault-normalization helpers, mapped registration/resend `422` to a dedicated `invalidDetails` message, added the rendered `409 active` activation test, and aligned backend password validation with the documented special-character set through a shared `PasswordPolicy`. Web form behavior, intentional OTP/password logging and feature-2 login behavior are unchanged. [Verification](../../../specs/client/web/web-student-onboarding/verification.md#integration--feature-1-hygiene-pass-2026-12-15) records the checks; target-environment and human confirmation remain pending.

### Account Recovery

**Capability:** `web-account-recovery`. **Source Owner:** `identity`.

Forgot-password request, verification, reset and return to login with anti-enumeration and expired/reused challenge states.

**Product References:** `password-reset`.

**INTEGRATION Status (2026-12-15):** the HTTP adapter for password-reset request/resend and reset is implemented on branch `feat/web-student-onboarding-integration` and its unit/component checks pass, as recorded in the [capability verification](../../../specs/client/web/web-account-recovery/verification.md). The human target-environment check of request, resend, expired/reused code, anti-enumeration and reset-then-sign-in is the next step. No `INTEGRATION` acceptance is recorded yet; the accepted MOCK baseline is unchanged.

### Profile and Account Security

**Capability:** `web-account-settings`. **Source Owner:** `identity`.

Own profile/avatar, authenticated password change, active sessions and session revocation for supported web roles. Temporary-password entry remains owned by access.

**Product References:** `user-profile-management`, `active-session-management`.

### Registrations and QR Tickets

**Capability:** `web-ticket-wallet`. **Source Owner:** `registrations`.

Own registration list/detail, pending/confirmed/cancelled outcomes, QR ticket visibility and workshop reference. Historical fixtures make this usable before booking UIs.

**Product References:** `free-workshop-registration`, `paid-workshop-registration`, `registration-reconciliation-and-cancellation`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-ticket-wallet/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-ticket-wallet/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-ticket-wallet/tasks.md) revision 1 as a coherent MOCK bundle on 2026-12-06, including the FR-001 registration-date line on each list card, and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-07 on branch `feat/web-ticket-wallet`. The user explicitly accepted the `web-ticket-wallet` MOCK implementation after reviewing the prototype-aligned UI, data fixtures, and automated verification (`npm run format:check`, `npm run verify`: 22 test files, 123 tests passed, production build succeeded). [Verification Record](../../../specs/client/web/web-ticket-wallet/verification.md) tracks the automated checks and remaining human-only checks. No live API integration is started.

### Free Workshop Registration

**Capability:** `web-free-registration`. **Source Owner:** `registrations`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-free-registration/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-free-registration/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-free-registration/tasks.md) revision 1 as a coherent MOCK bundle on 2026-12-07 and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-07 on branch `feat/web-free-registration` (`f0b9ce7`). Automated verification passed (`npm run format:check`, `npm run verify`: 24 test files, 129 tests passed, production build succeeded); [Verification Record](../../../specs/client/web/web-free-registration/verification.md) tracks the checks. No live API integration is started.

From workshop detail, confirm eligible free registration, prevent duplicate submissions, show capacity/conflict/rate-limit outcomes and reach the confirmed ticket.

**Product References:** `free-workshop-registration`.

### Paid Workshop Registration

**Capability:** `web-paid-registration`. **Source Owner:** `payments + registrations`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-paid-registration/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-paid-registration/prototype/index.html) + [prototype review](../../../specs/client/web/web-paid-registration/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-paid-registration/tasks.md) revision 1 as a coherent MOCK bundle on 2026-12-07 and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

Reservation/payment UI, user action/redirect recovery, pending/failure/timeout and canonical final status/ticket; retry safely without duplicate charges. No client-created payment confirmation.

**Product References:** `paid-workshop-registration`, `payment-history-and-status`.

### Registration Cancellation

**Capability:** `web-registration-cancellation`. **Source Owner:** `registrations`.

Inspect cancellation eligibility and consequences, confirm once and reconcile the resulting ticket/registration state; existing paid fixtures cover restrictions without requiring the payment UI.

**Product References:** `registration-reconciliation-and-cancellation`.

### Payment History and Status

**Capability:** `web-payment-history`. **Source Owner:** `payments`.

**MOCK Design Record:** Human approved [Capability Spec](../../../specs/client/web/web-payment-history/SPEC.md) revision 1, [Capability Prototype](../../../specs/client/web/web-payment-history/prototype-review.md) revision 1 and [Task Plan](../../../specs/client/web/web-payment-history/tasks.md) revision 1 as a coherent Web / `MOCK` bundle on 2026-12-08 and authorized `client-build`. Applicable platform dependencies are experience/inventory revision 1 and UI baseline/foundation revision 6 with the approved React access shell addendum.

**MOCK Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-08 on branch `feat/web-payment-history`. The user explicitly accepted the `web-payment-history` MOCK implementation after automated verification (`npm run format:check`, `npm run verify`: 32 test files, 181 tests passed, production build succeeded). [Verification Record](../../../specs/client/web/web-payment-history/verification.md) tracks the checks. No live API integration is started.

Own payment list/detail, related registration navigation, pending/failure/reconciled status and empty/error states; no finance administration or unsupported refund actions.

**Product References:** `payment-history-and-status`.

### Organization Member Administration

**Capability:** `web-member-administration`. **Source Owner:** `identity`.

Organization-scoped member list/detail, staff/organizer provisioning and active-status management with confirmation and self/role restrictions. No cross-tenant powers.

**Product References:** `organization-member-management`.

### Workshop Draft Authoring

**Capability:** `web-workshop-authoring`. **Source Owner:** `workshops`.

Organizer workshop list, create/save/edit draft, validation, speakers/schedule/location/capacity/pricing and supported media/brochure attachment. Split tasks by vertical slice, not separate unrelated screen features.

**Product References:** `workshop-creation-and-draft-management`.

### Workshop Publishing and Updates

**Capability:** `web-workshop-publishing`. **Source Owner:** `workshops`.

Review publish readiness, publish and inspect/manage the allowed post-publish fields/transitions. Reuse authoring UI with lifecycle constraints.

**Product References:** `workshop-publishing-and-update`.

### Workshop Rescheduling

**Capability:** `web-workshop-rescheduling`. **Source Owner:** `workshops`.

Review schedule change, affected participants and allowed lifecycle constraints, confirm and display resulting schedule/notification outcome without implementing notification delivery.

**Product References:** `workshop-rescheduling`.

### Workshop Cancellation

**Capability:** `web-workshop-cancellation`. **Source Owner:** `workshops`.

Review event cancellation impact, confirm destructive action and present final lifecycle plus applicable registration/payment consequences; no invented automatic refunds.

**Product References:** `workshop-cancellation`.

### Workshop Staff Assignment

**Capability:** `web-staff-assignment`. **Source Owner:** `workshops`.

List eligible organization staff, assign/unassign to an owned workshop and display eligibility/conflict results. User provisioning and workshop context are prerequisite outputs.

**Product References:** `workshop-staff-assignment`.

### Organizer Registration Roster

**Capability:** `web-registration-roster`. **Source Owner:** `registrations`.

Organization/workshop-scoped roster, registration states, supported filters and totals; respect participant privacy. Use fixtures rather than waiting for student booking UI.

**Product References:** `workshop-registration-monitoring-and-roster`.

### Organizer Attendance Monitoring

**Capability:** `web-attendance-monitoring`. **Source Owner:** `attendance`.

Workshop attendance summary/detail alongside participant context, loading/stale/reconnect outcomes and reconciled counts. No organizer scan controls or device queue editor.

**Product References:** `live-attendance-monitoring`, `attendance-sync-reconciliation`.

### Staff Assigned Workshop Portal

**Capability:** `web-staff-workshops`. **Source Owner:** `workshops`.

STAFF list/detail of assigned workshops, schedule/location and preparation guidance; hand off scanning to mobile. No web camera, offline capture or sync queue.

**Product References:** `mobile-offline-checkin`.

### In-App Notification Inbox

**Capability:** `web-notifications`. **Source Owner:** `notifications`.

Role-scoped inbox, unread/read/read-all behavior and safe navigation to accessible tickets/workshops. Typed notification links may add targets as their capabilities are available.

**Product References:** `in-app-notification-management`.

### AI Brochure Summary Review

**Capability:** `web-brochure-summary`. **Source Owner:** `workshops`.

Request summary for attached brochure, inspect processing/success/failure, review suggested text and apply through allowed draft editing. No automatic overwrite or requirement that all events use AI.

**Product References:** `ai-brochure-summarization`.

### Student Ingestion Reject Reports

**Capability:** `web-ingestion-reports`. **Source Owner:** `operations`.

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

The web application presentation is implemented with Tailwind CSS v4 utilities across the access shell, discovery, onboarding/auth, account settings, wallet/ticket, registration dialogs, payment history/detail and MOCK review surfaces, including capabilities whose lifecycle is still `DRAFT`. `src/app/styles/global.css` is limited to `@theme` token mappings, base resets and the session-progress keyframes; recurring compositions live in `src/shared/ui/styles.ts`. Semantic marker classes (for example `btn`, `field`, `wallet-page`, `sidebar`, `status-panel`) remain for automated checks and accessibility hooks, while their appearance comes from utility classes.

Verification evidence (2026-12-13): `npm run format` and `npm run verify` pass — lint, typecheck, 42 files / 289 unit/component tests and the production build. Browser checks with the MOCK dev server at 1440x900 and 390x844 covered public entry, login, registration, recovery, discovery/detail, wallet, ticket detail/QR, payment history/detail, settings (all sections), organizer workspace and the free, paid and cancellation dialogs in light and dark themes. Local Playwright journeys pass at both viewports for access, wallet, payments, dialogs, free and paid registration. One pre-existing defect remains outside this presentation change: the locale trigger computes `font-weight: 650` while `feedback.spec.ts` expects `600`; the same mismatch reproduces on the previous revision, so it is recorded rather than silently restyled. Passwords, OTP and temporary-password logging, contracts and MOCK acceptance are unchanged; no acceptance claim is implied by this presentation record.

Presentation audit follow-up (2026-12-14): every original CSS rule was compared against its utility replacement and the confirmed gaps were corrected — `form-links` bottom spacing (24px), `home`/`status-panel` mobile spacing, `text-action` vertical alignment, dialog notice bottom margin, white avatar text in dark mode, and the missing status copy margins/colour in discovery. The unused `fieldHint` composition was removed, invalid `break-anywhere` classes became `wrap-anywhere`, and the wallet page/state/card/QR compositions were centralized so screens no longer repeat long utility strings. Re-verified with `npm run format`, lint, typecheck, 42 files / 289 tests and the production build; the local MOCK Playwright run passes 118 checks and the same two locale-weight assertions fail exactly as recorded above.

## Mode and Revision Records

Use separate rows for each `(Capability ID, Mode)` pair. The plan column links `tasks.md` for `MOCK` and `integration-plan.md` for `INTEGRATION`. Link mode/revision-labelled verification and acceptance entries; preserve accepted mock evidence when integration begins. Required pending checks use `VERIFICATION_PENDING`, not `VERIFIED` or `ACCEPTED`. An accepted historical revision does not approve changed dependencies.

## Platform Mock Acceptance

When `client-accept all-mock` is requested, record the explicit capability inventory/revisions, cross-capability journey checks, pending evidence and human decision here. Link each capability verification record. Keep this section without an acceptance claim until the human confirms the declared scope.
