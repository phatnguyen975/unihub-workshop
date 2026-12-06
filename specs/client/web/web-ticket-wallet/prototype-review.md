# Prototype Review: Registrations and QR Tickets

> **Platform / Mode:** Web / `MOCK`<br>
> **Prototype:** revision 1, approved<br>
> **Spec:** [Revision 1](SPEC.md), approved<br>
> **Baseline:** Web experience/inventory revision 1, [UI baseline revision 6 and Access addendum](../../../../docs/client/web/ui-design.md#approved-scoped-exceptions-and-dependent-artifacts)<br>
> **Review / Approval:** Human approved the coherent spec 1 / prototype 1 / task plan 1 Web / `MOCK` bundle on 2026-12-06 and authorized `client-build`. Technical verification and human MOCK acceptance remain separate.

## Artifact Scope

This plain HTML prototype demonstrates the student ticket wallet (`WS-06`) for journeys `WJ-01`–`WJ-03`: the Upcoming/Past list, registration detail, confirmed-ticket QR, download feedback, status-specific non-ticket states, ownership isolation, session recovery and the relevant loading/empty/error/offline states. It follows WEB-UI-001/002/003/005/006/007/008/011/012/013 and the approved Access shell visual language.

The prototype uses synthetic registrations and a fixed clock. It does not call a live API, fetch a verification key, encode a scannable ticket, perform a real payment or persist an offline copy. The QR matrix is generated locally from synthetic payload/signature strings for visual review only.

## Preview Setup

From the repository root run:

```powershell
python -m http.server 4182 --bind 127.0.0.1 --directory specs/client/web/web-ticket-wallet/prototype
```

Open <http://127.0.0.1:4182/>. Scenario, role, download-failure and reset controls sit in the review bar outside product content. Reset restores the English/light happy scenario at `#/tickets` with the default Upcoming tab. The fixed prototype clock is `2026-12-06T09:00:00Z`; the initial page size is three.

| Control             | Effect                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| Service scenario    | Selects the fixture mode: happy, empty, empty-upcoming, pending, canceled, failed, ended, missing, slow, error, offline, download-fail or session-expired |
| Role                | Switches the simulated account between STUDENT, ORGANIZER and STAFF; non-students see the student-only guard |
| Download failure    | Makes the next QR download report a recoverable error while the ticket stays visible                     |
| Reset               | Restores English/light, student role, happy scenario, Upcoming tab and first page                        |

Fixture data is in [`prototype/fixtures/scenarios.json`](prototype/fixtures/scenarios.json). Navigation and simulated outcomes are in [`prototype/app.js`](prototype/app.js); styles and tokens are in [`prototype/styles.css`](prototype/styles.css). The preview needs only the local logo assets in `prototype/`; it does not require the React app, a provider or a backend.

## Scenario Coverage

| Journey/state | Setup                                     | Interaction                                              | Expected outcome                                                                                               | Viewport        |
| ------------- | ----------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------- |
| WT-01 / AC-001 | `happy`, student                         | Open `#/tickets`                                         | Upcoming is selected; five registrations split 5/2; nearest workshop first; status and hint on every card      | 1440, 768, 390  |
| WT-02 / AC-002 | `happy`                                   | Click Past; focus a tab and press ArrowLeft/ArrowRight   | Matching panel shows, selection moves, prior loaded tab state is retained                                     | 1440            |
| WT-03 / AC-003 | `empty`, `empty-upcoming`                 | Open `#/tickets`                                         | "No registrations yet" / "No upcoming tickets" guidance; Discover action where permitted                      | 1440            |
| WT-04 / AC-004 | `happy`                                   | Open a card or a direct `#/tickets/:id` URL              | Workshop reference, schedule, timezone, place, status, registered date and back link                           | 1440, 320       |
| WT-05 / AC-005 | `happy`, confirmed upcoming               | Open `reg-free-confirmed`, choose Download QR            | Inline QR and downloadable `unihub-ticket-reg-free-confirmed.png`; success announced                          | 1440            |
| WT-06 / AC-006 | `pending`                                 | Open `reg-pending`                                       | "Waiting for payment confirmation", no QR/download, no payment action                                          | 1440            |
| WT-07 / AC-006 | `canceled`, `failed`                      | Open `reg-canceled`, `reg-failed`                        | Final status and explanation remain; no QR/download                                                            | 1440            |
| WT-08 / AC-007 | `ended`                                   | Open `reg-past-confirmed` from Past                      | Registration facts remain; QR/download replaced by an ended notice                                             | 1440            |
| WT-09 / AC-004 | `missing`, or `reg-other-student`         | Open the identifier directly                             | Identical "Registration unavailable" outcome; no foreign data revealed                                        | 1440            |
| WT-10 / AC-010 | `session-expired`                         | Choose Sign in again                                     | Returns to `#/tickets` and announces the restored session                                                      | 1440            |
| WT-11 / AC-009 | `error`, `offline`, `download-fail`       | Choose Try again; download a confirmed ticket            | Retry reloads the wallet; offline explains no offline copy; failed download keeps the QR and reports an error | 1440            |
| WT-12 / AC-008 | `happy`                                   | Load more; switch tab; open and return from detail       | Five items append without duplicates; tab and loaded results remain                                            | 1440            |
| WT-13 / AC-011 | `happy`, VI + dark, long-title fixture    | Switch locale/theme, resize 320/390/768/1440             | Labels and layout remain usable with no page-level horizontal overflow                                        | 320, 390, 768, 1440 |

The prototype clock is fixed so that `reg-free-confirmed` and `reg-paid-confirmed` are upcoming, while `reg-past-confirmed` and `reg-failed` are past. Changing scenario resets loaded pages and the active tab.

## Visual and Interaction Evidence

On 2026-12-06 the preview above was served locally on port 4182. Playwright CLI used the installed Microsoft Edge channel (the default Chrome channel was not installed) and executed [`prototype/review-checks.js`](prototype/review-checks.js) against this revision. The script asserted:

- Upcoming default and deterministic ordering, first page, load-more append without duplicates, and Past ordering.
- Confirmed QR visibility, deterministic PNG download filename and success announcement.
- No QR/download for pending, canceled, failed and ended registrations, with the expected explanations.
- The same unavailable outcome for an unknown id and another student's id.
- Arrow-key tab movement, empty states, retry recovery, offline explanation and session return.
- No document-level horizontal overflow at 320, 390, 768 and 1440 px.
- Vietnamese + dark rendering and the organizer role guard without wallet data.

The run returned `web-ticket-wallet prototype checks passed`. The CLI console reported zero errors/warnings after the favicon fix, and network inspection showed only local static assets and fixtures. The downloaded PNG was opened and inspected; the ticket sheet, QR panel, tabs, status chips and footer were viewed at 1440×900, 768×900, 390×844 and 320×720 in English/light, Vietnamese and dark. Screenshots were temporary review evidence outside the repository.

To replay, start the preview and run from `apps/web`:

```powershell
npx --no-install playwright-cli -s=wallet open http://127.0.0.1:4182/ --browser msedge
npx --no-install playwright-cli -s=wallet run-code --filename="../../specs/client/web/web-ticket-wallet/prototype/review-checks.js"
npx --no-install playwright-cli -s=wallet close
```

Not verified here: real screen-reader output, browser 200% zoom, actual QR scanning with the mobile app, and any production implementation. The synthetic QR is a visual placeholder, not a valid encoded ticket.

## Findings, Revisions and Approval Scope

| ID    | Finding                                                                                          | Resolution                                                                                          |
| ----- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| F-01  | Non-ticket details showed a "Your entrance QR" panel above "No ticket".                          | Panel now shows "No ticket" with one explanation; status-specific copy stays in the ticket sheet.   |
| F-02  | Secondary buttons lost contrast in dark theme.                                                   | Added a dark-theme secondary-button colour token so "Load more" and similar controls stay legible.   |
| F-03  | Vietnamese month labels wrapped inside the date badge.                                           | Widened the badge and kept the month label on one line with smaller type.                            |
| F-04  | Programmatic heading focus painted a focus ring on page load.                                    | Removed the outline only for the two non-interactive heading focus targets; interactive focus remains. |
| F-05  | Missing favicon produced repeated console 404s.                                                  | Added the local SVG logo as the favicon.                                                            |

Artifact revisions for this review: spec 1 draft, prototype 1 draft, web UI baseline 6 with the Access addendum, experience/inventory revision 1. Approval scope requested from the human: the wallet layout, status treatment, QR/download presentation, non-ticket and ended states, and the recovery/permission states shown here, together with the compatible [task-plan revision 1](tasks.md).

## Source Mapping and Outstanding Review

- A future `apps/web/src/features/registrations` module owns models, the injected read service, grouping/sorting and the wallet/detail UI. App composition supplies the deterministic fake; the feature must not import backend, worker or other feature internals.
- The app route composition needs `/tickets` and `/tickets/:id` entries, and the student header navigation needs the approved **My Tickets** destination. Neither exists in the current build.
- Route protection reuses the accepted `web-access` session, role guard and safe-return intent. This preview simulates those transitions; it does not test the real guard.
- The detail read must never expose another student's registration, and ticket payload/signature must stay out of URLs, logs and durable storage. This preview uses synthetic identifiers only.
- Implementation must replace the visual QR placeholder with a real encoder and verify the downloaded image. Integration additionally needs the recorded event-timezone and list-ordering mapping gaps resolved; see the spec's contract-gaps row.

Human approved the coherent spec/prototype/task bundle on 2026-12-06 and authorized `client-build`. This approval covers the wallet layout, status treatment, QR/download presentation, non-ticket and ended states, recovery/permission states and the compatible [task-plan revision 1](tasks.md). It does not certify implementation, technical verification, human MOCK acceptance or integration.
