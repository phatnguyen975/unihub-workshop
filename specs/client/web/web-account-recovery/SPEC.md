# Capability: Account Recovery

> **Capability:** `web-account-recovery` · **Platform / Mode:** Web / `MOCK`  
> **Status:** `DRAFT` · **Revision:** 1 · **Readiness:** `WAITING_BUNDLE`  
> **Experience / UI Baseline:** Experience map and delivery inventory revision 1, UI baseline and foundation prototype revision 6, with the approved React Access addendum dated 2026-11-16  
> **Approval:** Pending human review and approval of the capability bundle (`SPEC.md`, `prototype/`, `tasks.md`) for Web / `MOCK`.

## Actors and Preconditions

An unauthenticated user (`STUDENT`, `ORGANIZER`, or `STAFF`) who has forgotten their password recovers access to their account. The entry is Forgot Password from `/login` or direct entry to `/forgot-password`. The exit is explicit sign-in at `/login`, with any validated `next` return intent carried forward. This covers WS-04.

[Product Features](../../../../docs/product-features.md) identifies `password-reset`. The [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md) define the web boundary. The hard prerequisite is [Web Access](../web-access/SPEC.md) spec 1, prototype 2 and tasks 1. Reuse its sign-in and session behavior, role checks and safe return intent. [Access MOCK acceptance revision 1](../web-access/verification.md#human-mock-acceptance-2026-11-16) records the accepted implementation at `72d1160`. First-login temporary-password exchange remains owned by `web-access`.

## Functional Requirements

- **FR-001 — Request Reset Code.** Provide an email field with accessible validation. Submit once per explicit action. On confirmed request (or anti-enumeration acceptance), advance to the verification/reset step for the submitted email and announce that if an eligible account exists, a verification code has been sent.
- **FR-002 — Verify Code and Reset Password.** In the reset step for the attempt email, accept a 6-digit verification code and a new password (with visibility toggle and confirmation or clear policy guidance per UI baseline). Submit once per explicit action. On confirmed reset, clear sensitive drafts, show success, and offer explicit sign-in at `/login`. Never issue an authenticated session automatically on reset.
- **FR-003 — Resend Reset Code.** Offer an explicit resend action from the reset step for the attempt email. On confirmed resend, clear the code field, announce that a new verification code was requested (invalidating any prior code), and advise using the latest code.
- **FR-004 — Change Email or Resume.** Allow returning from the reset step to the email request step to change the email; changing the email starts a new attempt and clears the prior code, password and feedback. Entering `/forgot-password` or reloading without an active attempt starts at the email request step and never sends a code automatically.
- **FR-005 — Recover From Failure.** Keep relevant feedback and an actionable next step visible for validation errors, invalid/expired/reused code, rate limiting, offline/unavailable service and uncertain results. For an uncertain request result, allow advancing to code entry with the submitted email or an explicit retry. For an uncertain reset result, advise trying sign-in with the new password or retrying deliberately once any restriction clears. Never automatically replay a mutation.
- **FR-006 — Preserve Navigation.** Carry validated `next` through `/forgot-password` and back to `/login`. Successful login uses Access role checks to resolve it, otherwise falling back to the normal role landing. A signed-in visitor entering `/forgot-password` returns to an allowed intent or role landing.

## Business Rules

| ID     | Rule                                                                                                                                                                                                                                                                                                        | Source                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| BR-001 | Account recovery is available to active accounts across `STUDENT`, `ORGANIZER` and `STAFF` roles. Resetting a password does not issue an authenticated session; the user must sign in explicitly afterward.                                                                                                 | Product scope and `password-reset` provider spec FR-14             |
| BR-002 | Anti-enumeration on request: requesting a reset code never reveals whether an email is registered or active. Unknown, inactive, or active accounts produce the same non-enumerating confirmation guidance in the UI.                                                                                           | `docs/client/web/feature-delivery.md` (`web-account-recovery`)     |
| BR-003 | Trim email. Email must be valid, maximum 254 characters. New password is required, 8–255 characters, containing at least one uppercase letter, one lowercase letter, one digit, and one special character (`[!@#$%^&*(),.?":{}|<>]`). Keep the entered password intact.                                         | `password-reset` provider spec BR-02                               |
| BR-004 | A reset OTP is a 6-digit numeric string (`^[0-9]{6}$`), including possible leading zeros. Trim surrounding whitespace. Accept only a current, unused, unexpired reset code for that email. A successful resend invalidates prior reset codes. Wrong, expired, replaced or reused codes share uniform error guidance. The fake uses a controllable clock and the provider default of 15 minutes. | `password-reset` provider spec BR-01, BR-03, BR-10                 |
| BR-005 | Completing a password reset revokes all active sessions for that account in the synthetic store (and clears `is_temporary_password` if set).                                                                                                                                                                  | `password-reset` provider spec BR-04, Section 5.2                  |
| BR-006 | Keep at most one request, resend or reset mutation in flight per attempt. Respect any explicit retry restriction returned by the service.                                                                                                                                                                    | Capability-local retry behavior and provider rate-limit rules      |

## User Flow and UI State Matrix

| Screen / Action       | Scenario                                            | Expected Behavior                                                                                                                                                                                                       | UI Rules                               |
| --------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Request Reset         | WAR-01 Initial or invalid email                     | Labeled email form with back-to-login link. Show associated field error and preserve editable email for correction.                                                                                                     | 005, 006, 007                          |
| Request Reset         | WAR-02 Pending or confirmed request                 | Pending state prevents repeat submit. Confirmed request advances to reset step for the submitted email with non-enumerating guidance on checking email.                                                                 | 005, 006, 007                          |
| Reset Password        | WAR-03 Initial, invalid, expired or reused code     | Identify the attempt email. Provide labeled 6-digit numeric code input (supports paste), new password input with visibility toggle, keyboard submit, resend, and change-email/back-to-login actions. Keep errors associated. | 005, 006, 007                          |
| Resend Code           | WAR-04 Pending, sent or retry restricted            | Prevent overlapping reset/resend, announce outcome, clear code field, and guide user to the latest code. Retain recovery controls on failure and show any returned retry restriction.                                   | 005, 006, 007                          |
| Reset Password        | WAR-05 Success and return to login                  | Announce password reset success, clear sensitive drafts, and offer explicit sign-in link to `/login` preserving sanitized `next`. Session remains anonymous until login.                                                 | 002, 005, 006, 007                     |
| Any mutation          | WAR-06 Offline, unavailable or uncertain            | Keep the flow recoverable using FR-005. Pending or uncertain outcomes never display confirmed success.                                                                                                                  | 005, 006, 007                          |
| Navigation and layout | WAR-07 Reload, stale response and responsive review | Reload starts at email request without auto-sending. Discard obsolete responses after changing email/attempt. Verify EN/VI and both themes, focus management, announcements and reflow.                                 | 001, 003, 005, 006, 007, 011, 012, 013 |

## Data, Action and Error Requirements

The `identity` module owns draft inputs and the injected recovery service. The recovery attempt carries the email and optional validated return intent. The form owns code and new-password drafts in memory. The service fake owns synthetic account credentials, reset OTP state and a deterministic clock. Login uses the same synthetic account state so tests can verify that the old password fails and the new password succeeds after reset.

| Client Action                                  | Expected Outcomes                                                                                  |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Request reset for email                        | Request accepted (anti-enumeration), field validation, rate limited, unavailable or uncertain      |
| Resend reset code for email                    | Code reissued (anti-enumeration), field validation, rate limited, unavailable or uncertain         |
| Reset password with email, code & new password | Password updated, field validation, invalid/expired/reused code, rate limited, unavailable/uncertain |

Failures have typed causes and localized recovery messages. Retry timing is optional and comes from the service when available. Use deterministic synthetic cases for valid reset, expired code, replaced code, reused code, wrong code, rate limit, unavailable and response-lost outcomes. Product UI does not expose the fake clock or verification code.

### Integration Compatibility

The [provider spec](../../../server/password-reset/SPEC.md) is the behavioral reference (`POST /api/v1/auth/otp/resend` and `POST /api/v1/auth/password/reset`). The shared resend endpoint returns `404 Not Found` for unknown emails, whereas `web-account-recovery` requires anti-enumeration guidance in the UI (`BR-002`). The HTTP adapter resolves this at the boundary: a `404` during request or resend maps to the same generic acceptance outcome and never surfaces a missing account, while a `404` during reset still maps to `missingAccount` because a code must already be held. The scoped [integration plan](integration-plan.md) records the mapping and verification scope, and the [integration verification](verification.md#anti-enumeration-decision) records the decision.

## Platform, Security and Offline Concerns

- Keep the reset code and new password out of URLs, analytics, logs and browser persistence. Clear sensitive drafts on reset success, email change, or exit.
- Bind asynchronous results to the initiating attempt. A stale result cannot modify the currently visible attempt or navigate the user.
- Validate `next` through the existing Access helper and apply role checks on login. Never trigger a recovery, resend or session action through a URL or render.
- Offline attempts display recoverable service feedback. Offline queueing, device permissions and native evidence are not applicable to this web journey.
- Use accessible names, associated errors, visible focus and explicit announcements. Move focus to the step heading on navigation. Preserve current form input during locale/theme changes.

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                                                                          | Trace                             | Evidence                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- | ----------------------------------------------------- |
| AC-001 | Given an active synthetic account, when the user requests a reset code and submits a valid 6-digit code and valid new password, then the password updates, no session is auto-issued, and explicit login with the new password succeeds while the old password fails. | FR-001/002, BR-001/003/005, WAR-02/05 | Mock journey                                          |
| AC-002 | Given an unknown or inactive email on reset request, when submitted, then the UI shows the same non-enumerating guidance as an active email without revealing account existence.                             | FR-001, BR-002, WAR-02            | Service and component                                 |
| AC-003 | Given invalid email, code format, or password policy inputs, when submitted, then errors are associated with the relevant fields and no mutation runs.                                                         | FR-001/002, BR-003/004, WAR-01/03 | Model/service and component                           |
| AC-004 | Given an active reset attempt, when the user resends, then prior codes are rejected and the new code works once within its 15-minute window. Wrong, expired, replaced and reused codes show uniform error guidance. | FR-002/003, BR-004, WAR-03/04     | Deterministic service and browser                     |
| AC-005 | Given a pending mutation or rate limit, when the user repeats the action, then no duplicate mutation starts while blocked. Given a failed or uncertain result, then guidance remains actionable and the app never auto-retries or reports success. | FR-005, BR-006, WAR-04/06         | Service and component/browser                         |
| AC-006 | Given a safe `next` intent or an invalid intent, when recovery completes and the user returns to `/login`, then Access preserves the allowed intent or falls back safely.                                    | FR-006, WAR-05                    | Composed browser journey                              |
| AC-007 | Given a reload or email change, when an obsolete response arrives or the user resumes, then codes/passwords are absent from retained state and only the current attempt drives feedback and navigation.      | FR-004/005, WAR-07                | State and browser                                     |
| AC-008 | Given narrow and wide layouts in EN/VI and light/dark, when using keyboard, zoom or a screen reader, then the current step, fields, feedback and next actions are perceivable and operable without horizontal page overflow. | WAR-07, WEB-UI-001/003/006/007/012 | Visual/axe, human copy, zoom and screen-reader review |

## Baseline References and Scoped Design Additions

Follow [Web UI Design revision 6 and its approved Access addendum](../../../../docs/client/web/ui-design.md#approved-scoped-exceptions-and-dependent-artifacts), including the shared auth shell, semantic tokens, persistent recovery feedback and mobile-first sizing. The prototype will specify the reset request and OTP + new password presentation within that baseline. Review long bilingual copy and light/dark at 320, 390, 768 and 1440 px and around any affected breakpoint, including 650/651 px for shared header behavior.

## Out of Scope and Dependencies

App composition owns routes and adapter selection. `identity` owns account recovery, and `shared` provides reusable presentation. Replace the Access `/forgot-password` placeholder. First-login temporary-password exchange (`web-access`), authenticated password change (`web-account-settings`), student onboarding (`web-student-onboarding`), production email delivery, backend, workers, mobile and real API integration belong to other scopes.
