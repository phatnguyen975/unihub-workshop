# Verification: Web Profile and Account Security

> **Platform / mode / scope:** Web / `INTEGRATION` / `WAS-01` through `WAS-07`<br>
> **Contracts:** [`user-profile-management`](../../../../contracts/http/features/user-profile-management.md) and [`active-session-management`](../../../../contracts/http/features/active-session-management.md)<br>
> **Status:** adapter and unit/component checks pass; manual target-environment verification passed and `INTEGRATION` acceptance revision 1 is recorded on 2026-12-16, including the header-avatar and disabled-cursor corrections from human review. Integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

The accepted MOCK baseline is unchanged. This record covers the HTTP account-settings adapter and the session-expiry handoff added on `feat/web-student-onboarding-integration`.

## Implemented Behavior

- `GET /api/v1/users/me` loads the profile; `PATCH /api/v1/users/me` sends only `fullName` and `phoneNumber`.
- `POST /api/v1/users/me/avatar` sends the selected `File` as `multipart/form-data`; the previous blob-URL runtime mock was removed. A confirmed upload also updates the authenticated identity held by the controller, so the header account control shows the new avatar (or the restored profile's avatar after reload) alongside the settings sidebar and form; initials remain the fallback when no avatar exists.
- Read-only profile fields (`email`, `role`) render with a not-allowed cursor. Disabled danger actions, including **Revoke all other sessions** when only the current session exists, render dimmed with a not-allowed cursor.
- `POST /api/v1/users/me/password` sends `currentPassword` and `newPassword`. It never replays automatically; `422` maps to `WRONG_CURRENT_PASSWORD`.
- `GET /api/v1/auth/sessions?size=N` parses the cursor page; `DELETE /api/v1/auth/sessions/{id}` revokes one session and `DELETE /api/v1/auth/sessions` revokes all other sessions.
- Revoking the current session resolves `revokedCurrent` from the access token's `sid` claim and signs the user out; remote revocation preserves the current session.
- The panel now consumes the settings service from `AccessController`, not a module-level mock singleton.
- A `401` after a failed refresh produces `SESSION_EXPIRED`; the controller clears local state and the route returns to `/login?next=/account/settings` instead of showing a generic banner on a dead session.
- Profile validation, file validation and one-mutation-at-a-time behavior remain in the accepted models/UI.

## Checks

| Check                    | Command or action                                                          | Actual result                                                                             |
| ------------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Settings HTTP adapter    | `npx vitest run src/features/identity/data/http/settingsService.test.ts`   | PASS, 7 tests: profile, PATCH, multipart avatar, password, sessions, single/bulk revoke    |
| Header avatar sync       | `npx vitest run src/features/identity/services/controller.test.ts src/app/layouts/Shell.test.tsx` | PASS, 9 tests: profile restore merges `avatarUrl` into the identity and `updateIdentityAvatar` refreshes it after upload; header renders the avatar image with initials fallback |
| Session-expiry handoff   | `npx vitest run src/features/identity/data/mock/invariants.test.ts`        | PASS: `expireSession` clears the service/session and reports the `expired` message         |
| Full web checks          | `npm run verify`                                                           | PASS, lint, typecheck, Vitest suite and production build                                   |
| Target environment       | Real profile/avatar/password/session calls against `http://localhost`      | PASS (manual); human manual test on 2026-12-16 (see acceptance below)                      |
| Browser journeys         | `WAS-01` through `WAS-07`                                                  | NOT RUN per the agreed unit-only policy                                                    |

## Human INTEGRATION Verification and Acceptance: 2026-12-16

- **Decision:** `ACCEPTED`, acceptance revision 1, Web / `INTEGRATION` /
  `web-account-settings`, scoped to the manually verified profile, avatar,
  password-change and active-session behavior on the local target environment.
- **Reviewed revision:** branch `feat/web-student-onboarding-integration`
  including the human-review corrections for header avatar sync, read-only
  field cursors and the disabled Revoke-all cursor; automated checks pass on
  that revision (see Checks).
- **Human evidence:** the user manually verified the settings flows against
  the local target environment, gave feedback on avatar placement, read-only
  cursors and the disabled Revoke-all state, and then confirmed the capability
  is finalized. Covered function: profile load/update and persistence, avatar
  upload and display, authenticated password change with other sessions
  revoked, session listing/pagination, single and bulk revocation including
  current-session sign-out, and session-expiry handling. Covered UI:
  sidebar/form layout and banners, field errors, visibility toggles,
  confirmation dialogs, responsive behavior and EN/VI switching. The three
  presentation defects found in that review are fixed and covered by the
  automated tests above.
- **Pending:** integrated browser automation, real 200% zoom, screen-reader
  certification and production deployment remain `NOT RUN`. The manual
  results are user-reported evidence, not agent-run accessibility
  certification.
- **Boundary:** this accepts the `web-account-settings` integration scope
  only. It does not accept platform-wide integration or deployment. No
  blocking finding remains in the accepted scope.

Human acceptance of the remaining integration scope is a separate decision.
