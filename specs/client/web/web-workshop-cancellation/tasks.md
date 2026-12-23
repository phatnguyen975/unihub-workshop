# Tasks: Workshop Cancellation (`web-workshop-cancellation`)

> **Capability:** `web-workshop-cancellation`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [workshop-cancellation.md](../../../../contracts/http/features/workshop-cancellation.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-23; ready for implementation (`T1`–`T5`).

## Execution Order & Dependencies

```text
T1 (Client models, eligibility/reason helpers, service contract & HTTP adapter)
  └─> T2 (Bilingual EN/VI copy for cancel dialog, warnings, validation & errors)
        └─> T3 (CancelWorkshopDialog native <dialog> component + unit/component tests)
              └─> T4 (Wire Cancel workshop actions into List, Detail, Published Editor & AppRoutes)
                    └─> T5 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- The backend endpoint (`PATCH /api/v1/admin/workshops/{id}/cancel`) is already implemented in `AdminWorkshopController.java` and matches the approved contract; no backend code changes are required per `SPEC.md` `D-02` and `D-06`.
- `T3`–`T4` build directly in React + Tailwind CSS v4 under `apps/web/src/features/workshops/ui/admin/`, reusing existing shared primitives (`CloseButton`, `styles.ts`, `format.ts`).
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Client Models, Eligibility/Reason Helpers, Service Contract & HTTP Adapter

- **Goal:** Extend `admin.ts`, `adminContract.ts`, and `adminWorkshopService.ts` with cancellation types, pure validation/eligibility helpers, and the HTTP adapter method:
  - `MAX_CANCEL_REASON_LENGTH = 1000`.
  - `CancelWorkshopInput`: `{ id: string; version: number; reason?: string }` (strictly no prohibited fields).
  - `CancelWorkshopResult`: `{ ok: true; workshop: AdminWorkshopDetail } | { ok: false; code: AdminWorkshopErrorCode; detail?: string; validationErrors?: string[] }`.
  - `canCancelWorkshop(workshop, now?)`: pure helper returning `true` iff `status === "PUBLISHED"` and (`endsAt === null` or `Date.parse(endsAt) > now.getTime()`).
  - `isWorkshopInProgress(workshop, now?)`: pure helper returning `true` iff `status === "PUBLISHED"`, `startsAt` is valid and `<= now.getTime()`, and `endsAt` is valid and `> now.getTime()`.
  - `validateCancelReason(raw)`: pure helper trimming `raw`; returns `{ valid: true, reason: string | undefined }` (blank treated as `undefined`) or `{ valid: false, error: "max-length" }` when trimmed length `> 1000`.
  - `AdminWorkshopService.cancel(input)`: calls `PATCH /api/v1/admin/workshops/{id}/cancel` sending strictly `{ version }` (when `reason` is absent/blank) or `{ version, reason }`, checks `isValidUuid(id)`, maps `200` `WorkshopResponse` via `parseDetail` (including `canceledAt`), and maps `401`/`403`/`404`/`409`/`422` (preserving `detail` and `validationErrors`)/`429`/network errors.
- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/workshops/model/admin.ts` (+ `admin.test.ts`)
  - `apps/web/src/features/workshops/services/adminContract.ts`
  - `apps/web/src/features/workshops/data/http/adminWorkshopService.ts` (+ `adminWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/index.ts` (export new component/types as needed)
- **Acceptance (`SPEC.md`):** `FR-002`, `FR-005`, `FR-006`, `FR-008`, `FR-009`, `BR-002`–`BR-006`, `AC-001`, `AC-003`, `AC-004`, `AC-005`, `AC-007`
- **Verification:** Unit tests for `canCancelWorkshop` (`DRAFT`, `COMPLETED`, `CANCELED`, future `PUBLISHED`, in-progress `PUBLISHED`, concluded `PUBLISHED`, null `endsAt`), `isWorkshopInProgress`, `validateCancelReason` (empty, whitespace-only, valid trimmed, 1000 chars, 1001 chars), and `cancel` HTTP adapter (payload hygiene with no prohibited fields, blank reason omitted, `invalid-id`, `200` with `canceledAt`, `401`, `409`, `422` with `validationErrors`, `429`, offline).

### T2 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys for:
  - **Cancel workshop** button/row action label and concluded-workshop disabled tooltip/note
  - Dialog title, subtitle, schedule/location labels, in-progress warning note
  - Irreversible-impact notice (permanent `CANCELED`, removed from catalog/search, async participant notifications — explicitly **no** automatic refund claim)
  - Optional `reason` textarea label, placeholder, helper note (sent in notifications only, not saved on workshop record), live character counter, and `max-length` inline error
  - Submit/pending labels (`Confirm cancellation`, `Canceling…`)
  - Server error states (`409` conflict, non-cancelable reloaded state, `422` fallback, `429` rate limit, offline) and success toast
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-010`, `WOC-10`, `AC-008`
- **Verification:** JSON validity and key parity between `en.json` and `vi.json`; verified during component tests and `npm run verify`.

### T3 — `CancelWorkshopDialog` Component

- **Goal:** Build `CancelWorkshopDialog.tsx` using a native `<dialog>` with `CloseButton`, following the `RescheduleWorkshopDialog` and `DeleteDraftDialog` composition:
  - Shows workshop `title`, `location` (if present), current schedule (`startsAt`–`endsAt` with `timezone`), and the destructive irreversible-impact notice (`D-02`).
  - Shows a brief in-progress warning banner when `isWorkshopInProgress` is `true` (`WOC-02`).
  - Renders optional **Cancellation reason** `<textarea>` with live trimmed character counter (`n / 1000`), helper note clarifying it is not saved in the workshop record, and inline `fieldError` + `aria-invalid` when trimmed length `> 1000` (`D-05`).
  - Submit calls `service.cancel({ id, version, reason })`; disables controls while pending; closes and calls `onCanceled(workshop)` on `200`.
  - On `422`: keeps dialog open with `reason` intact; renders `detail` and `validationErrors` (`role="alert"`).
  - On `409`: keeps dialog open; shows conflict notice with **Reload latest** calling `service.get(id)` to refresh `version`, schedule, and eligibility (if reloaded status is no longer `PUBLISHED` or workshop already concluded, clearly display the ineligible state and disable **Confirm cancellation**; invoke `onReloaded`).
  - On `401`: closes dialog and invokes `onSessionExpired`.
  - On `429`/offline/unavailable: keeps dialog open with `reason` intact and recoverable error message for retry.
- **Depends on:** `T1`, `T2`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/CancelWorkshopDialog.tsx` (+ `CancelWorkshopDialog.test.tsx`)
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-003`–`FR-010`, `BR-002`–`BR-008`, `WOC-01`, `WOC-02`, `WOC-04`–`WOC-07`, `WOC-10`, `AC-002`–`AC-005`, `AC-007`, `AC-008`
- **Verification:** Component tests covering impact notice (no auto-refund claim), in-progress warning, live counter & `> 1000` validation preserving input, `200` submit with and without reason, `422` rendering with `reason` preserved, `409` **Reload latest** (both still-eligible and became-ineligible reload cases), `401` session expiry, and `429`/offline retry.

### T4 — Wire Cancel Actions into List, Detail, Published Editor & AppRoutes

- **Goal:** Connect **Cancel workshop** exclusively on `PUBLISHED` workshops in all three entry points (`D-03`, `D-04`):
  1. `AdminWorkshopDetailPage.tsx`: add **Cancel workshop** button (`btnDanger` or danger-outline) next to **Reschedule** / **Edit** for `PUBLISHED` workshops; disabled with explanatory `title`/note when `endsAt <= now()`.
  2. `PublishedWorkshopEditorPage.tsx`: add **Cancel workshop** button in the header action area for `PUBLISHED` workshops (disabled with explanatory `title`/note when `endsAt <= now()`); render `CancelWorkshopDialog` directly so on `200` it calls `onCanceled(workshop)` which navigates to `/organizer/workshops/:id` (`WOC-09`, `AC-006`).
  3. `AdminWorkshopListPage.tsx`: add **Cancel workshop** danger icon action (`Ban` or `XCircle` from `lucide-react`) on `PUBLISHED` rows only; disabled with explanatory tooltip/aria when `endsAt <= now()`.
  4. `AppRoutes.tsx`: manage `cancelWorkshopTarget` state for List and Detail routes, render `CancelWorkshopDialog`, increment `workshopReloadToken` and show success toast on `200` / reload, and pass `onCanceled` navigation for `PublishedWorkshopEditorPage`.
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/PublishedWorkshopEditorPage.tsx` (+ `PublishedWorkshopEditorPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx` (+ `AdminWorkshopListPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`, `FR-002`, `FR-007`, `WOC-03`, `WOC-08`, `WOC-09`, `AC-001`, `AC-006`
- **Verification:** Component tests confirming **Cancel workshop** renders only for `PUBLISHED` (hidden for `DRAFT`/`COMPLETED`/`CANCELED`), is disabled when `endsAt <= now()`, remains enabled when in progress (`startsAt <= now() < endsAt`), and invokes `onCanceled` from `PublishedWorkshopEditorPage`.

### T5 — Verification, Quality Gates & Delivery Records

- **Goal:** Run formatting, lint, typecheck, unit/component tests, and production build; record verification results in `verification.md`; update `docs/client/web/feature-delivery.md` (keeping human acceptance separate until user confirms).
- **Depends on:** `T1`–`T4`
- **Commands:**
  - Web: `npm run format`, `npm run format:check`, `npm run verify` (lint + typecheck + vitest + build)
- **Manual / Target-Environment Checklist (after build):**
  - Open `/organizer/workshops` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
  - Verify **Cancel workshop** appears only on `PUBLISHED` workshops (hidden on `DRAFT`/`COMPLETED`/`CANCELED`).
  - Verify concluded `PUBLISHED` workshop (`endsAt <= now()`) has **Cancel workshop** disabled with clear explanation.
  - Test canceling a `PUBLISHED` workshop from Detail, List, and Published Editor (with and without `reason`) → `200 OK`, status becomes `CANCELED`, Detail shows `canceledAt`, mutation buttons disappear, and Editor navigates to `/organizer/workshops/:id`.
  - Test `reason` > 1000 chars → blocked client-side preserving input.
  - Verify keyboard focus trap, Escape dismiss, zero horizontal overflow, and Light/Dark contrast.
- **File Scope:**
  - `specs/client/web/web-workshop-cancellation/verification.md`
  - `docs/client/web/feature-delivery.md`

---

## Verification Matrix

| Check Type                            | Scope                                                                                                                                            | Status                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| Unit & Component Tests (`vitest`)     | `admin.ts`, `adminWorkshopService.ts`, `CancelWorkshopDialog`, `AdminWorkshopListPage`, `AdminWorkshopDetailPage`, `PublishedWorkshopEditorPage` | Pending (`T1`–`T4`)                 |
| Code Quality (`npm run verify`)       | ESLint + TypeScript `strict: true` + Vite production build                                                                                       | Pending (`T5`)                      |
| Format Check (`npm run format:check`) | Prettier formatting across `apps/web`                                                                                                            | Pending (`T5`)                      |
| Target-Env Live Integration           | Live `PATCH /api/v1/admin/workshops/{id}/cancel` against local Spring Boot + PostgreSQL                                                          | Pending (`T5` / human verification) |
| Responsive / Theme / A11y Inspection  | 320/390/768/1440 px, Light & Dark, EN & VI, native `<dialog>` focus trap & keyboard navigation                                                   | Pending (`T5` / human verification) |
