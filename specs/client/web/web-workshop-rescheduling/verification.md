# Verification: Workshop Rescheduling (`web-workshop-rescheduling`)

> **Capability:** `web-workshop-rescheduling`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) revision 1 (`APPROVED`)  
> **Branch:** `feat/web-workshop-rescheduling`  
> **Verification Status:** `ACCEPTED` (acceptance revision 1 on 2026-12-23)

## Automated Checks (2026-12-23)

All commands executed from `apps/web/`:

| Command | Result | Details |
| --- | --- | --- |
| `npm run format:check` | PASS | Prettier clean across `apps/web`. |
| `npm run lint` | PASS | 0 errors (1 pre-existing warning in `ProvisionMemberDialog.tsx`). |
| `npm run typecheck` | PASS | `tsc -b` passed cleanly with `strict: true`. |
| `npm test` | PASS | **63 test files / 423 tests passed**, including `validateRescheduleForm`, `adminWorkshopService.reschedule`, and `RescheduleWorkshopDialog`. |
| `npm run build` | PASS | Production Vite bundle built cleanly (`dist/`). |

## Refactor Summary

- Refactored `RescheduleWorkshopDialog.tsx` to derive initial input values from `activeTarget` using `startsAtDraft` / `endsAtDraft` instead of calling `setState` inside `useEffect`, satisfying `react-hooks/set-state-in-effect` and avoiding cascading renders.
- Updated `AdminWorkshopDetailPage`, `AdminWorkshopListPage`, `DeleteDraftDialog`, `PublishedWorkshopEditorPage`, `PublishWorkshopDialog`, and `WorkshopDraftEditorPage` test mocks with `reschedule: vi.fn()` to match the extended `AdminWorkshopService` contract.

## Human Acceptance (2026-12-23)

- User manually verified the integrated live behavior against the local backend (`PATCH /api/v1/admin/workshops/{id}/reschedule`), including status-gated visibility (`PUBLISHED` only), client-side validation (past start, inverted range, unchanged window), successful reschedule across List, Detail, and Published Editor (preserving unsaved presentation edits), `422` collision error display, and UI polish fixes (`59e5caa`, `c3a8433`, `1a8a909`).
- **Decision:** `ACCEPTED` (acceptance revision 1 on 2026-12-23 on branch `feat/web-workshop-rescheduling`).

## Manual / Target-Environment Checklist (Verified)

- [x] Open `/organizer/workshops` as an `ORGANIZER` against local backend (EN/VI, Light/Dark, responsive).
- [x] Verify **Reschedule** appears only on `PUBLISHED` workshops (hidden for `DRAFT`, `COMPLETED`, `CANCELED`).
- [x] Verify invalid inputs (past start time, `endsAt <= startsAt`, unchanged window) are blocked client-side.
- [x] Reschedule a `PUBLISHED` workshop from Detail, List, and Published Editor; confirm `200 OK`, updated schedule & `version`, success toast, and preserved unsaved edits in `PublishedWorkshopEditorPage`.
- [x] Verify `422` collision error (speaker or location) keeps the dialog open with user inputs intact and properly spaced error banner.
