# Verification: Web Account Recovery

> **Platform / mode / scope:** Web / `INTEGRATION` / `WAR-01` through `WAR-07`<br>
> **Contracts:** [`password-reset`](../../../../contracts/http/features/password-reset.md) and the shared OTP resend operation in [`user-registration-and-identity-verification`](../../../../contracts/http/features/user-registration-and-identity-verification.md)<br>
> **Status:** adapter and unit/component checks pass; target-environment, browser and human checks remain pending. No `INTEGRATION` acceptance is recorded yet.

The accepted MOCK behavior remains the product baseline. This record covers the
HTTP adapter added on `feat/web-student-onboarding-integration`. The accepted
`web-access` login and temporary-password slice is a separate prerequisite
decision and does not accept this capability.

## Implemented Behavior

- `requestPasswordReset` and `resendPasswordReset` send `POST /api/v1/auth/otp/resend` with `purpose: "PASSWORD_RESET"`.
- `resetPassword` sends `POST /api/v1/auth/password/reset` with `{ email, otp, newPassword }`.
- Email, OTP and passwords are trimmed only where the contract allows it; no secret is stored or logged.
- A reset success clears any local session and leaves the UI anonymous until explicit sign-in. The success step's sign-in action uses the localized `continueToSignIn` copy ("Continue to sign in" / "Tiếp tục đăng nhập").
- Network/timeout after a reset submission maps to `unknownReset`; success is never claimed for a lost response. Mutations are not replayed automatically.
- `429` uses `X-RateLimit-Retry-After`, then `Retry-After`, else the contract fallback.

## Anti-Enumeration Decision

`BR-002` requires the request step not to reveal whether an email is registered. The contract returns `404` for an unknown email at the shared resend endpoint. The adapter therefore treats `404` at the request/resend step as the same generic "if an account exists, a code was sent" outcome; it does not surface `missingAccount` there. A `404` during the reset step still maps to `missingAccount` because a code must already be held.

## Checks

| Check                    | Command or action                                                          | Actual result                                                                              |
| ------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Recovery HTTP adapter    | `npx vitest run src/features/identity/data/http/recoveryService.test.ts`   | PASS, 11 tests: purpose, reset payload, status mapping, anti-enumeration, lost response     |
| Controller/form wiring   | `npx vitest run src/features/identity/model/recovery.test.ts src/features/identity/data/mock/recovery.test.ts` | PASS: schema, request → reset, resend and expiry at the service/model boundary |
| Success-screen copy      | `npx vitest run src/app/App.test.tsx -t "continue-to-sign-in"`              | PASS, 1 test: completed reset shows "Password updated" with the localized "Continue to sign in" link and no raw locale key |
| Full web checks          | `npm run verify`                                                           | PASS, lint, typecheck, Vitest suite and production build                                    |
| Target environment       | Real reset OTP retrieval and password reset against `http://localhost`     | NOT RUN; human manual test                                                                  |
| Browser journeys         | `WAR-01` through `WAR-07`                                                  | NOT RUN per the agreed unit-only policy                                                     |

## Pending Human Verification

The next manual run against the local target environment covers:

- request a password reset for a registered email and reach the code and new-password step;
- reset with a valid code, then sign in with the new password and confirm the old password is rejected;
- resend for `PASSWORD_RESET` and change-email returning to the request step;
- unknown email producing the same neutral copy without surfacing a missing account;
- invalid, expired or reused code, weak new password and non-six-digit code;
- network failure with explicit retry, and a lost response that never claims success and points back to sign-in.

Record the confirmed cases before any `INTEGRATION` acceptance decision. Human
acceptance of this integration remains a separate decision.
