# Verification: Student Registration and Verification

> **Platform / mode / scope:** Web / `MOCK` / SO-T01 through SO-T05<br>
> **Spec / prototype / UI revisions:** 1 / 1 / baseline 6 with Access React addendum  
> **Capability lifecycle:** `ACCEPTED`; bundle remains approved<br>
> **Readiness and blockers:** `READY_FOR_BUILD`; technical checks complete<br>
> **Human acceptance:** `ACCEPTED`; user confirmed all current tasks on 2026-12-01

## Checks and Results

| Scenario/check                        | Command or action                                                                             | Environment/target                             | Actual result                                     | Evidence                                                                                                                                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registration schema                   | `npm test -- --run src/features/identity/model/registration.test.ts`                          | Vitest 5.1.0                                   | PASS, 6 tests                                     | Trimmed name/email, preserved password, required/length/format failures                                                                                                                                         |
| MOCK registration and legacy session  | `npm test -- --run src/features/identity/data/mock/registration.test.ts`                      | Vitest 5.1.0                                   | PASS, 2 tests                                     | Inactive account denied login, case-insensitive duplicate, v1 session remains readable                                                                                                                          |
| Web code checks                       | `npm run verify`                                                                              | apps/web, Node 26.13.0                         | PASS, lint, typecheck, 70 tests, production build | Build reports existing >500 kB chunk advisory                                                                                                                                                                   |
| Browser registration                  | Playwright CLI `run-code`                                                                     | Chromium, Vite preview, 390px then 320px       | PASS                                              | Empty field validation, create to verification boundary, duplicate case normalization and no horizontal overflow                                                                                                |
| Browser console                       | Playwright CLI `console`                                                                      | T01 flow                                       | PASS                                              | No page errors or warnings. React DevTools informational message only on app startup.                                                                                                                           |
| Activation code validation            | `npm test -- --run src/features/identity/model/registration.test.ts`                          | Vitest 5.1.0                                   | PASS, 7 tests                                     | Six digits, leading zero, whitespace trim and invalid lengths/content                                                                                                                                           |
| MOCK activation and session lifecycle | `npm test -- --run src/features/identity/data/mock/registration.test.ts`                      | Vitest 5.1.0                                   | PASS, 8 tests                                     | Inactive login denied; two new email addresses activate and sign in; wrong/reset-purpose/expired/used/missing code outcomes; reset; session restore; v1 compatibility; no plaintext password or OTP persistence |
| Activation journey                    | `npm test -- --run src/app/App.test.tsx`                                                      | Vitest 5.1.0, React Testing Library            | PASS, 3 tests                                     | Create → verify leading-zero code → explicit sign-in; authenticated account shows submitted name                                                                                                                |
| Web code checks                       | `npm run verify`                                                                              | apps/web, Node 26.13.0                         | PASS, lint, typecheck, 78 tests, production build | Build reports existing >500 kB chunk advisory                                                                                                                                                                   |
| Browser activation journey            | Playwright CLI `run-code`                                                                     | Chromium, Vite dev, 320/390/768/1440px         | PASS                                              | Wrong code feedback, trimmed leading-zero success, no OTP in URL, no horizontal overflow                                                                                                                        |
| Production sign-in journey            | Playwright CLI `run-code`                                                                     | Chromium, Vite production preview              | PASS                                              | Create → activate → explicit sign-in as the created identity; activation did not create a session automatically                                                                                                 |
| Standard-build isolation              | Playwright CLI `run-code`                                                                     | Chromium, Vite production preview              | PASS                                              | `/register` renders, review controls absent, no external requests, no horizontal overflow                                                                                                                       |
| Browser console/network               | Playwright CLI `console`, `requests`, `run-code`                                              | T02 flow and production preview                | PASS                                              | 0 console errors/warnings; no non-local production-preview requests; no OTP in URL                                                                                                                              |
| Resend and replacement lifecycle      | `npm test -- --run src/app/App.test.tsx src/features/identity/data/mock/registration.test.ts` | Vitest 5.1.0, React Testing Library            | PASS, 25 tests                                    | Replacement invalidates the previous code; returned failure/rate/offline and lost-response semantics; active race; shared in-flight guard; stale cancellation                                                   |
| Full web code checks                  | `npm run verify`                                                                              | apps/web, Node 26.13.0                         | PASS, lint, typecheck, 92 tests, production build | Build reports advisory for the 513.69 kB JS chunk; no build failure                                                                                                                                             |
| Browser resend and recovery           | Playwright CLI `run-code`, `reload`                                                           | Chromium, Vite dev, 320px                      | PASS                                              | Create account, explicit resend, entered code cleared, previous code rejected, replacement code activates, no OTP in URL; reload requires explicit email entry and does not send automatically                  |
| Browser failure recovery              | Playwright CLI review scenarios                                                               | Chromium, Vite dev                             | PASS                                              | Active account in another tab returns sign-in recovery without a new code/session; offline resend remains recoverable and deliberate retry works after returning online                                         |
| Browser viewport and diagnostics      | Playwright CLI `run-code`, `console`, `requests`                                              | Chromium, Vite dev, 320/390/650/651/768/1440px | PASS                                              | No horizontal overflow at any measured width; 0 console errors/warnings; no OTP in URL                                                                                                                          |

