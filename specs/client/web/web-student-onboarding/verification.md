# Verification: Student Registration and Verification

> **Platform / mode / scope:** Web / `MOCK` / SO-T01 through SO-T05<br>
> **Spec / prototype / UI revisions:** 1 / 1 / baseline 6 with Access React addendum  
> **Capability lifecycle:** `ACCEPTED`; bundle remains approved<br>
> **Readiness and blockers:** `READY_FOR_BUILD`; technical checks complete<br>
> **Human acceptance:** `ACCEPTED`; user confirmed all current tasks on 2026-12-01<br>
> **Integration status:** HTTP adapter and regression checks complete; the scoped UI correction and code hygiene pass are recorded below. `INTEGRATION` acceptance revision 1 was recorded on 2026-12-16 from manual target-environment verification of registration, activation and resend; integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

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

## INTEGRATION — IAM Web Adapter Evidence

> **Mode / scope:** Web / `INTEGRATION` / `web-student-onboarding` (`SOI-T01` through `SOI-T04`) plus sibling IAM adapter checks on the shared branch<br>
> **Contracts:** `user-registration-and-identity-verification`, `authentication-and-session-management`, `password-reset`, `user-profile-management`, `active-session-management`, all `APPROVED`<br>
> **Status:** adapters and automated code checks pass; the scoped UI correction and code hygiene pass are recorded below. Manual target-environment verification of the onboarding flows passed and `INTEGRATION` acceptance revision 1 is recorded on 2026-12-16; integrated browser automation, real 200% zoom, screen-reader certification and deployment remain pending.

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
| Target environment       | Backend/worker health, CORS, real OTP retrieval                                                                        | `http://localhost` | PASS (manual)                                   | 2026-12-16 human manual verification passed for `web-student-onboarding` registration, activation and resend flows (see acceptance below); `web-account-settings` and deployment checks remain separate |
| Integrated browser journeys | Automated onboarding, access, recovery and settings scenarios                                                        | Chromium           | NOT RUN                                           | Deferred per the agreed unit-only policy; onboarding, access and recovery flows were verified manually on the target environment |
| Manual API/database checks | Register/activate/resend against the target environment                                                                | Target environment | PASS (manual)                                   | Human manual check on 2026-12-16; no direct database access was performed in this session |
| Visual/accessibility review | Responsive, themes, keyboard, 200% zoom, screen reader                                                               | Browser            | NOT RUN                                           | Human check; no product UI was redesigned                                                                                                     |

Integration behavior notes:

- `VITE_API_BASE_URL` is the only runtime setting and has no adapter flag. Copy `apps/web/.env.example` to `apps/web/.env`; a missing or invalid value fails fast.
- Runtime composition is always HTTP. The deterministic mock composition is selected only under Vitest's `test` mode and powers the `DEV` review controls; it never reaches the production runtime.
- Onboarding resend always sends `purpose: "ACTIVATION"`; recovery sends `purpose: "PASSWORD_RESET"`.
- Login stores access/refresh tokens and the public identity in session storage. A `403` `urn:unihub:error:temporary-password` routes to the temporary-password screen, and the replacement response supplies the real session.
- A single-flight refresh handles the first authenticated `401`. Password change opts out of replay; refresh rejection clears the session while an unavailable refresh keeps it and reports `restore-unavailable`.
- Avatar upload sends the selected `File` as multipart form data; passwords and OTPs never enter storage, URLs or logs.
- No live endpoint or credential is committed; `apps/web/.env` stays ignored.

### Scoped UI Correction

After direct human review of the `web-student-onboarding` web UI, a bounded
presentation correction was requested and applied without behavior, contract or
MOCK-acceptance changes; this is a scoped UI revision, not a new capability or
redesigned baseline.

- The header sign-in control matches the appearance and locale controls at every
  width: 32px high with compact padding and a 13px label below 651px, and 44px
  from 651px. Measured at 320, 390, 650, 651, 768 and 1440px with no horizontal
  overflow.
