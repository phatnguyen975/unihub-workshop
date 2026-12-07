# Task Plan: Payment History and Status

> **Capability:** `web-payment-history`  
> **Platform/mode:** Web / `MOCK`  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec/prototype/UI revisions:** `SPEC.md` rev 1 (approved), `prototype/` + `prototype-review.md` rev 1 (approved), experience/inventory rev 1, UI baseline rev 6 with React access shell addendum  
> **Approval:** Human approved `tasks.md` rev 1 and the coherent Web / `MOCK` bundle (`SPEC.md` rev 1, `prototype-review.md` rev 1, `tasks.md` rev 1) on 2026-12-08 and authorized `client-build`.

## Dependency Order

### Consumed Prerequisite Outputs

| Producer Capability | Required Output                                                                                                   | Approved Compatible Revision                                                                      | Availability / Verification Evidence |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `web-access`        | Session restoration, `STUDENT` role guard, `safeDestination` allowlist, `?next=` login return, account menu shell | `SPEC.md` rev 1, `prototype-review.md` rev 2, `tasks.md` rev 1, accepted `72d1160`                | `DONE` / `VERIFIED`                  |
| `web-ticket-wallet` | `/tickets` and `/tickets/:id` routes, registration status vocabulary, `WALLET_FIXTURES` coordination              | `SPEC.md` rev 1, `prototype-review.md` rev 1, `tasks.md` rev 1, accepted `feat/web-ticket-wallet` | `DONE` / `VERIFIED`                  |

### Source Ownership

- **`apps/web/src/features/payments/`** (new cohesive feature module): owns `model/` (types, sorting, filtering, UUID validation, masking, view cache), `services/contract.ts`, `data/mock/` (deterministic resettable `PaymentService` fake), `ui/` (`PaymentHistory.tsx`, `PaymentDetail.tsx`), and `index.ts`.
- **`apps/web/src/features/identity/model/access.ts`**: extends `requiredRole` and `safeDestination` to include `/payments` and `/payments/:uuid` for `STUDENT`.
- **`apps/web/src/app/`**: `routes/AppRoutes.tsx` wires `/payments` and `/payments/:id` plus logout cache cleanup; `layouts/Shell.tsx` adds **Payment History** to the student Account dropdown; `review/ReviewTools.tsx` adds `DEV`-only payment-history scenario controls; `styles/global.css` adds `.payment-*` mobile-first styles.
- **`apps/web/src/features/registrations/ui/`**: `TicketWallet.tsx` / `TicketDetail.tsx` add a contextual **Payment History** link.

### Executable Task Order

`PH-T01` → `PH-T02` → `PH-T03` → `PH-T04` → `PH-T05`

## Vertical Slices

- [ ] **PH-T01: Payments domain model, service contract & deterministic mock service**
  - **Depends on:** None (consumes `web-access` & `web-ticket-wallet` baseline)
  - **File scope:** `apps/web/src/features/payments/{model/payment.ts,model/payment.test.ts,model/paymentCache.ts,services/contract.ts,data/mock/fixtures.ts,data/mock/paymentService.ts,data/mock/paymentService.test.ts,data/mock/index.ts,index.ts}`
  - **Acceptance:**
    - `PaymentStatus`, `PaymentRecord`, `PaymentListQuery`, `PaymentListResult`, `PaymentDetailResult`, and `PaymentService` are strictly typed (`strict: true`, discriminated unions, no `any`).
    - Pure helpers enforce newest-first ordering (`createdAt` desc, `paymentId` tie-breaker), UUID validation, `providerReferenceMasked` formatting (at most last 4 chars or `••••`), and cache clearing.
    - Mock `PaymentService` supports `happy` (7 records, `VND`), `empty`, `empty-filtered`, `slow`, `error`, `rate-limited`, `offline`, `continuation-fail`, `session-expired`, and `missing`/foreign IDs returning identical `not-found` outcomes.
  - **Test-first:** Write unit tests in `payment.test.ts` and `paymentService.test.ts` before implementing helpers and mock service.
  - **Verification:** `npm run test -- src/features/payments` and `npm run typecheck` from `apps/web/`.

- [ ] **PH-T02: Student Payment History list, status filter & continuation UI**
  - **Depends on:** `PH-T01`
  - **File scope:** `apps/web/src/features/payments/ui/{PaymentHistory.tsx,PaymentHistory.test.tsx}`, `apps/web/src/shared/ui/{en.json,vi.json}`, `apps/web/src/app/styles/global.css`
  - **Acceptance:**
    - Renders newest-first payment cards with workshop title, `Intl`-formatted amount/currency from response `currency`, status badge, masked ref, `statusOccurredAt`, and `createdAt`.
    - Status filter (`All`, `PENDING`, `COMPLETED`, `FAILED`, `REFUNDED`) syncs `?status=` query param, resets cursor, and handles invalid `?status=` safely.
    - **Load more** appends without duplicates; continuation failure preserves loaded items and offers **Retry**.
    - Empty (all / filtered), loading, error, rate-limited, offline, and session-expired states match `SPEC.md` and `prototype/` in EN/VI and Light/Dark.
  - **Test-first:** Write component tests in `PaymentHistory.test.tsx` covering initial load, filter reset, Load more + continuation failure, empty states, retry, stale-response guard, and session-expiry callback.
  - **Verification:** `npm run test -- src/features/payments/ui/PaymentHistory.test.tsx`, `npm run lint`, `npm run typecheck`.