## SO-T02 Visual Inspection

Compared `/verify-email` and activation success against approved prototype revision 1 and Web UI baseline revision 6 with the Access addendum. Viewed screenshots at 320, 390 and 1440 px; measured no document overflow at 320, 390, 768 or 1440 px. Viewed Vietnamese invalid-code feedback in dark theme at 320 px. The narrow layout keeps the full email readable, associates the recoverable error with the code field, and keeps the explicit sign-in action visible. The production preview screenshot confirms the standard build omits development review controls.

## Visual Inspection

Compared the shared auth shell and the `/register` form against approved prototype revision 1 and current React Access presentation. Inspected an actual 390×844 screenshot. The registration preserves the shared artwork, card, controls and mobile shell. The 320px viewport has no document-level horizontal overflow.

SO-T02 replaces the temporary verification boundary with a six-digit OTP form and an explicit activation-success/sign-in state. SO-T03 adds explicit email resume, safe resend and recoverable uncertain outcomes.

## Browser/Device Evidence and Access Limitations

Playwright CLI with the installed Chromium launched the app at `http://127.0.0.1:5174/register`. The browser exercised invalid submission, valid registration, navigation to `/verify-email`, browser-back duplicate registration with different email casing, and 320px overflow. No device-native checks apply to web.

## Regression and Review Disposition

Access fake storage schema and session persistence were not changed. Added a test proving existing version-1 session data remains readable. Development Reset clears in-memory registrations. Login rejects a newly registered inactive account with the existing disabled-account outcome.

## Pending Checks and Human Review Scenarios

Human review requested for SO-T01 through SO-T04 UI and behavior. Inspect Create Account, OTP entry, resend confirmation, reload resume, failure recovery, explicit sign-in and the workshop return journey at mobile and desktop widths. SO-T05 full technical review remains pending.

## Acceptance Record

Human MOCK acceptance recorded 2026-12-01: the user approved the complete current task set and requested capability completion. This is scoped to Web / MOCK and does not approve API integration or other capabilities.

## SO-T04 — Composed Journey Evidence

- `npm test -- --run src/app/App.test.tsx src/features/identity/model/access.test.ts`: PASS, 24 tests. Covers safe detail intent with allowed query state through signup, activation and sign-in; no automatic booking; invalid/wrong-role fallback; draft retention across theme/locale changes.
- `npx playwright test tests/journeys/app.spec.ts -g "safe intent through adjacent boundary" --project=chromium`: PASS. The journey preserves validated query intent through the registration boundary, reload and sign-in. Updated the locator to select the form's sign-in link when the header has a duplicate accessible name.
- `npx playwright test tests/journeys/workshop-catalog.spec.ts -g "catalog keeps applied criteria" --project=chromium`: PASS. Updated the assertion to the existing `MOCK review scenarios` accessible region name; catalog criteria remained intact across locale/theme changes and responsive widths.
- `npm run format:check` and `npm run verify:all`: format check PASS; lint/typecheck, 94 Vitest tests, production build and all 106 Chromium E2E cases passed. Build retains the advisory for a 513.69 kB JS chunk.

## SO-T05 — Production Verification and Review