- On `/verify-email`, implementation `5ab642b` initially centered "Send a new
  code", "Change email" and "Back to sign in" in evenly spaced 36px rows. The
  2026-12-15 follow-up (`b5a3328`) placed "Change email" and "Back to sign in"
  in one centered row directly under "Send a new code": 4px below it with an
  18px horizontal gap, wrapping at narrow widths. All three actions use 36px
  rows, and the verify button has a 20px gap below the code field.
- Activation success is presented as a centered tick, an accessible visually
  hidden heading, the result description and one "Continue to sign in" action.
  No visible title is rendered.
- Duplicate-registration recovery links use compact spacing, and the
  reload-resume back link is centered.

Checks and results:

| Check                 | Command or action                                                       | Environment/target                            | Actual result                                                                                                  | Evidence                                                                                                               |
| --------------------- | ----------------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Formatting            | `npm run format`                                                        | apps/web                                      | PASS                                           | Prettier rewrote only `StudentActivationForm.tsx`; all other files unchanged                                           |
| Full web code checks  | `npm run verify`                                                        | apps/web, Node 26                             | PASS, lint/typecheck, 42 files and 289 tests, production build | Passed for the initial correction and the spacing follow-up; existing >500 kB chunk advisory only                      |
| Responsive visuals    | Playwright CLI screenshots                                              | Chromium, Vite `test` mode, 320/390/768/1440px | PASS                                           | Header controls, verify form, invalid-code, recoverable and success states inspected in light/dark and EN/VI           |
| Header measurement    | Playwright CLI `eval`                                                   | 320/390/650/651/768/1440px                    | PASS                                           | Sign-in 32px with 32px icon controls below 651px; 44px with 44px icon controls from 651px; no document overflow        |
| Secondary link spacing | Playwright CLI screenshots and `boundingBox`                           | Chromium, Vite `test` mode, 320/390/768/1440px | PASS                                           | Links share one centered row, 18px gap, 4px below the resend action, no horizontal overflow, light/dark               |
| Success presentation  | Playwright CLI `eval`                                                   | 390px                                         | PASS                                           | Tick center matches card center (195px); heading is `sr-only`; visible text is description plus one action             |
| Targeted E2E          | `npx playwright test -g "responsive access forms\|temporary back link centers"` | Desktop and 390px projects                    | PASS                                           | Both presentation cases pass; the accessible heading remains discoverable after hiding the success title               |
| MOCK journeys         | `npx playwright test` on the local test-mode server                     | Chromium 1440x900 and 390x844                 | PASS 118, 2 pre-existing failures              | `feedback.spec.ts:156` locale font-weight assertions (`600` vs `650`) remain; no new failure                            |
| Full E2E environment  | `npm run test:e2e`                                                      | No target backend running                     | NOT RUN; environment blocked                   | 38 non-auth cases passed; 82 auth-dependent cases stopped at `/login`. Target-environment journeys remain `NOT RUN`    |

Human confirmation of the corrected visuals, 200% zoom and screen-reader
operation remained pending at that point; manual visual confirmation was
completed with the 2026-12-16 acceptance below, while real 200% zoom and
screen-reader certification remain pending.

### Code Hygiene Pass

A read-only audit of the `web-student-onboarding` web surface, the HTTP adapter
and the backend IAM registration, reset and temporary-password validation found
no blocker and a few clean-code defects. The corrective pass keeps every
human-tested web flow intact; registration, verification and resend behavior and
copy are unchanged except the dedicated `422` validation message noted below.