- [ ] **PH-T03: Student Payment Detail UI & non-mutating status explanations**
  - **Depends on:** `PH-T01`, `PH-T02`
  - **File scope:** `apps/web/src/features/payments/ui/{PaymentDetail.tsx,PaymentDetail.test.tsx}`
  - **Acceptance:**
    - Displays workshop title (with link to `/workshops/:slug` when present), `Intl` amount/currency, status badge + plain-language non-mutating explanation, masked ref, `statusOccurredAt`, `createdAt`, `updatedAt`, linked registration status + **View registration** (`/tickets/:registrationId`), and **Back to Payment History** (preserving filter/loaded items via `paymentCache`).
    - Malformed UUID, unknown ID, or foreign ID renders the same unavailable panel without leaking existence.
    - Stale/out-of-order responses never overwrite the active detail view.
  - **Test-first:** Write component tests in `PaymentDetail.test.tsx` covering all 4 statuses, invalid/unknown/foreign IDs, retry, stale response, and session-expiry callback.
  - **Verification:** `npm run test -- src/features/payments/ui/PaymentDetail.test.tsx`, `npm run lint`, `npm run typecheck`.

- [ ] **PH-T04: App routing, role guards, navigation & DEV review tools**
  - **Depends on:** `PH-T02`, `PH-T03`
  - **File scope:** `apps/web/src/features/identity/model/access.ts`, `apps/web/src/app/routes/AppRoutes.tsx`, `apps/web/src/app/layouts/Shell.tsx`, `apps/web/src/app/review/ReviewTools.tsx`, `apps/web/src/features/registrations/ui/{TicketWallet.tsx,TicketDetail.tsx}`
  - **Acceptance:**
    - `/payments` and `/payments/:id` wired in `AppRoutes.tsx` with `STUDENT` role guard and `?next=` return intent in `access.ts` (non-students see access-denied; anonymous redirects to `/login?next=...`).
    - Logout / identity change clears `paymentCache`.
    - **Payment History** link added to student Account dropdown (`Shell.tsx`) and contextual link in `TicketWallet.tsx` / `TicketDetail.tsx` (header nav remains **Discover** & **My Tickets** per `WEB-UI-002`).
    - `DEV`-only `ReviewTools.tsx` exposes payment-history scenario selector outside product UI.
  - **Test-first:** Add/update unit tests for `requiredRole` / `safeDestination` on `/payments` and `/payments/:id`.
  - **Verification:** `npm run verify` from `apps/web/` (lint + boundary check + typecheck + Vitest + production build).

- [ ] **PH-T05: Cross-capability E2E browser, accessibility, responsive & visual verification**
  - **Depends on:** `PH-T04`
  - **File scope:** `apps/web/tests/journeys/payment-history.spec.ts`
  - **Acceptance:**
    - Playwright E2E verifies student login → `/payments` → filter → **Load more** → `/payments/:id` → **View registration** (`/tickets/:id`) → back, plus empty/error/offline/session-expired, `ORGANIZER` role denial, EN/VI + Light/Dark, axe accessibility scan, and zero horizontal overflow at `1440×900`, `768×900`, `390×844`, and `320×720`.
    - Screenshots at narrow and wide viewports inspected.
  - **Test-first:** Author `payment-history.spec.ts` against `SPEC.md` `AC-001`–`AC-010`.
  - **Verification:** `npm run format:check`, `npm run verify`, `npm run verify:all` from `apps/web/`.

## Verification Matrix

| Requirement / Scenario                                   | Unit / Component                                                                                           | Browser / E2E                                                                            | Human                                        | Pending Prerequisites |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------- |
| `AC-001`, `AC-002`, `AC-004` (`PH-01`–`PH-04`, `PH-07`)  | `payment.test.ts`, `paymentService.test.ts`, `PaymentHistory.test.tsx` (Required)                          | `payment-history.spec.ts` (Required)                                                     | Visual layout & copy review                  | None                  |
| `AC-003`, `AC-005`, `AC-006` (`PH-05`, `PH-06`, `PH-08`) | `PaymentHistory.test.tsx`, `PaymentDetail.test.tsx` (Required)                                             | `payment-history.spec.ts` (Required)                                                     | Status explanation clarity                   | None                  |
| `AC-007`, `AC-008` (`PH-09`–`PH-11`)                     | `paymentService.test.ts`, `PaymentHistory.test.tsx`, `PaymentDetail.test.tsx`, `access.test.ts` (Required) | `payment-history.spec.ts` (Required)                                                     | None                                         | None                  |
| `AC-009`, `AC-010` (`PH-12`)                             | Production `npm run build` (Required)                                                                      | `payment-history.spec.ts` + axe + 320/390/768/1440 px + screenshot inspection (Required) | Real browser 200% zoom & screen-reader check | None                  |

## Risks, Exclusions and Approval-Sensitive Changes

- **Integration mapping gap:** `contracts/http/features/payment-history-and-status.md` returns `registration.workshopId` without `workshopTitle` or `workshopSlug`. `MOCK` includes them on `PaymentRecord`; `client-integrate` will map/resolve workshop display metadata in the HTTP adapter/composition.
- **Exclusions:** Organizer `/admin/payments*` & `/summary`, finance administration, refund actions, payment capture (`web-paid-registration`), cancellation (`web-registration-cancellation`), live HTTP integration (`client-integrate`), and SSE updates.
- **Approval-sensitive changes:** Any change to student-only scope, entry-point placement (`WEB-UI-002`), read-only/non-mutating status rules, or `SPEC.md` acceptance criteria requires an amendment before dependent implementation.