- `npx playwright test --config playwright.production.config.ts`: PASS, 1 production-preview test. Catalog and detail load, review controls are absent, no page errors occur, and no requests leave the local preview origin.
- Searched built assets for `MOCK review scenarios` and `unihub:workshop-scenario`; neither string is present.
- Six-axis bounded review found no critical/should-fix issue in the tested journey, safe destination handling, mode boundary, source ownership, regression coverage or formatting. The chunk advisory above is recorded for later performance review.
- Human checks remain pending: current UI visual review, real-browser 200% zoom and screen-reader operation. Technical verification does not imply MOCK acceptance.

## INTEGRATION — Full IAM HTTP Integration

> **Mode / scope:** Web / `INTEGRATION` / SOI-T01 through SOI-T04 plus revision 2 full-IAM integration<br>
> **Contracts:** `user-registration-and-identity-verification`, `authentication-and-session-management`, `password-reset`, `user-profile-management`, `active-session-management`, all `APPROVED`<br>
> **Status:** adapters and automated code checks pass; the 2026-12-12 scoped UI correction passed automated checks, while target-environment, integrated browser and human checks remain pending.

The accepted MOCK records above are unchanged. This section adds separate integration evidence and does not replace MOCK acceptance.

| Check                    | Command or action                                                                                                     | Environment/target | Actual result                                     | Evidence                                                                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime configuration    | `npx vitest run src/app/config/runtime.test.ts`                                                                       | Vitest 5.1.0       | PASS, 6 tests                                     | Absolute base URL accepted and normalized; missing/blank/non-http/non-URL rejected; single `VITE_API_BASE_URL` only                              |
| Transport                | `npx vitest run src/shared/transport/http.test.ts`                                                                    | Vitest 5.1.0       | PASS, 15 tests                                    | JSON POST, GET/PATCH/DELETE, multipart, correlation ID, envelope/problem parsing, retry headers, unreadable/malformed body, network, timeout, no retry |
| Authorized API           | `npx vitest run src/features/identity/data/http/api.test.ts`                                                          | Vitest 5.1.0       | PASS, 5 tests                                     | Bearer header, single-flight refresh, one replay, opt-out for password change, session clear on rejected refresh, unavailable refresh kept         |
| Access HTTP adapter      | `npx vitest run src/features/identity/data/http/identityService.test.ts`                                              | Vitest 5.1.0       | PASS, 12 tests                                    | Login/session storage, temporary-password route, status mapping, replace, restore, lost refresh, logout and lock semantics                       |
| Recovery HTTP adapter    | `npx vitest run src/features/identity/data/http/recoveryService.test.ts`                                              | Vitest 5.1.0       | PASS, 11 tests                                    | `PASSWORD_RESET` purpose, trimmed reset payload, status mapping, lost response                                                                  |
| Settings HTTP adapter    | `npx vitest run src/features/identity/data/http/settingsService.test.ts`                                              | Vitest 5.1.0       | PASS, 7 tests                                     | Profile GET/PATCH, multipart avatar, password change statuses, session cursor page, single/bulk revoke                                          |
| Onboarding HTTP adapter  | `npx vitest run src/features/identity/data/http/onboardingService.test.ts src/features/identity/data/http/onboarding.mapper.test.ts` | Vitest 5.1.0 | PASS                                         | Trimmed payloads, `ACTIVATION` purpose, in-flight guard, stale drop, typed errors, no mutation retry                                           |
| Composition and isolation| `npx vitest run src/app/services/composition.test.ts`                                                                 | Vitest 5.1.0       | PASS, 3 tests                                     | Real IAM composition makes no eager request; onboarding uses the shared transport; mock factory stays offline                                   |
| Full web code checks     | `npm run verify`                                                                                                      | apps/web, Node 26  | PASS, lint, typecheck, 282 tests, production build| Build reports the existing advisory for a 661.33 kB JS chunk; no build failure                                                                  |
| Formatting               | `npm run format`                                                                                                      | apps/web           | PASS                                              | All matched files use Prettier style                                                                                                           |
| Backend related tests    | `.\gradlew.bat test --tests "com.unihub.workshop.iam.*"`                                                              | apps/backend       | PASS                                              | IAM unit and architecture tests pass after the Phase B cleanup                                                                                 |
| Target environment       | Backend/worker health, CORS, real OTP retrieval                                                                        | `http://localhost` | NOT RUN                                           | Human check; requires Docker services and real registration/login requests                                                                     |
| Integrated browser journeys | Onboarding, access, recovery and settings scenarios                                                                 | Chromium           | NOT RUN                                           | Deferred to human manual testing per the agreed unit-only policy                                                                               |
| Manual API/database checks | Register/login/refresh/logout, reset, profile, avatar, sessions                                                      | Target environment | NOT RUN                                           | Human check; no database access was performed in this session                                                                                 |
| Visual/accessibility review | Responsive, themes, keyboard, 200% zoom, screen reader                                                               | Browser            | NOT RUN                                           | Human check; no product UI was redesigned                                                                                                     |

