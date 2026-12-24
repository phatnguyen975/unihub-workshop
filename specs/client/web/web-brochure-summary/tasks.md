# Tasks: AI Brochure Summary Review (`web-brochure-summary`)

> **Capability:** `web-brochure-summary`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [ai-brochure-summarization.md](../../../../contracts/http/features/ai-brochure-summarization.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24; ready for implementation (`T1`–`T7`).

## Execution Order & Dependencies

```text
T1 (Backend additive metadata: fileName, byteSize, uploadedAt + contract sync + tests)
  └─> T2 (Web models, validation, AdminWorkshopService HTTP adapter, SSE parser & Tiptap dependency)
        ├─> T3 (EN/VI copy & shared Tiptap Markdown review editor component)
        │     └─> T4 (Interactive BrochureSummaryPanel + Replace/Append/Copy + Replace-description dialog)
        │           ├─> T5 (Wire into WorkshopDraftEditorPage & PublishedWorkshopEditorPage + /new placeholder)
        │           └─> T6 (Read-only BrochureSummaryCard on AdminWorkshopDetailPage)
        └─> T7 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- `T1` adds the 3 nullable fields (`fileName`, `byteSize`, `uploadedAt`) to `BrochureSummaryJobResponse` per `SPEC.md` `D-02` without breaking existing consumers.
- No download/presigned URL endpoint is added (`D-03`).
- Tiptap packages are installed before coding `T3`.
- No mock service fake and no plain HTML prototype are built per `D-01`.

---

## Task Breakdown

### T1 — Backend Additive Brochure Metadata & Contract Sync

- **Goal:** Return active brochure metadata (`fileName`, `byteSize`, `uploadedAt`) on `GET /api/v1/admin/workshops/{id}/brochure/summary-job` so the web UI can display file name, size, and upload timestamp after reloads without an extra request. Sync the HTTP contract document.
- **Depends on:** None
- **File Scope:**
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/ports/in/BrochureSummaryJobResult.java` (new record wrapping `AiSummaryJob` + active `WorkshopBrochure` metadata)
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/ports/in/GetBrochureSummaryJobUseCase.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/usecases/GetBrochureSummaryJobUseCaseImpl.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/dto/BrochureSummaryJobResponse.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/mapper/BrochurePresentationMapper.java`
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/controllers/AdminWorkshopController.java`
  - `apps/backend/src/test/java/com/unihub/workshop/workshops/application/usecases/GetBrochureSummaryJobUseCaseImplTest.java`
  - `apps/backend/src/test/java/com/unihub/workshop/workshops/presentation/controllers/AdminWorkshopControllerBrochureSummaryJobTest.java`
  - `contracts/http/features/ai-brochure-summarization.md`
- **Acceptance (`SPEC.md`):** `D-02`, `AC-011`
- **Verification:** Run targeted backend unit/controller tests via `gradlew.bat :test --tests "com.unihub.workshop.workshops.*Brochure*" --no-daemon`.

### T2 — Web Client Models, Validation, HTTP Adapter, SSE Parser & Composition

- **Goal:** Add strict TypeScript types (`BrochureSummaryStatus`, `BrochureUploadAccepted`, `BrochureSummaryJob`, `BrochureSummaryEvent`, `UploadBrochureResult`, `GetBrochureSummaryResult`), PDF client validation (`application/pdf`, non-empty, ≤ 10 MB), known error code matcher (`NO_EXTRACTABLE_TEXT_ERROR`), `uploadBrochure` and `getBrochureSummaryJob` methods on `AdminWorkshopService` + HTTP adapter, `brochureSse.ts` reusing `startAuthenticatedSseStream`, and pass SSE options into the organizer workshop routes.
- **Depends on:** `T1` (contract alignment)
- **File Scope:**
  - `apps/web/package.json` & `apps/web/package-lock.json` (Tiptap packages already installed pre-code)
  - `apps/web/src/features/workshops/model/brochure.ts` (+ `brochure.test.ts`)
  - `apps/web/src/features/workshops/services/adminContract.ts`
  - `apps/web/src/features/workshops/data/http/adminWorkshopService.ts` (+ `adminWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/data/http/brochureSse.ts` (+ `brochureSse.test.ts`)
  - `apps/web/src/features/workshops/data/http/index.ts` & `apps/web/src/features/workshops/index.ts`
  - `apps/web/src/app/services/composition.ts` & `apps/web/src/app/review/scenarioWiring.ts`
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-006`, `FR-010`, `BR-003`, `BR-004`, `BR-007`, `D-06`, `D-07`, `AC-002`–`AC-007`
- **Verification:** Unit tests covering PDF validation (empty, non-PDF, > 10 MB, valid), `uploadBrochure` multipart payload & error mapping (`409`, `413`, `422`, `429`, `503`, `401`), `getBrochureSummaryJob` response parsing (with/without additive metadata fields & `404` mapping), and `parseBrochureSummaryFrame` (`ai.summary.completed`, `ai.summary.failed`, foreign `workshopId` ignored, malformed frame ignored).

### T3 — EN/VI Copy & Tiptap Summary Review Editor

- **Goal:** Add bilingual EN/VI copy keys for all brochure upload, processing, failure, review, apply, and confirmation states. Build the reusable `BrochureSummaryEditor` component using Tiptap (supporting headings, bold, italic, bullet/ordered lists, undo/redo) that safely parses incoming Markdown and emits Markdown/text for applying into `description`, with accessible toolbar buttons (`type="button"`, `aria-label`, `aria-pressed`), mobile-friendly wrapping at 320 px, and read-only mode for `AdminWorkshopDetailPage`.
- **Depends on:** `T2`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
  - `apps/web/src/features/workshops/ui/admin/BrochureSummaryEditor.tsx` (+ `BrochureSummaryEditor.test.tsx`)
- **Acceptance (`SPEC.md`):** `FR-007`, `FR-013`, `BR-008`, `D-05`, `WBS-09`, `WBS-14`, `AC-006`, `AC-012`
- **Verification:** Component tests covering Markdown rendering (headings, bold, lists) without `dangerouslySetInnerHTML`, editable toolbar interactions, read-only mode, and syncing updated `resultText` when a new job completes.

### T4 — Interactive Brochure Summary Panel & Apply Dialog

- **Goal:** Build `BrochureSummaryPanel` handling all lifecycle states (`unsaved`, `loading`, `empty`, `uploading`, `PROCESSING`, `COMPLETED`, `FAILED`, `error`): PDF file picker/dropzone with inline validation, `PROCESSING` status with active brochure metadata + SSE subscription + 5s auto-poll fallback when SSE is `manual`/`reconnecting`, `FAILED` state with localized `No extractable text` guidance + **Upload another PDF**, `COMPLETED` state with `BrochureSummaryEditor`, **Replace brochure** upload trigger, **Replace description** (native `<dialog>` confirmation if `description` is non-empty), **Append to description**, **Copy** with toast, and **5,000-char limit guard** (blocking apply with clear counter when over limit).
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/useBrochureSummary.ts` (cohesive hook managing initial fetch, upload, SSE subscription, 5s fallback polling, abort/unmount cleanup)
  - `apps/web/src/features/workshops/ui/admin/BrochureSummaryPanel.tsx` (+ `BrochureSummaryPanel.test.tsx`)
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-011`, `FR-013`, `BR-002`–`BR-006`, `BR-008`, `WBS-01`–`WBS-10`, `WBS-13`, `WBS-14`, `AC-001`–`AC-009`, `AC-012`
- **Verification:** Component tests covering all states (`unsaved`, `empty`/`404`, invalid file, `202` upload → `PROCESSING`, `409` refresh, `422`/`429`/`503` error preserving state, SSE `completed` & `failed`, 5s polling fallback stopping on terminal/live/unmount, `NO_EXTRACTABLE_TEXT` guidance, **Replace** confirm dialog when description non-empty, **Append**, **Copy**, and > 5,000 char block).

### T5 — Wire Panel into Draft & Published Editors

- **Goal:** Integrate `BrochureSummaryPanel` into `WorkshopDraftEditorPage` (both `/new` unsaved placeholder and `/:id/edit` interactive mode) and `PublishedWorkshopEditorPage` (interactive mode for `PUBLISHED` workshops). Ensure applying **Replace** / **Append** updates only local `description` form state (never auto-saves) and displays a reminder toast to save the workshop.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/WorkshopDraftEditorPage.tsx` (+ `WorkshopDraftEditorPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/PublishedWorkshopEditorPage.tsx` (+ `PublishedWorkshopEditorPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (pass `brochureSse` options where needed)
- **Acceptance (`SPEC.md`):** `FR-001`, `FR-008`, `FR-009`, `BR-005`, `D-04`, `WBS-01`, `WBS-09`, `AC-001`, `AC-009`
- **Verification:** Component tests verifying `/new` placeholder, `DRAFT` apply updates `description` without calling `saveDraft`, `PUBLISHED` apply updates `description` without calling `updatePublished`, and unsaved edits to other fields remain intact.

### T6 — Read-Only Brochure Summary Card on Admin Workshop Detail

- **Goal:** Add a compact read-only **AI Brochure Summary** card to `AdminWorkshopDetailPage` showing active brochure metadata, status badge (`PROCESSING` with live SSE/poll sync, `COMPLETED` with read-only Tiptap summary preview, `FAILED` with error reason), and an action link to `/organizer/workshops/:id/edit` for `DRAFT`/`PUBLISHED`. Hide the card for `COMPLETED`/`CANCELED` workshops that have no brochure.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/BrochureSummaryCard.tsx` (+ `BrochureSummaryCard.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (pass `brochureSse` options)
- **Acceptance (`SPEC.md`):** `FR-012`, `D-04`, `WBS-11`, `WBS-12`, `AC-010`, `AC-011`
- **Verification:** Component tests verifying `DRAFT`/`PUBLISHED` card with link to `/edit`, `COMPLETED`/`CANCELED` hidden when `404` empty, visible historical summary if present, and live update when SSE arrives while `PROCESSING`.

### T7 — Verification, Quality Gates & Delivery Records

- **Goal:** Run backend targeted tests, web formatting/lint/typecheck/tests/build, and verify EN/VI, Light/Dark, and 320/390/768/1440 px layout. Record results in `verification.md` and update `docs/client/web/feature-delivery.md` (keeping human acceptance separate until confirmed).
- **Depends on:** `T1`–`T6`
- **Commands:**
  - Backend: `gradlew.bat :test --tests "com.unihub.workshop.workshops.*Brochure*" --no-daemon`
  - Web: `npm run format`, `npm run format:check`, `npm run verify`
- **File Scope:**
  - `specs/client/web/web-brochure-summary/verification.md`
  - `docs/client/web/feature-delivery.md`

---

## Verification Matrix

| Check Type                        | Scope                                                                                                                                                                                             | Status                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Backend unit/controller tests     | `GetBrochureSummaryJobUseCaseImplTest`, `AdminWorkshopControllerBrochureSummaryJobTest`, `UploadBrochureUseCaseImplTest`                                                                          | Planned (`T1`)                            |
| Web unit/component tests          | `brochure.test.ts`, `adminWorkshopService.test.ts`, `brochureSse.test.ts`, `BrochureSummaryEditor.test.tsx`, `BrochureSummaryPanel.test.tsx`, `BrochureSummaryCard.test.tsx`, editor/detail tests | Planned (`T2`–`T6`)                       |
| Format / Lint / Typecheck / Build | `npm run format:check` + `npm run verify` in `apps/web/`                                                                                                                                          | Planned (`T7`)                            |
| Target-environment & visual check | Live upload (valid PDF, scanned PDF, >10MB), SSE + polling reload, Replace/Append/Copy, EN/VI, Light/Dark, 320/390/768/1440 px                                                                    | Pending human/runtime verification (`T7`) |
| Real 200% zoom & screen reader    | Keyboard focus, Tiptap toolbar, native `<dialog>`, `aria-live` announcements                                                                                                                      | Human check                               |
