# Task Plan: Account Recovery

> **Capability:** `web-account-recovery` · **Platform / Mode:** Web / `MOCK`<br>
> **Status:** `APPROVED` · **Revision:** 1<br>
> **Dependencies:** Experience/inventory 1, UI baseline/foundation 6 with Access React addendum, [spec 1](SPEC.md), HTML prototype (retired after React acceptance)<br>
> **Approval:** Pending human approval of the Web / `MOCK` bundle (`SPEC.md`, `prototype/`, `tasks.md`). Build readiness is `WAITING_BUNDLE`; implementation requires explicit invocation.

## Dependency Order

The hard prerequisite is `web-access`. Consume its accepted login/session, role guard, safe destination (`next`) and auth handoff output from spec 1, prototype 2, tasks 1 and accepted implementation `72d1160`. [Access verification](../web-access/verification.md#human-mock-acceptance-2026-11-16) records MOCK acceptance revision 1. The task implementing `web-account-recovery` must re-run relevant Access regressions against the current candidate.

The [web source structure](../../../../docs/client/web/source-structure.md) assigns enduring identity behavior to `features/identity`, route and adapter selection to `app/`, and generic primitives to `shared/`. Existing configured tooling and installed versions are documented in [web tooling](../../../../docs/client/web/tooling.md).

**UI Consistency Constraint:** Implementation must reuse the existing `AuthLayout`, shared form primitives, component structure, and form formatting established in `web-access` and `web-student-onboarding` (the prototype is a functional sketch only).

Order is `AR-T01 → AR-T02 → AR-T03 → AR-T04`. Each task is unchecked until its stated checks pass. Record task evidence in `specs/client/web/web-account-recovery/verification.md` with mode, revision, commands and results.

## Vertical Slices

- [x] **AR-T01 — Request Password Reset Code**
  - **Depends on:** Approved bundle, Access output and app tooling.
  - **File scope:** `features/identity/{model,services,data/mock,ui}`, `app/services/AccessServices.tsx`, `app/routes/AppRoutes.tsx`, locale strings. Existing related tests remain in scope.
  - **Acceptance:** Replace the `/forgot-password` boundary in `AppRoutes.tsx` with the EN/VI recovery request form matching `web-access` / `web-student-onboarding` layout and form primitives. Validate email format/length, prevent overlapping requests, and advance to the code/reset step with anti-enumeration guidance regardless of whether the email is registered or active. Preserve existing Access fixture identities, sessions and routes.
  - **Test-first:** Email validation boundaries, anti-enumeration outcome for unknown/inactive vs active emails, in-flight guard, and storage-failure fallback.
  - **Verification:** Targeted Vitest model/service/component tests and `npm run verify` from `apps/web`. Trace AC-002/003, WAR-01/02.

- [x] **AR-T02 — Verify Code, Reset Password and Sign In**
  - **Depends on:** AR-T01.
  - **File scope:** Identity models, service/fake, recovery UI, app composition and related tests.
  - **Acceptance:** Accept a 6-digit numeric reset code (including leading zeros) and a new password (8–255 chars, uppercase, lowercase, digit, special char, with visibility toggle). Validate inputs, update the synthetic account's password hash/verifier, clear `is_temporary_password` if set, revoke active sessions for that account, clear sensitive drafts, and show success with an explicit link to `/login` (never auto-issuing a session).
  - **Test-first:** Single-use OTP consumption, 15-minute fake-clock expiry boundaries, uniform error for wrong/expired/used/replaced codes, password policy validation, and explicit login succeeding with the new password while failing with the old password. Keep codes and passwords out of URLs, logs and browser persistence.
  - **Verification:** Targeted service/component tests and browser request → reset → sign-in journey. Run `npm run verify`. Trace AC-001/003/004, WAR-03/05.

- [x] **AR-T03 — Resend, Change Email, Failure Recovery and Navigation**
  - **Depends on:** AR-T02.
  - **File scope:** Identity service/fake and recovery views, app development review controls, routing/handoff tests.
  - **Acceptance:** Resend invalidates prior reset codes and clears the entered code on success. Changing email starts a new attempt and clears code, password and feedback. Reload starts at the email request step without auto-sending. Support rate-limit, offline/unavailable, and uncertain/lost-response recovery without automatic replay. Discard stale async responses after attempt change. Carry validated `next` through `/forgot-password` → `/login` and redirect signed-in visitors safely.
  - **Test-first:** Code replacement, shared in-flight guard, lost-response recovery, stale response cancellation, `next` intent preservation/fallback, and draft survival across locale/theme changes.
  - **Verification:** Targeted fake/controller/component tests and Chromium failure/recovery + `next` handoff journeys, including Access regression. Run `npm run verify:all`. Trace AC-004/005/006/007, WAR-04/06/07.

- [x] **AR-T04 — Review and Verify the MOCK Candidate**
  - **Depends on:** AR-T03.
  - **File scope:** In-scope tests/fixes, `specs/client/web/web-account-recovery/verification.md`, and technical review findings.
  - **Acceptance:** All required code/browser checks pass, critical and should-fix findings are resolved in scope, and outstanding human checks are recorded. Validate the production build contains no development review controls and no live provider requests.
  - **Test-first:** Add only behavior regressions needed for findings.
  - **Verification:** `npm run verify:all`, `npm run format:check`, production-preview smoke check, mobile-first responsive review (320/390/768/1440 px and 650/651 px header breakpoint), EN/VI, light/dark, keyboard/focus, overflow and axe. Trace AC-008, WAR-07.

## Verification Matrix

| Scope                       | Unit / Component                                                                                | Browser                                                                 | Human                                                        | Pending Prerequisite             |
| --------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------- |
| AC-001/002/003, WAR-01–03/05 | Email/OTP/password validation, anti-enumeration, OTP expiry/reuse, password update & login check | Request → reset → explicit login with new password                      | Copy and form review                                         | Approved bundle                  |
| AC-004/005/007, WAR-04/06/07 | Resend invalidation, in-flight guard, lost response, stale attempt cancellation, secret lifetime | Resend, offline/rate/uncertain recovery, reload, change email           | Review failure copy and focus                                | Approved bundle                  |
| AC-006, WAR-05              | Safe `next` destination, role fallback and signed-in guard                                      | `/login` → `/forgot-password` → `/login` with `next`; Access regression | Review handoff                                               | Current compatible Access output |
| AC-008, WAR-07              | Labels, associated errors, focus and live announcements                                         | EN/VI, themes, responsive matrix, keyboard and axe                      | Visual/copy, real browser 200% zoom and actual screen reader | Browser runtime; human reviewer  |

## Risks, Exclusions and Approval-Sensitive Changes

- The server `password-reset` spec currently returns `404 Not Found` for unknown emails, whereas `web-account-recovery` requires anti-enumeration guidance (`BR-002`). Reconcile at the contract/adapter boundary before API integration.
- First-login temporary-password exchange (`web-access`), authenticated password change (`web-account-settings`), production email delivery, backend, workers, mobile and real API integration are excluded.
