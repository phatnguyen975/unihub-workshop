# Capability: Profile and Account Security

> **Capability:** `web-account-settings` · **Platform / Mode:** Web / `MOCK`  
> **Status:** `ACCEPTED` · **Revision:** 1 · **Readiness:** `VERIFIED`  
> **Experience / UI Baseline:** Experience map and delivery inventory revision 1, UI baseline and foundation prototype revision 6, with the approved React Access addendum dated 2026-11-16  
> **Approval:** Accepted for Web / `MOCK` (2026-12-06).

## Actors and Preconditions

An authenticated user (`STUDENT`, `ORGANIZER`, or `STAFF`) manages their own profile, avatar, password, and active sessions. Entry is from the authenticated role shell navigation (account/settings entrypoint) or direct navigation when signed in. Unauthenticated or expired-session visitors are redirected to `/login` with a validated `next` return intent. This covers WS-05 and WJ-09.

[Product Features](../../../../docs/product-features.md) identifies `user-profile-management` and `active-session-management`. The [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md) define the web boundary. The hard prerequisite is [Web Access](../web-access/SPEC.md) spec 1, prototype 2 and tasks 1. Reuse its session state, role checks, and safe return intent. [Access MOCK acceptance revision 1](../web-access/verification.md#human-mock-acceptance-2026-11-16) records the accepted implementation at `72d1160`. First-login temporary-password exchange remains owned by `web-access`.

## Functional Requirements

- **FR-001 — View and Update Profile.** Display the authenticated user's read-only identity fields (`email`, `role`) alongside editable profile fields (`fullName`, `phoneNumber`); read-only fields show a not-allowed cursor. Support partial updates and clearing optional `phoneNumber`. Submit once per explicit save action, show field-level validation errors, and announce save success without losing unsaved edits on recoverable failure.
- **FR-002 — Upload and Replace Avatar.** Display the current avatar (or accessible initials/fallback when absent) and allow selecting a supported image file for preview and upload. Validate file format and size before submitting. On confirmed upload, update the displayed avatar in the settings panel and in the header account control; on failure, preserve the previous avatar and show actionable feedback.
- **FR-003 — Change Password (Authenticated).** Provide current password, new password, and confirmation fields (or clear policy guidance per UI baseline) with visibility toggles. Submit once per explicit action. On confirmed change, clear sensitive password drafts, announce success (noting that other active sessions were signed out), and keep the current session authenticated.
- **FR-004 — Inspect Active Sessions.** Display a paginated list of the user's active sessions showing non-sensitive device metadata (`deviceInfo`, `ipAddress`, `createdAt`, and an explicit indicator for the current session). Support loading more sessions when additional pages exist and an empty/single-session state when no other sessions are active.
- **FR-005 — Revoke Single Session.** Allow revoking any listed session with an explicit confirmation step. Revoking a remote session removes it from the active list and announces success. Revoking the current session signs the user out immediately and returns to `/login`.
- **FR-006 — Revoke All Other Sessions.** Provide an explicit action to revoke all active sessions except the current session, guarded by confirmation. When only the current session exists, the action is disabled, dimmed and shows a not-allowed cursor. On success, remove all remote sessions from the list, keep the current session active and signed in, and announce the outcome.
- **FR-007 — Recover From Failure and Session Expiry.** Keep relevant feedback and an actionable next step visible for validation errors, wrong current password, unsupported avatar file, rate limiting, offline/unavailable service, and uncertain results. Never automatically replay a mutation. If any request returns an unauthenticated/expired-session outcome, clear the local session and redirect to `/login` with a validated `next` intent.

## Business Rules

| ID     | Rule                                                                                                                                                                                                                                                           | Source                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| BR-001 | `fullName` is required and non-blank after trimming. `phoneNumber` is optional (may be cleared to empty/null) and must match a valid phone format when provided. `email` and `role` are immutable in self-service profile settings.                           | `user-profile-management` provider spec                             |
| BR-002 | Avatar upload accepts only supported image formats (e.g., JPEG, PNG, WebP) within the allowed size limit (e.g., max 5 MB). Invalid file type or oversized file is rejected before mutation with field-level guidance.                                           | `user-profile-management` provider spec                             |
| BR-003 | Authenticated password change requires `currentPassword`, and `newPassword` must be 8–255 characters containing at least one uppercase letter, one lowercase letter, one digit, and one special character (`[!@#$%^&*(),.?":{}|<>]`), and differ from current. | `user-profile-management` provider spec FR-26/27                    |
| BR-004 | A successful authenticated password change revokes all other active sessions for that account in the synthetic store while preserving the caller's current session.                                                                                            | `user-profile-management` provider spec FR-28/30                    |
| BR-005 | Active session listing shows only non-revoked, unexpired sessions ordered newest-first, with `isCurrentSession` identifying the caller's current session.                                                                                                       | `active-session-management` provider spec FR-02/03/05/06            |
| BR-006 | Revoking a remote session leaves the current session intact. Revoking the current session invalidates the current session and transitions the user to `/login`. Bulk revocation (`revokeAllOther`) revokes all sessions where `id != currentSessionId`.        | `active-session-management` provider spec FR-11/12/13/17            |
| BR-007 | Keep at most one mutation in flight per section (profile, avatar, password, session revocation) to prevent duplicate submissions. Respect any explicit retry restriction returned by the service.                                                                | Capability-local retry behavior and provider `503`/`Retry-After`    |

## User Flow and UI State Matrix

| Screen / Action        | Scenario                                      | Expected Behavior                                                                                                                                                      | UI Rules                               |
| ---------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Account Settings Shell | WAS-01 Initial load, loading, or expired      | Show loading state while fetching profile/sessions. Redirect unauthenticated or expired-session visitors to `/login` with `next`.                                        | 001, 005, 006, 007                     |
| Profile & Avatar       | WAS-02 Valid/invalid profile & avatar update  | Display immutable email/role and editable `fullName`/`phoneNumber` + avatar. Show field/file errors inline; announce save/upload success.                               | 005, 006, 007                          |
| Password Change        | WAS-03 Valid/invalid/wrong current password   | Labeled current/new/confirm password fields with visibility toggles. On success, clear password drafts and keep current session active.                                | 005, 006, 007                          |
| Active Sessions        | WAS-04 Session list, pagination & empty state | List active sessions with device, IP, timestamp, and current-session badge. Support "Load more" when paginated and clear state when only current session remains.      | 005, 006, 007                          |
| Session Revocation     | WAS-05 Single remote, current, or bulk revoke | Confirm before revoking. Remote/bulk revoke updates list and keeps current session; revoking current session signs out to `/login`.                                    | 005, 006, 007                          |
| Any Mutation           | WAS-06 Offline, unavailable, or uncertain     | Keep drafts/list recoverable using FR-007. Pending or uncertain outcomes never display confirmed success and never auto-retry.                                          | 005, 006, 007                          |
| Navigation and Layout  | WAS-07 Locale, theme, and responsive review   | Verify EN/VI and light/dark themes, keyboard navigation, focus management on dialogs/headings, and reflow at 320, 390, 768, and 1440 px without horizontal overflow.     | 001, 003, 005, 006, 007, 011, 012, 013 |

## Data, Action and Error Requirements

The `identity` module owns profile, password-change, and active-session state and the injected account-settings service. The service fake shares synthetic account and session state with `web-access` so password changes and session revocations take effect across login and session checks.

| Client Action                    | Expected Outcomes                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Load profile and active sessions | Profile & session page loaded, loading, session expired (redirect to `/login`), unavailable/uncertain   |
| Update profile                   | Profile updated, field validation error, session expired, rate limited, unavailable/uncertain           |
| Upload avatar                    | Avatar updated, invalid file format/size, session expired, unavailable/uncertain                        |
| Change password                  | Password updated & other sessions revoked, wrong current password, validation error, unavailable/503    |
| Revoke single session            | Session revoked (or signed out if current), not found/already revoked, session expired, unavailable     |
| Revoke all other sessions        | Other sessions revoked & current preserved, session expired, unavailable/uncertain                      |

Failures have typed causes and localized recovery messages. Use deterministic synthetic cases for valid updates, wrong current password, invalid avatar, paginated sessions, remote vs. current session revocation, bulk revocation, session expiry, `503` unavailable, and response-lost outcomes.

### Integration Compatibility

The [user-profile-management spec](../../../server/user-profile-management/SPEC.md) and [active-session-management spec](../../../server/active-session-management/SPEC.md) are the behavioral references (`GET/PATCH /api/v1/users/me`, `POST /api/v1/users/me/avatar`, `POST /api/v1/users/me/password`, `GET /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/{id}`, `DELETE /api/v1/auth/sessions`). Client models remain decoupled from backend database schemas and map to the public contracts through the scoped [integration plan](integration-plan.md) and the adapter recorded in [verification](verification.md).

## Platform, Security and Offline Concerns

- Keep current/new passwords out of URLs, analytics, logs, and browser persistence. Clear password drafts immediately on change success or navigation away.
- Guard destructive session revocations (single and bulk) with explicit confirmation dialogs and accessible focus management.
- Bind asynchronous results to the active authenticated session; discard stale responses if the user signs out or the session expires mid-flight.
- Offline attempts display recoverable service feedback. Offline queueing and native device permissions are not applicable to this web journey.
- Use accessible names, associated errors, visible focus, and explicit status announcements (`aria-live`). Preserve unsaved profile drafts during locale/theme changes.

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                                                                          | Trace                                | Evidence                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ | ----------------------------------------------------- |
| AC-001 | Given an authenticated user, when they update `fullName` or `phoneNumber` (or clear `phoneNumber`) and save, then the profile updates, immutable fields remain unchanged, and success is announced.            | FR-001, BR-001, WAS-02               | Mock journey                                          |
| AC-002 | Given an authenticated user, when they select an invalid/oversized avatar file, then it is rejected inline; when they upload a valid image, then the avatar updates and persists in synthetic state.          | FR-002, BR-002, WAS-02               | Service and component                                 |
| AC-003 | Given an authenticated user, when they submit a valid current and new password, then the password updates, password drafts clear, other sessions are revoked, and the current session remains signed in.     | FR-003, BR-003/004, WAS-03           | Service and browser                                   |
| AC-004 | Given an authenticated user with multiple sessions, when they view active sessions, then device metadata and the current-session indicator are shown and pagination loads additional sessions.               | FR-004, BR-005, WAS-04               | Service and component                                 |
| AC-005 | Given an authenticated user, when they confirm revoking a remote session or revoking all other sessions, then those sessions are removed while the current session stays active; revoking current signs out.  | FR-005/006, BR-006, WAS-05           | Composed browser journey                              |
| AC-006 | Given a pending mutation, `503`/unavailable service, or expired session, when an action runs, then duplicate submits are blocked, failures stay recoverable without auto-retry, and expiry redirects to `/login`. | FR-007, BR-007, WAS-01/06            | Service and component/browser                         |
| AC-007 | Given narrow and wide layouts in EN/VI and light/dark, when using keyboard, zoom, or a screen reader, then all sections, dialogs, feedback, and actions are perceivable and operable without overflow.       | WAS-07, WEB-UI-001/003/006/007/012   | Visual/axe, human copy, zoom and screen-reader review |

## Baseline References and Scoped Design Additions

Follow [Web UI Design revision 6 and its approved Access addendum](../../../../docs/client/web/ui-design.md#approved-scoped-exceptions-and-dependent-artifacts), including the authenticated shell, semantic tokens, persistent feedback, and mobile-first sizing. The prototype will specify the profile, password change, and active sessions layout within that baseline. Review long bilingual copy and light/dark at 320, 390, 768, and 1440 px and around any affected breakpoint, including 650/651 px for shared header behavior.

## Out of Scope and Dependencies

App composition owns routes and adapter selection. `identity` owns account settings, and `shared` provides reusable presentation. First-login temporary-password exchange (`web-access`), unauthenticated password reset (`web-account-recovery`), student onboarding (`web-student-onboarding`), backend, workers, mobile, and real API integration belong to other scopes.
