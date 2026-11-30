# Prototype Review: Student Registration and Verification

> **Platform / Mode:** Web / `MOCK`<br>
> **Prototype:** revision 1, approved<br>
> **Spec:** [Revision 1](SPEC.md), approved 2026-11-30<br>
> **Baseline:** Web experience/inventory revision 1, [UI baseline revision 6 and Access addendum](../../../../docs/client/web/ui-design.md#approved-scoped-exceptions-and-dependent-artifacts)<br>
> **Review / Approval:** Human approved prototype revision 1 for Web / `MOCK` on 2026-11-30. Human approved task plan revision 1 and the coherent MOCK bundle on 2026-12-01.

## Artifact Scope

This plain HTML prototype demonstrates onboarding screens and synthetic outcomes using WEB-UI-001/002/003/005/006/007/011/012/013. It uses the current Access shell's visual language and the actual web logo and artwork. It does not require the web build or a provider.

## Preview Setup

From the repository root run:

```powershell
python -m http.server 4180 --bind 127.0.0.1 --directory specs/client/web/web-student-onboarding/prototype
```

Open http://127.0.0.1:41810 . The fixture selector, activation code, clock, concurrent activation and reset controls are in the separate review bar. Reset restores fixture accounts and codes. Use any synthetic name and email and a password such as `StrongPass1!`. The initial code is `084201`; after resend use the new code displayed in the review bar. Advance 16 minutes to expire it. `existing@example.test` starts inactive and `active@example.test` active. Fixture data and scenario names are in `prototype/fixtures/scenarios.json`; copy is in `fixtures/copy.json`.

## Scenario Coverage

| Scenario  | Setup and interaction                                             | Expected result                                                                   |
| --------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| WSO-01    | Reset, submit empty form                                          | Field errors and focus on first invalid input                                     |
| WSO-02/07 | Normal, create with synthetic data, verify code, then sign in     | Activation success and synthetic sign-in destination                              |
| WSO-03    | Register `existing@example.test`, or select `create-lost`         | Duplicate or uncertain guidance with verify/sign-in options                       |
| WSO-04/05 | Create, resend, submit old then new code; reset and advance clock | Replaced/expired code rejected; new code activates                                |
| WSO-06    | Create then Activate in another tab, resend                       | Active-account guidance and sign-in action                                        |
| WSO-08    | Select offline, rate, verify-lost or resend-lost before action    | Recoverable feedback; select Normal for retry                                     |
| WSO-09    | Change email or reload, switch locale/theme                       | Resume entry, localized content and retained current inputs across locale changes |

Slow scenario delays responses by 1.8 seconds; other operations use 400 ms. The fake is session-memory only and is reset on reload. Entering resume does not send a code. Scenario controls simulate outcomes; email is never sent.

## Visual and Interaction Evidence

On 2026-11-30, the preview above was served locally. Playwright CLI using installed Chromium executed `prototype/review-checks.js` against revision 1. The script exercised validation, creation, replacement code, old-code rejection, activation and synthetic sign-in, expiration, concurrent activation, offline retry and locale/theme switching. It asserted no document-level horizontal overflow at 320, 390, 650, 651, 768 and 1440 px. CLI console reported zero warnings/errors; network inspection showed local fixture requests.

Viewed desktop 1440×900 registration in English/light and 390×844 verification in Vietnamese/dark. The artwork, card, form and header were compared with the current React Access shell. Screenshots were temporary review evidence. The browser checks do not establish screen-reader or real-browser 200% zoom results.

To replay, start the preview and use the installed CLI from `apps/web`, with a local CLI configuration selecting Chromium:

```powershell
npx --no-install playwright-cli -s=onboarding open http://127.0.0.1:41810
npx --no-install playwright-cli -s=onboarding run-code --filename="../../specs/client/web/web-student-onboarding/prototype/review-checks.js"
npx --no-install playwright-cli -s=onboarding close
```

## Source Mapping and Outstanding Review

- `apps/web/src/app/routes/AppRoutes.tsx` currently owns the `/register` placeholder and login transitions. Replace that boundary with the identity onboarding entry and retain the existing `safeDestination` behavior.
- `features/identity` owns models, service contract, fake operations and UI. The existing fake uses static accounts, so onboarding's activated synthetic accounts and Access login need one coherent fake account state. Verify cancellation and response ordering at the shared service boundary.
- `shared/ui/AuthLayout.tsx`, `Field.tsx`, locale strings and `app/styles/global.css` supply existing visual patterns. `Field` currently assumes a non-password field is an email input, so name and OTP need compatible input semantics. Scenario controls belong in the development review tools, outside product UI.
- Prototype sign-in ends at a generic workshop boundary. The exact validated workshop `next` return, role guards and temporary-session transitions are not simulated in this HTML preview and remain required for the implementation plan and composed browser verification. Full keyboard walkthrough, actual assistive technology, real 200% zoom and all failure variants remain pending.

The MOCK bundle is approved. Technical verification of production code and human MOCK acceptance remain pending.
