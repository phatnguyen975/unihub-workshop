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
