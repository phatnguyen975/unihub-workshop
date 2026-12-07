# Prototype Review: Paid Workshop Registration

> **Capability:** `web-paid-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Prototype Revision:** 1  
> **Compatible Spec:** `SPEC.md` revision 1 (approved 2026-12-07)  
> **UI Baseline:** `docs/client/web/ui-design.md` revision 6  
> **Status:** `APPROVED` — human approved this prototype review and the `prototype/` revision 1 as part of the coherent `web-paid-registration` Web / `MOCK` bundle on 2026-12-07, together with the spec and task plan; `client-build` authorization follows the approved `tasks.md`.

## Preview Command and Reset

Serve the prototype directory over local HTTP (do not use `file://`):

```powershell
cd specs/client/web/web-paid-registration/prototype
python -m http.server 4186 --bind 127.0.0.1
```

Open `http://127.0.0.1:4186/`. The top **Prototype** bar sits outside product UI (`WEB-UI-011`) and provides:

- **Workshop** — paid `ai-lab` / `design-clinic`, free `design-sprint`, full `career-studio`.
- **Role** — `STUDENT`, `VISITOR`, `ORGANIZER`, `STAFF`.
- **Payment scenario** — sixteen deterministic scenarios (default `paid-happy`).
- **EN / VI**, **Theme: Light/Dark**, **Reset**, and the live `Idempotency-Key` + attempt indicator.

**Reset** restores `ai-lab`, `STUDENT`, `paid-happy`, English, light theme, no active registration, and clears the dialog/ticket state.

## Design and Code Alignment

The prototype mirrors the shipped web patterns so implementation can follow it directly:

- Same app shell (header, Discover / My Tickets navigation, account avatar) and the same detail layout as `WorkshopDiscovery.tsx`: poster, title, About, Speakers, and a right-hand registration sidebar with price, time, location, seats and CTA.
- Reuses the existing semantic tokens from `apps/web/src/app/styles/global.css` (brand, tint, success, danger, warning) and the accepted `btn`, `status-chip`, `notice`, `panel`, `dialog`, and `CloseButton` visual language.
- The paid dialog follows the approved connected **Reserve → Pay → Ticket** progress indicator with accessible current-step state, no numeric labels and no checkmarks (`WEB-UI-008`).
- The Pay step shows the order summary plus **Pay {amount}** only; no card fields are rendered and provider outcomes are selected only in the review toolbar (`WEB-UI-011`).
- Fixtures reuse the real workshop data (`ai-lab` 120,000 VND / 12 seats, `design-clinic`, `design-sprint`, `career-studio`) and the stable `ws-*` workshop identifiers used by wallet fixtures.
- Payment handle/secret never appears in product UI, storage, URLs or logs; the prototype keeps only an in-memory synthetic reservation id.

## Covered Scenarios

| State | How to reach it | Expected outcome |
| ----- | --------------- | ---------------- |
| `S01` | Role `VISITOR`, paid workshop with seats | Fee + **Sign in to continue** link |
| `S02` | Role `STUDENT`, paid workshop, no registration | Seats + **Reserve a seat** |
| `S03` | Scenario `existing-pending` | Pending chip + **Continue payment**; dialog opens on Pay |
| `S04` | Scenario `existing-confirmed` | Confirmed chip + **View ticket** → ticket page |
| `S05` | Role `ORGANIZER`/`STAFF`, full `career-studio`, or free workshop | No paid action; role/free/full notice |
| `S06` | **Reserve a seat** | Reserve dialog: title, date/time + timezone, location, amount, progress Reserve current, Cancel/Reserve seat |
| `S07` | Scenario `paid-slow` (1200 ms), activate **Reserve seat** twice | Busy state, duplicate clicks ignored, Escape/Close disabled |
| `S08` | Reservation succeeds | Pay step: reservation id, locked amount, expiry notice, Reserve complete/Pay current, Pay only |
| `S09` | Activate **Pay** | Busy state, repeated activation does not start a second attempt |
| `S10` | Scenario `payment-pending` | Processing/waiting state, **Check status**, no ticket; status stays pending |
| `S11` | Scenario `paid-happy` (default) | Success view, Ticket current, **View ticket** persists a CONFIRMED ticket + QR |
| `S12` | Scenario `payment-failed` | Failure alert, no ticket, **Try again** (new key) + Close |
| `S13` | Scenario `payment-timeout` then **Check status** | Expiry message, no ticket, **Try again** |
| `S14` | `capacity-full`, `already-registered`, `schedule-overlap`, `in-flight`, `rate-limited`, `unavailable`, `offline` | Inline localized alert and next action; transient retries reuse the same key |
| `S15` | Scenario `session-expired` at reservation | Session-expired prompt + **Sign in again** returning to the workshop |
| `S16` | Locale, theme, keyboard and viewport controls | EN/VI copy, dark theme, focus restoration, no horizontal overflow |

### Scenario catalogue

`paid-happy`, `paid-slow`, `payment-failed`, `payment-pending`, `payment-pending-then-confirmed`, `payment-timeout`, `capacity-full`, `already-registered`, `existing-pending`, `existing-confirmed`, `schedule-overlap`, `in-flight`, `rate-limited`, `unavailable`, `offline`, `session-expired`.

Determinism: reservation delay 550 ms (`paid-slow` 1200 ms), payment delay 900 ms, status check 750 ms. Mock seats decrement on reservation, restore on failed/expired payment, and the confirmed ticket is added to the in-memory wallet store.

## Evidence (checks actually run)

Playwright (Chromium, installed local browser) against `http://127.0.0.1:4186/`:

- **Journey coverage:** happy path (Reserve → Pay → Ticket), pending stays pending, pending-then-confirmed, timeout → expired, failed → Try again, in-flight/rate-limited/unavailable/offline retry, already-registered, existing pending/confirmed, session expired, visitor/organizer/staff, free and full workshops. All assertions passed.
- **Idempotency behaviour:** transient retry reused the identical `Idempotency-Key`; **Try again** produced a new key and incremented the attempt. Verified by reading the live indicator.
- **Duplicate-submit guard:** Escape and Close are disabled during the `paid-slow` reservation; repeated clicks do not issue a second request.
- **Focus/keyboard:** opening from the trigger focuses the primary dialog action; Escape closes and restores focus to the sidebar CTA; Escape is ignored while busy.
- **Responsive:** page overflow `0` and dialog overflow `0` at 320, 390, 768 and 1440 px.
- **Accessibility:** axe-core scans of the detail page, Reserve dialog, Pay dialog and confirmed dialog reported **0 violations**. One initial violation (brand link accessible-name mismatch) was fixed by using the visible name.
- **Console:** no console errors or page errors across all runs.

Screenshots inspected during review (disposable temp directory, not committed): detail at 390/1440, Reserve/Pay/Processing/Confirmed/Failed/Timeout dialogs, ticket page, Vietnamese dark dialog, existing registration states, and 320/390/768/1440 layouts. All showed readable contrast, intact progress states, no clipped labels and no page-level horizontal scroll.

## Known Limitations

- Simulated payment only; no provider, card capture, charge, webhook or real confirmation. Ticket QR is synthetic.
- Screenshots and automation scripts were disposable local evidence; no committed screenshot baseline is claimed.
- Human visual review and bundle approval are still pending; this prototype does not certify implementation.

## Revision History

- **Revision 1 (2026-12-07):** Initial prototype for all `S01`–`S16` states with sixteen deterministic scenarios, EN/VI, light/dark, responsive and keyboard coverage. Human-approved the same day as part of the coherent `web-paid-registration` Web / `MOCK` bundle.