| Finding                                                                                         | Action                                                                                              | Evidence                                                            |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Duplicate `readString` helper in `onboarding.mapper.ts`                                         | Reuse `wire.readString`                                                                             | `onboarding.mapper.test.ts`                                         |
| Dead `RegistrationResult` type and `OnboardingService` re-export                                | Removed                                                                                             | `npm run typecheck`                                                 |
| `422` registration/resend mapped to the login-only `invalid` copy                               | New `invalidDetails` fault and EN/VI copy                                                           | `onboarding.mapper.test.ts`                                         |
| Repeated `AccessError`-to-kind normalization in the identity forms                              | Shared `toFault` helper                                                                             | typecheck and form tests                                            |
| Unused registration/activation i18n keys                                                        | Removed three keys in EN and VI                                                                     | `npm run verify`                                                    |
| No rendered test for activation `409 active`                                                    | Added another-tab activation test                                                                   | `App.test.tsx`                                                      |
| Password policy divergence: backend accepted `[^a-zA-Z0-9]`, while web enforced the documented set | Backend DTOs now share `PasswordPolicy` using the documented set; web validators unchanged          | `PasswordPolicyTest`, `AuthControllerRegisterTest`, `passwordPolicy.test.ts` |

Consequence of the policy alignment: a password containing `_`, `-`, a space or
another character outside `[!@#$%^&*(),.?":{}|<>]` is now rejected with `422` by
backend registration, reset and temporary-password replacement; the web forms
already rejected those characters, so no web behavior changed. Intentional
backend OTP and temporary-password logging, the worker notification handler and
all `web-access` login behavior are unchanged.

| Check                    | Command or action                                                                                                  | Environment/target      | Actual result              | Evidence                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Formatting               | `npm run format`                                                                                                   | apps/web                | PASS                       | Only the edited web files formatted                                                                                          |
| Full web code checks     | `npm run verify`                                                                                                   | apps/web, Node 26       | PASS                       | lint, typecheck, 43 files / 298 tests and production build                                                                    |
| Backend targeted tests   | `.\gradlew.bat test --tests ...` for `PasswordPolicyTest`, register/reset/temporary-password/change-password suites | apps/backend            | PASS                       | 61 tests; no full backend suite run                                                                                          |
| MOCK journeys            | `npx playwright test` on the local test-mode server                                                                | Chromium 1440x900/390x844 | PASS 118, 2 pre-existing failures | Run during the pass; the only later web change restored the password regular expressions to their MOCK-accepted values. `feedback.spec.ts:156` locale-weight failures remain |

### Remaining Verification

Full backend suite, integrated browser automation, real-browser 200% zoom,
screen-reader certification and production deployment remain pending. Manual
target-environment verification and human re-confirmation for
`web-student-onboarding` completed on 2026-12-16.

### Human INTEGRATION Verification and Acceptance: 2026-12-16

- **Decision:** `ACCEPTED`, acceptance revision 1, Web / `INTEGRATION` /
  `web-student-onboarding`, scoped to the manually verified registration,
  activation and resend behavior on the local target environment.
- **Reviewed revision:** branch `feat/web-student-onboarding-integration` at
  `f9fde95`; the onboarding adapter behavior is unchanged by that commit, which
  corrected account-recovery success-screen copy.
- **Human evidence:** the user manually verified the onboarding flows against
  the local target environment and reported every case passed, then confirmed
  the capability is finalized. Covered function: valid registration and move
  to verification, correct 6-digit activation and explicit sign-in afterwards,
  invalid email/password/name handling, duplicate registration recovery,
  invalid or expired code, resend with the latest code, already-active
  handling, direct `/verify-email` entry and reload resume. Covered UI: form
  layout and spacing, field-level errors, password visibility, loading states,
  mobile responsiveness and EN/VI switching.
- **Pending:** integrated browser automation, real 200% zoom, screen-reader
  certification, the full backend suite and production deployment remain
  `NOT RUN`. The manual results are user-reported evidence, not agent-run
  accessibility certification.
- **Boundary:** this accepts the `web-student-onboarding` integration scope
  only. It does not accept `web-account-settings`, platform-wide integration
  or deployment. No blocking finding remains in the accepted scope.
