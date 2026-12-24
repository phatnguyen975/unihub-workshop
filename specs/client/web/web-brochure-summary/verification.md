# Verification: AI Brochure Summary Review (`web-brochure-summary`)

> **Capability:** `web-brochure-summary`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec Revision:** [SPEC.md](SPEC.md) rev 1 (`APPROVED` 2026-12-24)  
> **Task Plan:** [tasks.md](tasks.md) rev 1 (`APPROVED` 2026-12-24)  
> **Status:** `ACCEPTED` (human acceptance revision 1 on 2026-12-24 for branch `feat/web-brochure-summary` through `b315155`)

## Automated Checks Executed

### Backend (`apps/backend/`) — `T1`

- Command: `.\apps\backend\gradlew.bat -p apps/backend :test --tests "com.unihub.workshop.workshops.application.usecases.GetBrochureSummaryJobUseCaseImplTest" --tests "com.unihub.workshop.workshops.presentation.controllers.AdminWorkshopControllerBrochureSummaryJobTest" --tests "com.unihub.workshop.workshops.application.usecases.UploadBrochureUseCaseImplTest" --no-daemon`
- Result: **PASS** (`BUILD SUCCESSFUL in 18s`)
- Coverage: Additive `fileName`, `byteSize`, `uploadedAt` returned via `BrochureSummaryJobResult` without extra DB queries; `404`/`403` guards and upload validation verified.

### Web (`apps/web/`) — `T2`–`T7`

- `npm --prefix apps/web run lint` → **PASS** (0 errors, 0 warnings)
- `npm --prefix apps/web run typecheck` → **PASS** (`tsc -b`, 0 errors)
- `npm --prefix apps/web test` → **PASS** (`89 test files passed / 529 tests passed`)
- `npm --prefix apps/web run build` → **PASS** (`vite build`, built in 1.12s)
- `npm --prefix apps/web run format:check` → **PASS** (after formatting `DeleteDraftDialog.test.tsx`)

### New / Updated Test Files

- `apps/web/src/features/workshops/model/brochure.test.ts` (9 tests)
- `apps/web/src/features/workshops/data/http/brochureSse.test.ts` (4 tests)
- `apps/web/src/features/workshops/ui/admin/BrochureSummaryEditor.test.tsx` (2 tests)
- `apps/web/src/features/workshops/ui/admin/BrochureSummaryPanel.test.tsx` (4 tests)
- `apps/web/src/features/workshops/ui/admin/BrochureSummaryCard.test.tsx` (2 tests)
- Updated mocks in existing `apps/web/src/features/workshops/ui/admin/*.test.tsx`

## Manual / Target-Environment Checklist (Pending Human Verification)

- [ ] Upload a valid text-selectable PDF (≤ 10 MB) on a `DRAFT` and a `PUBLISHED` workshop against the live backend/worker; confirm `202` → `PROCESSING` → `COMPLETED` via SSE (and 5s polling fallback when offline/disconnected).
- [ ] Upload a scanned image-only PDF; confirm localized `No extractable text found in this PDF` guidance and **Upload another PDF** retry flow.
- [ ] Upload an invalid file (empty, non-PDF, > 10 MB); confirm inline validation error without losing unsaved workshop edits.
- [ ] Review/edit the generated summary in Tiptap; test **Replace description** (with confirm dialog when non-empty), **Append to description**, **Copy**, and > 5,000-char limit guard.
- [ ] Reload the page while `PROCESSING` or after `COMPLETED`; confirm `fileName`, `byteSize`, `uploadedAt` persist from backend `GET .../summary-job`.
- [ ] Verify `AdminWorkshopDetailPage` card shows read-only status/summary with link to `/edit` for `DRAFT`/`PUBLISHED`, and hides on `COMPLETED`/`CANCELED` without a brochure.
- [ ] Verify EN/VI localization, Light/Dark theme, and responsive layout at 320 / 390 / 768 / 1440 px.
