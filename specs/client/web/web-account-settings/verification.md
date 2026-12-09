# Verification: Web Profile and Account Security

> **Platform / mode / scope:** Web / `INTEGRATION` / `WAS-01` through `WAS-07`<br>
> **Contracts:** [`user-profile-management`](../../../../contracts/http/features/user-profile-management.md) and [`active-session-management`](../../../../contracts/http/features/active-session-management.md)<br>
> **Status:** adapter and unit/component checks pass; target-environment, browser and human checks remain pending.

The accepted MOCK baseline is unchanged. This record covers the HTTP account-settings adapter and the session-expiry handoff added on `feat/web-student-onboarding-integration`.

## Implemented Behavior

- `GET /api/v1/users/me` loads the profile; `PATCH /api/v1/users/me` sends only `fullName` and `phoneNumber`.
- `POST /api/v1/users/me/avatar` sends the selected `File` as `multipart/form-data`; the previous blob-URL runtime mock was removed.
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
| Session-expiry handoff   | `npx vitest run src/features/identity/data/mock/invariants.test.ts`        | PASS: `expireSession` clears the service/session and reports the `expired` message         |
| Full web checks          | `npm run verify`                                                           | PASS, lint, typecheck, Vitest suite and production build                                   |
| Target environment       | Real profile/avatar/password/session calls against `http://localhost`      | NOT RUN; human manual test                                                                 |
| Browser journeys         | `WAS-01` through `WAS-07`                                                  | NOT RUN per the agreed unit-only policy                                                    |

Human acceptance of this integration remains a separate decision.