Integration behavior notes:

- `VITE_API_BASE_URL` is the only runtime setting and has no adapter flag. Copy `apps/web/.env.example` to `apps/web/.env`; a missing or invalid value fails fast.
- Runtime composition is always HTTP. The deterministic mock composition is selected only under Vitest's `test` mode and powers the `DEV` review controls; it never reaches the production runtime.
- Onboarding resend always sends `purpose: "ACTIVATION"`; recovery sends `purpose: "PASSWORD_RESET"`.
- Login stores access/refresh tokens and the public identity in session storage. A `403` `urn:unihub:error:temporary-password` routes to the temporary-password screen, and the replacement response supplies the real session.
- A single-flight refresh handles the first authenticated `401`. Password change opts out of replay; refresh rejection clears the session while an unavailable refresh keeps it and reports `restore-unavailable`.
- Avatar upload sends the selected `File` as multipart form data; passwords and OTPs never enter storage, URLs or logs.
- No live endpoint or credential is committed; `apps/web/.env` stays ignored.

## INTEGRATION — Scoped UI Correction (2026-12-12)

After direct human review of the feature-1 web UI, a bounded presentation correction
was requested. Behavior, contracts and MOCK acceptance are unchanged; this is a
scoped UI revision, not a new capability or a redesigned baseline.

- The header sign-in control now matches the appearance and locale controls at every
  width: 32px high with compact padding and a 13px label below 651px, and 44px from
  651px. Measured at 320, 390, 650, 651, 768 and 1440px with no horizontal overflow.
- `/verify-email` secondary actions are stacked and centered with even 36px rows and
  2px gaps, including "Send a new code", "Change email" and "Back to sign in"; the
  verify button has a 20px gap below the code field.
- Activation success is presented as a centered tick, an accessible visually hidden
  heading, the result description and one "Continue to sign in" action. No visible
  title is rendered.
- Duplicate-registration recovery links use compact spacing, and the reload-resume
  back link is centered.

Checks and results:

| Check                 | Command or action                                                       | Environment/target                     | Actual result                                                                                                  | Evidence                                                                                                               |
| --------------------- | ----------------------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Formatting            | `npm run format`                                                        | apps/web                               | PASS                                                                                                           | Prettier rewrote only `StudentActivationForm.tsx`; all other files unchanged                                            |
| Full web code checks  | `npm run verify`                                                        | apps/web                               | PASS, lint/typecheck, 42 test files and 289 tests, production build                                            | JS 663.43 kB minified / 196.74 kB gzip; existing >500 kB advisory only                                                  |
| Responsive visuals    | Playwright CLI screenshots                                              | Chromium, Vite `test` mode, 320/390/768/1440px | PASS                                                                                                           | Header controls, verify form, invalid-code, recoverable and success states inspected in light/dark and EN/VI            |
| Header measurement    | Playwright CLI `eval`                                                   | 320/390/650/651/768/1440px             | PASS                                                                                                           | Sign-in 32px with 32px icon controls below 651px; 44px with 44px icon controls from 651px; no document overflow         |
| Secondary alignment   | Playwright CLI `eval`                                                   | 390px                                  | PASS                                                                                                           | "Send a new code", "Change email" and "Back to sign in" rows are 36px high, centered, with 2px gaps                     |
| Success presentation  | Playwright CLI `eval`                                                   | 390px                                  | PASS                                                                                                           | Tick center matches card center (195px); heading is `sr-only`; visible text is description plus one action              |
| Targeted E2E          | `npx playwright test -g "responsive access forms\|temporary back link centers"` | Desktop and 390px projects             | PASS                                                                                                           | Both presentation cases pass; the accessible heading remains discoverable after hiding the success title                |
| Full E2E environment  | `npm run test:e2e`                                                      | No target backend running              | NOT RUN; environment blocked                                                                                   | 38 non-auth cases passed; 82 auth-dependent cases stopped at `/login`. Target-environment journeys remain `NOT RUN` above |

