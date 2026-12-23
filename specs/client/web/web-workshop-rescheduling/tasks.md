# Tasks: Workshop Rescheduling (`web-workshop-rescheduling`)

> **Capability:** `web-workshop-rescheduling`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [workshop-rescheduling.md](../../../../contracts/http/features/workshop-rescheduling.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-23; ready for implementation (`T1`–`T5`).

## Execution Order & Dependencies

```text
T1 (Client models, reschedule validation helper, service contract & HTTP adapter)
  └─> T2 (Bilingual EN/VI copy for reschedule dialog, validation & notifications)
        └─> T3 (RescheduleWorkshopDialog native <dialog> component + unit/component tests)
              └─> T4 (Wire Reschedule actions into List, Detail, Published Editor & AppRoutes)
                    └─> T5 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- The backend endpoint (`PATCH /api/v1/admin/workshops/{id}/reschedule`) is already implemented in `AdminWorkshopController.java` and matches the approved contract; no backend code changes are needed per `SPEC.md` `D-02` and `D-05`.
- `T3`–`T4` build directly in React + Tailwind CSS v4 under `apps/web/src/features/workshops/ui/admin/`, reusing existing shared primitives (`CloseButton`, `styles.ts`, `format.ts`, `toDateTimeLocalValue` / `fromDateTimeLocalValue`).
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Client Models, Reschedule Validation Helper, Service Contract & HTTP Adapter

- **Goal:** Extend `admin.ts`, `adminContract.ts`, and `adminWorkshopService.ts` with rescheduling types, validation, and HTTP call:
  - `RescheduleWorkshopInput`: `{ id: string; version: number; startsAt: string; endsAt: string }` (strictly no prohibited fields).
  - `RescheduleWorkshopResult`: `{ ok: true; workshop: AdminWorkshopDetail } | { ok: false; code: AdminWorkshopErrorCode; detail?: string; validationErrors?: string[] }`.
  - `validateRescheduleForm(input, now?)`: pure helper checking:
    - `startsAtLocal` required and valid timestamp
    - `startsAt` strictly in the future (`> now.getTime()`)
    - `endsAtLocal` required and valid timestamp
    - `endsAt` strictly after `startsAt`
    - new `[startsAt, endsAt]` differs from current `[startsAt, endsAt]` (same epoch minute check per `D-06`)
  - `AdminWorkshopService.reschedule(input)`: calls `PATCH /api/v1/admin/workshops/{id}/reschedule` sending strictly `{ version, startsAt, endsAt }`, checks `isValidUuid(id)`, maps `200` `WorkshopResponse` via `parseDetail`, and maps `401`/`403`/`404`/`409`/`422` (preserving `detail` and `validationErrors`)/`429`/network errors.
- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/workshops/model/admin.ts` (+ `admin.test.ts`)
  - `apps/web/src/features/workshops/services/adminContract.ts`
  - `apps/web/src/features/workshops/data/http/adminWorkshopService.ts` (+ `adminWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/index.ts` (export new component/types as needed)
- **Acceptance (`SPEC.md`):** `FR-004`, `FR-005`, `FR-007`, `FR-008`, `BR-003`–`BR-006`, `AC-002`, `AC-003`, `AC-004`, `AC-006`
- **Verification:** Unit tests for `validateRescheduleForm` (missing, invalid date, past start, `endsAt <= startsAt`, unchanged schedule, valid future schedule) and `reschedule` HTTP adapter (payload hygiene with no prohibited fields, `invalid-id`, `200`, `401`, `409`, `422` speaker/location collisions, `429`, offline).

### T2 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys for:
  - **Reschedule** button/row action label and tooltip
  - Dialog title, subtitle, current schedule label, timezone note (including browser-vs-workshop timezone hint)
  - Impact notice (async notification to registered participants; location/capacity/price/speakers unchanged)
  - Form field labels (`New start time`, `New end time`), submit/pending labels, and inline validation errors (required, invalid date, must be in future, end must be after start, schedule unchanged)
  - Server error states (`409` conflict, `422` generic/collision fallback, `429` rate limit, offline) and success toast
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-009`, `WOR-08`, `AC-007`
- **Verification:** JSON validity and key parity between `en.json` and `vi.json`; verified during component tests and `npm run verify`.

### T3 — `RescheduleWorkshopDialog` Component

- **Goal:** Build `RescheduleWorkshopDialog.tsx` using a native `<dialog>` with `CloseButton`, following the `PublishWorkshopDialog` pattern:
  - Shows workshop title, `location`, current `startsAt`–`endsAt` (with `timezone`), speaker count (when > 0), and the participant-notification impact notice (`D-02`).
  - Pre-fills **New start time** and **New end time** `<input type="datetime-local">` using `toDateTimeLocalValue` whenever a new target opens.
  - Shows a clear timezone helper line when workshop `timezone` is set, noting the browser local timezone used by the datetime inputs when it differs (`D-04`).
  - Client-side validation runs on submit via `validateRescheduleForm`; shows inline `fieldError` + `aria-invalid` without clearing user input.
  - Confirm calls `service.reschedule({ id, version, startsAt, endsAt })` converting via `fromDateTimeLocalValue`; disables controls while pending; closes and calls `onRescheduled(workshop)` on `200`.
  - On `422`: keeps dialog open with inputs intact, renders `detail` and `validationErrors` (`role="alert"`).
  - On `409`: keeps dialog open, shows conflict notice with **Reload latest** calling `service.get(id)` to refresh `version` and current schedule (and notifies `onReloaded`).
  - On `401`: closes dialog and invokes `onSessionExpired`.
  - On `429`/offline/unavailable: keeps dialog open with entered values and recoverable error message for retry.
- **Depends on:** `T1`, `T2`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/RescheduleWorkshopDialog.tsx` (+ `RescheduleWorkshopDialog.test.tsx`)
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-009`, `BR-002`–`BR-007`, `WOR-01`–`WOR-05`, `WOR-08`, `AC-002`–`AC-004`, `AC-006`, `AC-007`
- **Verification:** Component tests covering pre-fill, timezone note, inline validation (past start, end ≤ start, unchanged window), `200` submit with exact UTC payload, `422` speaker/location collision error rendering with inputs preserved, `409` **Reload latest**, `401` session expiry, and `429`/offline retry.

### T4 — Wire Reschedule Actions into List, Detail, Published Editor & AppRoutes

- **Goal:** Connect **Reschedule** exclusively on `PUBLISHED` workshops in all three entry points (`D-03`):
  1. `AdminWorkshopDetailPage.tsx`: add **Reschedule** button next to **Edit** for `PUBLISHED` workshops.
  2. `PublishedWorkshopEditorPage.tsx`: add **Reschedule** button in/beside the locked schedule section; render `RescheduleWorkshopDialog` directly so on `200` it updates only `workshop` (`startsAt`, `endsAt`, `updatedAt`, `version`) without discarding unsaved `title`/`description`/`coverImageUrl`/`capacity` edits (`WOR-07`, `AC-005`).
  3. `AdminWorkshopListPage.tsx`: add **Reschedule** icon action (`CalendarClock`) on `PUBLISHED` rows only.
  4. `AppRoutes.tsx`: manage `rescheduleWorkshopTarget` state for List and Detail routes, render `RescheduleWorkshopDialog`, increment `workshopReloadToken` and show success toast on `200` / reload.
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/PublishedWorkshopEditorPage.tsx` (+ `PublishedWorkshopEditorPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx` (+ `AdminWorkshopListPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`, `FR-006`, `WOR-06`, `WOR-07`, `AC-001`, `AC-005`
- **Verification:** Component tests confirming **Reschedule** renders only for `PUBLISHED` (hidden for `DRAFT`, `COMPLETED`, `CANCELED`) on List and Detail, and confirming `PublishedWorkshopEditorPage` preserves unsaved presentation edits after a successful reschedule.

### T5 — Verification, Quality Gates & Delivery Records

- **Goal:** Run formatting, lint, typecheck, unit/component tests, and production build; record verification results in `verification.md`; update `docs/client/web/feature-delivery.md` (keeping human acceptance separate until user confirms).
- **Depends on:** `T1`–`T4`
- **Commands:**
  - Web: `npm run format`, `npm run format:check`, `npm run verify` (lint + typecheck + vitest + build)
- **Manual / Target-Environment Checklist (after build):**
  - Open `/organizer/workshops` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
  - Verify **Reschedule** appears only on `PUBLISHED` workshops (not `DRAFT`/`COMPLETED`/`CANCELED`).
  - Test invalid inputs (past time, end ≤ start, unchanged window) → blocked client-side.
  - Test rescheduling a `PUBLISHED` workshop from Detail, List, and Published Editor → `200 OK`, updated schedule & `version`, success toast, and `PublishedWorkshopEditorPage` preserves unsaved edits.
  - Test collision (`422` speaker/location) if test data is available, and confirm dialog preserves inputs.
- **File Scope:**
  - `specs/client/web/web-workshop-rescheduling/verification.md`
  - `docs/client/web/feature-delivery.md`

---

## Verification Matrix

| Check Type                            | Scope                                                                                                                                                | Status                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Unit & Component Tests (`vitest`)     | `admin.ts`, `adminWorkshopService.ts`, `RescheduleWorkshopDialog`, `AdminWorkshopListPage`, `AdminWorkshopDetailPage`, `PublishedWorkshopEditorPage` | Pending (`T1`–`T4`)                 |
| Code Quality (`npm run verify`)       | ESLint + TypeScript `strict: true` + Vite production build                                                                                           | Pending (`T5`)                      |
| Format Check (`npm run format:check`) | Prettier formatting across `apps/web`                                                                                                                | Pending (`T5`)                      |
| Target-Env Live Integration           | Live `PATCH /api/v1/admin/workshops/{id}/reschedule` against local Spring Boot + PostgreSQL                                                          | Pending (`T5` / human verification) |
| Responsive / Theme / A11y Inspection  | 320/390/768/1440 px, Light & Dark, EN & VI, native `<dialog>` focus trap & keyboard navigation                                                       | Pending (`T5` / human verification) |
