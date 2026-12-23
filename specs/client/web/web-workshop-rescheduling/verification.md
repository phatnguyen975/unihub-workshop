# Verification: Workshop Rescheduling (`web-workshop-rescheduling`)

> **Capability:** `web-workshop-rescheduling`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) revision 1 (`APPROVED`)  
> **Branch:** `feat/web-workshop-rescheduling`  
> **Verification Status:** `VERIFICATION_PENDING` (automated checks passed; manual live verification and human acceptance pending)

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

## Manual / Target-Environment Checklist (Pending Human Verification)

- [ ] Open `/organizer/workshops` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
- [ ] Verify **Reschedule** appears only on `PUBLISHED` workshops (hidden for `DRAFT`, `COMPLETED`, `CANCELED`).
- [ ] Verify invalid inputs (past start time, `endsAt <= startsAt`, unchanged window) are blocked client-side.
- [ ] Reschedule a `PUBLISHED` workshop from Detail, List, and Published Editor; confirm `200 OK`, updated schedule & `version`, success toast, and preserved unsaved edits in `PublishedWorkshopEditorPage`.
- [ ] Verify `422` collision error (speaker or location) keeps the dialog open with user inputs intact.