Human confirmation of the corrected visuals, 200% zoom and screen-reader operation
remains pending. Integrated acceptance is not granted by these checks.

## INTEGRATION — Secondary Link Spacing (2026-12-15)

Direct human review reported that "Change email" and "Back to sign in" still sat too
far below "Send a new code". Implementation `b5a3328` replaced the stacked rows with
a single centered row directly under the resend action. All three actions use 36px
rows; the link row sits 4px below the resend action with an 18px horizontal gap and
wraps to the next line on narrow screens. Behavior, copy, navigation targets, MOCK
acceptance and contracts are unchanged.

| Check                | Command or action                                            | Environment/target                    | Actual result | Evidence                                                                     |
| -------------------- | ------------------------------------------------------------ | ------------------------------------- | ------------- | ---------------------------------------------------------------------------- |
| Formatting           | `npm run format`                                             | apps/web                              | PASS          | Only `StudentActivationForm.tsx` formatted                                   |
| Full web code checks | `npm run verify`                                             | apps/web, Node 26                     | PASS          | lint, typecheck, 42 files / 289 tests and production build                   |
| Responsive layout    | Playwright screenshots and `boundingBox`                     | Chromium, Vite `test` mode, 320/390/768/1440px | PASS  | Same-row links, 18px gap, 4px from resend, no horizontal overflow, light/dark |
| MOCK journeys        | `npx playwright test` with the local test-mode server        | Chromium 1440x900 and 390x844         | PASS 118      | The two pre-existing locale font-weight assertions still fail; no new failure |

Human visual confirmation of this adjustment remains pending. It does not grant
integrated acceptance.

## INTEGRATION - Feature-1 Hygiene Pass (2026-12-15)

A read-only audit of feature-1 web, backend and worker code found no blocker and
a few clean-code defects. The corrective pass keeps every human-tested web flow
intact; the registration form, verify/resume form and HTTP adapter keep their
behavior and copy except the `422` message noted below.

| Finding | Action | Evidence |
| --- | --- | --- |
| Duplicate `readString` helper in `onboarding.mapper.ts` | Reuse `wire.readString` | `onboarding.mapper.test.ts` |
| Dead `RegistrationResult` type and `OnboardingService` re-export | Removed | `npm run typecheck` |
| `422` registration/resend mapped to login-only `invalid` copy | New `invalidDetails` fault and EN/VI copy | `onboarding.mapper.test.ts` |
| Repeated `AccessError`-to-kind normalization in 4 forms | Shared `toFault` helper | typecheck and form tests |
| Unused registration/activation i18n keys | Removed three keys in EN and VI | `npm run verify` |
| No rendered test for activation `409 active` | Added another-tab activation test | `App.test.tsx` |
| Password policy divergence: backend accepted `[^a-zA-Z0-9]`, web accepted the documented set | Backend DTOs now share `PasswordPolicy` using the documented set; web validators unchanged | `PasswordPolicyTest`, `AuthControllerRegisterTest`, `passwordPolicy.test.ts` |

Consequence of the policy alignment: a password containing `_`, `-`, a space or
another character outside `[!@#$%^&*(),.?":{}|<>]` is now rejected with `422` by
backend registration, reset and temporary-password replacement; the web forms
already rejected those characters, so no web behavior changed. Intentional
backend OTP and temporary-password logging is preserved, as are the worker
handler and all feature-2 login behavior.

| Check | Command or action | Environment/target | Actual result | Evidence |
| --- | --- | --- | --- | --- |
| Formatting | `npm run format` | apps/web | PASS | Only the edited web files formatted |
| Full web code checks | `npm run verify` | apps/web, Node 26 | PASS | lint, typecheck, 43 files / 298 tests and production build |
| Backend targeted tests | `.\gradlew.bat test --tests ...` for `PasswordPolicyTest`, register/reset/temporary-password/change-password controller tests | apps/backend | PASS | 61 tests; no full backend suite run |
| MOCK journeys | `npx playwright test` on the local test-mode server | Chromium 1440x900 and 390x844 | PASS 118, 2 pre-existing failures | Ran before the password-regex revert; the revert restores the accepted HEAD web behavior. Unchanged `feedback.spec.ts:156` locale-weight failures |

Full backend suite, target-environment E2E and human re-confirmation of feature 1
remain pending. Feature-2 login and temporary-password integration acceptance is
unaffected.
