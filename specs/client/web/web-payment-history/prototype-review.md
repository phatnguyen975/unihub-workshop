# Prototype Review: Payment History and Status

> **Platform / Mode:** Web / `MOCK`  
> **Prototype:** revision 1, `APPROVED`  
> **Spec:** [Revision 1](SPEC.md), approved  
> **Baseline:** Web experience/inventory revision 1, [UI baseline revision 6 and Access addendum](../../../../docs/client/web/ui-design.md#approved-scoped-exceptions-and-dependent-artifacts)  
> **Review / Approval:** Human approved `prototype/` + `prototype-review.md` revision 1 for Web / `MOCK` on 2026-12-08. Compatible `tasks.md` and coherent bundle approval remain pending before `client-build`.

## Artifact Scope

This plain HTML/CSS/JavaScript prototype demonstrates the student **Payment History and Status** capability (`WS-10`) for journey `WJ-03`: the student payment list (`#/payments`), status filtering (`All`, `PENDING`, `COMPLETED`, `FAILED`, `REFUNDED`), cursor continuation (`Load more`), payment detail (`#/payments/:id`) with linked registration/workshop navigation, role guard, session recovery, and loading/empty/error/rate-limited/offline states.

The prototype is aligned with the actual React shell and wallet styling (`apps/web/src/app/styles/global.css` and `apps/web/src/app/layouts/Shell.tsx`):

- Reuses the exact semantic CSS tokens (`--brand`, `--accent`, `--ink`, `--muted`, `--surface`, `--canvas`, `--line`, `--tint`, `--success`, `--danger`) in both light and dark themes.
- Keeps the student header navigation to **Discover** and **My Tickets** (`WEB-UI-002`), placing **Payment History** in the Account dropdown and contextual **My Tickets** link.
- Uses the `.payment-card` / `.payment-detail-card` / `.payment-state-panel` / `.payment-status-*` structure adapted directly from `.wallet-card` / `.wallet-detail-card` / `.wallet-state-panel` / `.wallet-status-*` in `global.css`, adding the `REFUNDED` status badge style.

## Preview Setup

From the repository root, run:

```powershell
python -m http.server 4185 --bind 127.0.0.1 --directory specs/client/web/web-payment-history/prototype
```

Open <http://127.0.0.1:4185/>. Scenario, role, and reset controls sit in the external review bar above the product header. Page size is `3` so pagination and **Load more** are immediately observable.

| Control | Effect |
| --- | --- |
| Service scenario | Selects `happy`, `empty`, `empty-filtered`, `slow`, `error`, `rate-limited`, `offline`, `continuation-fail`, `session-expired`, or `missing`. |
| Role | Switches between `STUDENT`, `ORGANIZER`, and `STAFF` (non-students see the student-only access guard). |
| Reset | Restores English, light theme, `STUDENT` role, `happy` scenario, `All` filter, and `#/payments`. |

Fixture data is in [`prototype/fixtures/scenarios.json`](prototype/fixtures/scenarios.json). Interactions and state transitions are in [`prototype/app.js`](prototype/app.js); styles and tokens are in [`prototype/styles.css`](prototype/styles.css).

## Scenario Coverage

| Journey / State | Setup | Interaction | Expected Outcome | Viewport |
| --- | --- | --- | --- | --- |
| PH-01 / AC-001 | `happy`, `STUDENT` | Open `#/payments` | 3 newest-first cards render with workshop title, masked ref (`••••xxxx` / `••••`), `Intl` amount/currency, status badge, timestamps, and **Load more**. | 1440, 390 |
| PH-02 / AC-002 | `happy` | Click `Completed` filter | Resets cursor and shows only `COMPLETED` payments. | 1440, 390 |
| PH-03 / AC-003 | `empty` | Switch to `empty` | Shows "No payments yet" with **Discover workshops** and **Go to My Tickets**. | 1440 |
| PH-04 / AC-002 | `empty-filtered` | Filter by `REFUNDED` | Shows "No matching payments" with **Show all payments**. | 1440 |
| PH-05, PH-06 / AC-005 | `happy` | Open payment card → detail → Back | Shows workshop title, amount, status + non-mutating explanation, masked ref, timestamps, registration status, **View registration**, **View workshop**, and **Back to Payment History** preserving filter. | 1440 |
| PH-07 / AC-004 | `happy`, `continuation-fail` | Click **Load more** | `happy` appends page 2 (6 cards total); `continuation-fail` keeps page 1 and shows inline retry. | 1440 |
| PH-08 / AC-006 | `missing` | Open unknown/foreign UUID | Shows "Payment unavailable" with **Back to Payment History**, revealing no foreign data. | 1440 |
| PH-09 / AC-007 | `error`, `rate-limited`, `offline`, `slow` | Trigger each scenario | Shows recoverable state panel with **Try again**; `slow` ignores stale responses. | 1440 |
| PH-10 / AC-008 | `session-expired` | Click **Sign in again** | Simulates re-auth and returns to `#/payments`. | 1440 |
| PH-11 / AC-008 | `ORGANIZER` / `STAFF` | Switch role | Shows "Student access only" without payment data. | 1440 |
| PH-12 / AC-009 | `happy`, VI + dark | Toggle theme & `VN`, resize 390/320 | Localized labels, `Intl` currency formatting from response `currency`, dark contrast, zero horizontal page overflow. | 390, 320 |

## Visual and Interaction Evidence

On 2026-12-08, the preview was served on `127.0.0.1:4185` and verified with Playwright ([`prototype/review-checks.js`](prototype/review-checks.js)):

- Verified initial 3-card pagination, **Load more** append (6 cards), `COMPLETED` filter, detail navigation and filter persistence on Back, `error` / `empty` / `session-expired` / `missing` scenarios, `ORGANIZER` role guard, and zero horizontal overflow at `390×844` and `320×720` in Vietnamese + Dark mode.
- Zero console errors and zero page errors.
- Inspected screenshots at `1440×900` (list & detail, Light) and `390×844` (VI, Dark) in temporary OS storage.

Not verified here: real screen-reader output and browser 200% zoom (tracked for implementation verification).

## Findings and Revisions

| ID | Finding | Resolution |
| --- | --- | --- |
| F-01 | At `390px` in Vietnamese, header nav labels (`Khám phá`, `Vé của tôi`) wrapped awkwardly and touched the theme icon. | Tuned mobile header logo width (`96px`), nav spacing, `white-space: nowrap`, and `32×32px` icon controls under `651px` (matching the React access shell addendum); re-verified `390px` screenshot with clean spacing and zero overflow. |
| F-02 | Fixture payments mixed `VND` and `USD` in the same list, looking inconsistent with existing `apps/web` `VND` workshop/registration fixtures. | Unified fixture `currency` to `VND` (matching `apps/web/src/features/registrations/data/mock/fixtures.ts` and `WorkshopDiscovery.tsx`) and aligned `formatMoney` to `Intl.NumberFormat(locale, { style: "currency", currency })` using the response `currency` field. |

## Source Mapping for `client-build`

- `apps/web/src/features/payments/` will own `model/` (`PaymentRecord`, `PaymentStatus`, `PaymentListQuery`, filter/masking/pagination helpers), `services/contract.ts`, `data/mock/` (deterministic resettable `PaymentService` fake), and `ui/` (`PaymentHistory.tsx`, `PaymentDetail.tsx`).
- `apps/web/src/features/identity/model/access.ts` needs `/payments` and `/payments/:uuid` added to `requiredRole` and `safeDestination`.
- `apps/web/src/app/layouts/Shell.tsx` needs the **Payment History** link in the student Account dropdown; `TicketWallet.tsx` / `TicketDetail.tsx` can include contextual navigation to `/payments`.
- `apps/web/src/app/routes/AppRoutes.tsx` will wire `/payments` and `/payments/:id`, plus `DEV`-only scenario controls in `ReviewTools.tsx`.
