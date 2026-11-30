# Task Plan: Student Registration and Verification

> **Capability:** `web-student-onboarding` · **Platform / Mode:** Web / `MOCK`<br>
> **Status:** `APPROVED` · **Revision:** 1<br>
> **Dependencies:** Experience/inventory 1, UI baseline/foundation 6 with Access React addendum, [spec 1](SPEC.md), [prototype 1](prototype-review.md)<br>
> **Approval:** Human approved the Web / `MOCK` bundle of spec 1, prototype 1 and tasks 1 on 2026-12-01. Build readiness is `READY_FOR_BUILD`; implementation requires explicit invocation.

## Dependency Order

The hard prerequisite is `web-access`. Consume its accepted login/session, role guard, safe destination and auth handoff output from spec 1, prototype 2, tasks 1 and accepted implementation `72d1160`. [Access verification](../web-access/verification.md#human-mock-acceptance-2026-11-16) records MOCK acceptance revision 1 and the associated technical and human evidence. The task implementing a consumer must re-run relevant access regressions against the current candidate.

Discovery supplies a workshop-detail entry and query state for the composed WJ-01 journey. Its accepted design and current implementation may be used for that test. Onboarding's catalog lists Access as its hard prerequisite, and the direct onboarding flow can use synthetic destinations independently. Directory records, code delivery and account data are fake fixtures, with no dependency on server or ingestion completion.

The [web source structure](../../../../docs/client/web/source-structure.md), current approved guide, assigns enduring identity behavior to `features/identity`, route and adapter selection to `app/`, and generic primitives to `shared/`. Its document does not declare a numbered revision. The plan targets the guide at this commit and requires rechecking any later change. Existing configured tooling and installed versions are documented in [web tooling](../../../../docs/client/web/tooling.md). Use the current app versions at execution.

Order is `SO-T01 → SO-T02 → SO-T03 → SO-T04 → SO-T05`. Each task is unchecked until its stated checks pass. The bundle approval and explicit build invocation are prerequisites to implementation. Record task evidence in the capability's official `verification.md` with mode, revision, commands and results.

## Vertical Slices

- [x] **SO-T01 — Create an Inactive Student Account**
  - **Depends on:** Approved bundle, Access output and app tooling.
  - **File scope:** `features/identity/{model,services,data/mock,ui}`, `app/services/AccessServices.tsx`, `app/routes/AppRoutes.tsx`, shared form primitives and locale strings only as needed. Existing related tests remain in scope.
  - **Acceptance:** Replace the `/register` boundary with the approved EN/VI form. Create a matched or unmatched synthetic student, validate fields and case-insensitive duplicate email, clear the password after confirmed creation, and reach the activation entry. Prevent overlapping creation. An inactive account cannot sign in. Preserve existing Access fixture identities, sessions and routes.
  - **Test-first:** Validation boundaries, duplicate creation, matched/unmatched behavior, inactive login and in-flight submission. Cover existing v1 persisted Access state, valid legacy sessions and storage-failure fallback before changing fake persistence.
  - **Verification:** Targeted Vitest model/service/component tests and Chromium create/duplicate journey. `npm run verify` from `apps/web`. Trace AC-001/002, WSO-01/02/03.

- [x] **SO-T02 — Activate and Sign In**
  - **Depends on:** SO-T01.
  - **File scope:** Identity models, service/fake, onboarding UI, app composition and related tests.
  - **Acceptance:** Verify a six-digit activation code including leading zero, show success and explicit sign-in. Linked and unlinked accounts activate and sign in using the same fake account state. Wrong, expired, used or missing code produces recoverable feedback. Registration does not report directory match.
  - **Test-first:** Single-use activation, fake clock expiry boundaries, wrong and reset-purpose code, sign-in before and after activation, reset and session restoration. Keep passwords and OTPs out of URLs, logs and browser persistence, including synthetic credentials. Plan state ownership so existing persisted session behavior remains coherent.
  - **Verification:** Targeted service and component tests plus browser creation → verification → sign-in. Run `npm run verify`. Trace AC-001/003, WSO-02/04/07.

- [x] **SO-T03 — Resend and Recover Safely**
  - **Depends on:** SO-T02.
  - **File scope:** Identity service/fake and onboarding views, app development review controls, tests and fixture scenarios.
  - **Acceptance:** Resend invalidates prior activation codes and clears entered code on confirmed success. Resume after duplicate or reload via explicit email entry without an automatic send. Support missing/active account, rate limit, offline, slow and lost-response cases with the approved recovery actions. A concurrent activation produces the active outcome without generating a reset code. Review controls stay outside product UI.
  - **Test-first:** Replacement, single use, active-account race, shared in-flight guard, retry restriction, committed-but-response-lost outcomes, no automatic replay, stale response after email change/navigation and reset. Verify rejected and uncertain outcomes do not falsely report success.
  - **Verification:** Targeted fake/controller and component tests, browser failure → recovery and reset. Run `npm run verify`. Trace AC-003/004/005/007, WSO-03/04/05/06/08/09.

- [ ] **SO-T04 — Preserve the Composed Journey**
  - **Depends on:** SO-T03 and the named Access output; use current Discovery detail for composed coverage.
  - **File scope:** App routing/composition, identity public surface, related existing access/discovery journeys and onboarding browser tests.
  - **Acceptance:** Carry validated `next` through login → registration → verification → login. A student signs in and returns to the permitted workshop detail with allowed query state, without an automatic booking. Invalid or wrong-role intent falls back safely. Existing authenticated, temporary-password, session restoration and protected-route behavior retains Access precedence. Draft inputs survive locale/theme changes, and reload requires explicit email resume without retaining password/code.
  - **Test-first:** Destination validation, unsafe inputs, role fallback, cancellation/stale responses, reload and transition state. Add regression assertions where existing tests do not cover the new handoff.
  - **Verification:** Targeted Vitest and Chromium composed journeys, including Access/Discovery regression. Run `npm run verify:all`. Trace AC-006/007, WSO-07/09. Prototype's generic workshop destination is not evidence for this task.

- [ ] **SO-T05 — Review and Verify the MOCK Candidate**
  - **Depends on:** SO-T04.
  - **File scope:** In-scope tests/fixes, official `verification.md`, and technical review findings under the workflow. Do not force-add ignored review notes or disposable evidence.
  - **Acceptance:** All required code/browser checks pass, critical and should-fix findings are resolved in scope, and outstanding human checks are recorded. Validate the production build contains no development review controls and no live provider requests, while the MOCK adapter remains usable. Record exact candidate and artifact revisions.
  - **Test-first:** Add only behavior regressions needed for findings. Pure presentation corrections use visual/interaction checks.
  - **Verification:** `npm run verify:all` and `npm run format:check`; configured production-preview journey and inspection of built output for review controls. Use `playwright-cli` to inspect, interact, assert, capture and view screenshots, check console/network and a failure, and replay persistent browser tests. Review mobile-first layouts at 320/390/768/1440 and breakpoint edges including 650/651, long EN/VI copy, both themes, keyboard/focus, overflow and axe. Complete six-axis technical review. Record human real-browser 200% zoom and screen-reader checks separately. Trace AC-008/009 and WSO-09.

## Verification Matrix

All entries below are required for the candidate unless explicitly recorded as not applicable. Unit/component and browser checks are automated where feasible. Human review supplies visual, language, zoom and assistive-technology evidence; it does not turn a failing automated check into a pass.

| Scope                       | Unit / Component                                                                                                    | Browser                                                                     | Human                                                        | Pending Prerequisite                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| AC-001/002, WSO-01–03       | Schema boundaries, duplicate, matched/unmatched, inactive/active login and persistence compatibility                | Form errors, matched/unmatched creation and explicit sign-in                | Copy and form review                                         | Approved bundle                                        |
| AC-003/004, WSO-04–06       | OTP expiry, replacement, consumption, reset-purpose separation and concurrent active result                         | Resend, invalid and active recovery                                         | Review clarity of recovery                                   | Approved bundle                                        |
| AC-005/007, WSO-03/05/08/09 | Pending guard, returned retry restriction, lost response, no replay, cancellation, stale result and secret lifetime | Offline/rate and uncertain outcome recovery, reload/resume, change email    | Review failure copy and focus                                | Approved bundle                                        |
| AC-006, WSO-07/09           | Safe destination, role fallback and session guards                                                                  | Detail → login → onboarding → login → detail, no booking; Access regression | Review handoff                                               | Current compatible Access output and Discovery fixture |
| AC-008, WSO-09              | Labels and associated errors, focus and live feedback                                                               | EN/VI, themes, responsive matrix, keyboard and axe                          | Visual/copy, real browser 200% zoom and actual screen reader | Browser runtime; human reviewer                        |
| AC-009                      | Adapter selection and controls excluded by build                                                                    | Production preview, network and built-output checks                         | None beyond visual review                                    | Production build                                       |

Native device checks are not applicable to this web capability. If browser runtime or human accessibility evidence is unavailable, record the specific missing evidence as pending. Do not mark `VERIFIED` or `ACCEPTED` until all required checks and decisions are recorded.

## Risks, Exclusions and Approval-Sensitive Changes

- The Access fake persists versioned session state and synthetic password verifiers. Introduce onboarding state without persisting passwords or OTPs, preserve existing v1 data/session behavior, and test reload, reset and storage failure. Agree the fake's lifecycle with the existing Access contract in the implementation; do not silently discard existing state.
- A user can navigate away while a mutation commits or its response is lost. Guard UI results by attempt generation while representing committed-but-unknown outcomes accurately. Do not assume cancelling a view cancels an already committed service mutation.
- The approved provider resend contract chooses purpose by account status and can issue a password-reset code after concurrent activation. This MOCK plan follows spec BR-005. Reconcile the public contract/provider before any separately scoped integration.
- The approved prototype does not simulate the exact return intent or role/temporary-session behavior. SO-T04 supplies executable evidence for those requirements. The prototype review records pending accessibility evidence.
- Changes to approved spec, UI baseline, prototype or scope require impact review and the owning approval before dependent implementation. Mock technical verification, bundle approval and human acceptance remain separate.
- Backend, workers, infrastructure, real APIs, email delivery, workshop booking, account recovery and mobile are excluded. No new product policy or public contract is authorized by this plan.
