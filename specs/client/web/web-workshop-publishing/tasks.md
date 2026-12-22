# Tasks: Workshop Publishing and Updates (`web-workshop-publishing`)

> **Capability:** `web-workshop-publishing`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [workshop-publishing-and-update.md](../../../../contracts/http/features/workshop-publishing-and-update.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-22; ready for implementation (`T1`–`T6`).

## Execution Order & Dependencies

```text
T1 (Client models, publish readiness helper, service contract & HTTP adapter)
  └─> T2 (Bilingual EN/VI copy for publish & post-publish update)
        ├─> T3 (Publish confirmation dialog + readiness checklist, wired to List, Detail & Draft Editor)
        ├─> T4 (Published workshop editor & lifecycle routing at /organizer/workshops/:id/edit)
        └─> T5 (List & Detail status-gated actions for PUBLISHED & DRAFT)
              └─> T6 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- Both backend endpoints (`PATCH /api/v1/admin/workshops/{id}/publish` and `PUT /api/v1/admin/workshops/{id}`) are already implemented in `AdminWorkshopController.java`; no backend code changes are needed per `SPEC.md` `D-02` and `D-03`.
- `T3`–`T5` build directly in React + Tailwind CSS v4 under `apps/web/src/features/workshops/ui/admin/`, reusing existing shared primitives (`CloseButton`, `Field`, `MediaUploadField`, `WorkshopStatusBadge`, `styles.ts`, `format.ts`).
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Client Models, Publish Readiness Helper, Service Contract & HTTP Adapter

- **Goal:** Extend `admin.ts`, `adminContract.ts`, and `adminWorkshopService.ts` with publish readiness evaluation and HTTP operations for publishing and updating published workshops:
  - `evaluatePublishReadiness(workshop, now?)`: pure helper checking `title` (non-blank, 1–255), `location` (non-blank, ≤ 255), `startsAt` (present & strictly `> now`), `endsAt` (present & strictly `> startsAt`), and `capacity` (integer `1..1,000,000`).
  - `validatePublishedWorkshopForm(input)`: Zod/pure validation for `title` (required, 1–255), `description` (≤ 5000), `coverImageUrl` (valid HTTP/HTTPS URL or empty), and `capacity` (required integer `1..1,000,000`).
  - `AdminWorkshopService.publish(id, version)`: `PATCH /api/v1/admin/workshops/{id}/publish` with `{ version }`, mapping `200` `WorkshopResponse` and `401`/`403`/`404`/`409`/`422` (including `validationErrors` for speaker collisions)/`429`/network errors.
  - `AdminWorkshopService.updatePublished(input)`: `PUT /api/v1/admin/workshops/{id}` sending strictly `{ version, title, description, coverImageUrl, capacity }` (sending `""` when clearing `description` or `coverImageUrl`; never sending prohibited fields), mapping `200` and `401`/`403`/`404`/`409`/`422` (including capacity floor errors)/`429`/network errors.
- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/workshops/model/admin.ts` (+ `admin.test.ts`)
  - `apps/web/src/features/workshops/services/adminContract.ts`
  - `apps/web/src/features/workshops/data/http/adminWorkshopService.ts` (+ `adminWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/index.ts` (export new types/components as needed)
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-004`, `FR-008`, `FR-009`, `BR-002`–`BR-006`, `AC-001`–`AC-006`
- **Verification:** Unit tests for `evaluatePublishReadiness` (complete vs. missing fields vs. past `startsAt` vs. `endsAt <= startsAt`), `validatePublishedWorkshopForm`, `publish` (`200`, `409`, `422` speaker collision, `429`), and `updatePublished` (payload hygiene with no prohibited fields, `""` when clearing cover/description, `422` capacity floor, `409` conflict).

### T2 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys for publish action, publish confirmation dialog, readiness checklist items, speaker collision / `409` / `422` error banners, **Reload latest**, published workshop editor (info banner, locked-field labels, capacity floor helper/error, save success), and non-editable terminal-state notice.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-011`, `WOP-10`, `AC-008`
- **Verification:** JSON validity and key parity between `en.json` and `vi.json`; verified during component tests and `npm run verify`.

### T3 — Publish Confirmation Dialog & Wiring (List, Detail, Draft Editor)

- **Goal:** Build `PublishWorkshopDialog.tsx` using a native `<dialog>` with `CloseButton`, workshop summary (title, schedule/timezone, location, capacity, price, speaker count), and the live readiness checklist from `evaluatePublishReadiness`.
  - When readiness checks fail: disable **Confirm publish**, list failing items clearly, and provide an **Edit draft** link/button when opened from List or Detail.
  - When ready: confirm calls `service.publish(id, version)`, disables button while pending, shows success toast on `200`, and notifies parent to update state.
  - On `422`: render server `detail` and `validationErrors` (e.g., speaker schedule collision) inside the dialog. On `409`: show conflict notice with **Reload latest** (re-fetches `service.get(id)` to refresh `version` and checklist).
  - Wire **Publish** into `AdminWorkshopListPage` (row action for `DRAFT`), `AdminWorkshopDetailPage` (primary **Publish** button for `DRAFT`), `WorkshopDraftEditorPage` (in edit mode; if form has unsaved edits, save draft first and open dialog only if save succeeds), and `AppRoutes.tsx`.
- **Depends on:** `T1`, `T2`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/PublishWorkshopDialog.tsx` (+ `PublishWorkshopDialog.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx` (+ `AdminWorkshopListPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/WorkshopDraftEditorPage.tsx` (+ `WorkshopDraftEditorPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-004`, `BR-001`, `BR-002`, `BR-006`, `WOP-01`–`WOP-04`, `AC-001`–`AC-003`
- **Verification:** Component tests covering ready vs. incomplete/past-dated checklist, **Edit draft** action, `200` publish transition, `422` speaker conflict, `409` **Reload latest**, and dirty-form save-before-publish in `WorkshopDraftEditorPage`.

### T4 — Published Workshop Editor & Lifecycle Routing

- **Goal:** Support editing `PUBLISHED` workshops at `/organizer/workshops/:id/edit` inside the organizer workspace shell (`WEB-UI-014`).
  - Create `PublishedWorkshopEditorPage.tsx` (rendered when `workshop.status === "PUBLISHED"` at `/organizer/workshops/:id/edit`, either via lifecycle dispatch in `WorkshopDraftEditorPage.tsx` or route-level loader).
  - Editable fields: **Title** (required, 1–255), **Description** (optional, max 5000), **Cover image** (`MediaUploadField` with `COVER_IMAGE`, preview, and **Remove**), and **Capacity** (required integer `1..1,000,000`).
  - Locked/read-only section with clear info banner: **Organization**, **Location**, **Timezone**, **Starts at**, **Ends at**, **Price & Currency**, and **Speakers** (readable to screen readers and in both themes).
  - Submit sends `service.updatePublished(...)` (`""` when cover/description cleared); handles `200` (updates `version`, `slug`, `updatedAt`, shows success toast), `422` (maps `capacity` active registration floor error and field validation errors while preserving edits), `409` (conflict banner preserving edits + **Reload latest**), `401`, `429`, and offline.
  - Keep `COMPLETED` and `CANCELED` showing the non-editable notice with link to `/organizer/workshops/:id`.
- **Depends on:** `T1`, `T2`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/PublishedWorkshopEditorPage.tsx` (+ `PublishedWorkshopEditorPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/WorkshopDraftEditorPage.tsx` (route `PUBLISHED` to `PublishedWorkshopEditorPage`, keep `COMPLETED`/`CANCELED` non-editable notice)
  - `apps/web/src/features/workshops/index.ts`
- **Acceptance (`SPEC.md`):** `FR-006`–`FR-009`, `FR-011`, `BR-003`–`BR-007`, `WOP-05`–`WOP-09`, `AC-004`–`AC-007`
- **Verification:** Component tests covering editable vs. locked fields, clearing `coverImageUrl`/`description` sends `""`, `200` version/slug refresh, `422` capacity floor error preservation, `409` **Reload latest**, and `COMPLETED`/`CANCELED` non-editable notice.

### T5 — List & Detail Status-Gated Actions

- **Goal:** Ensure `AdminWorkshopListPage` and `AdminWorkshopDetailPage` expose **Edit** for `PUBLISHED` workshops (linking to `/organizer/workshops/:id/edit`), **Publish** and **Edit draft** and **Delete draft** for `DRAFT` workshops, and no mutation actions for `COMPLETED`/`CANCELED` workshops. Verify `publishedAt` displays cleanly on `AdminWorkshopDetailPage`.
- **Depends on:** `T3`, `T4`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx` (+ `AdminWorkshopListPage.test.tsx`)
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
- **Acceptance (`SPEC.md`):** `FR-005`, `FR-010`, `WOP-05`, `WOP-09`, `AC-004`, `AC-007`
- **Verification:** Component tests verifying action visibility across `DRAFT`, `PUBLISHED`, `COMPLETED`, and `CANCELED` rows and detail views.

### T6 — Verification, Quality Gates & Delivery Records

- **Goal:** Run formatting, lint, typecheck, unit/component tests, and production build; verify responsive (`320`–`1440 px`), Light/Dark themes, EN/VI localization, and keyboard/dialog accessibility (`WEB-UI-001`–`007`, `010`, `012`–`014`); record verification results in `verification.md` and update `docs/client/web/feature-delivery.md` (keeping human acceptance separate until user confirms).
- **Depends on:** `T1`–`T5`
- **Commands:**
  - Web: `npm run format`, `npm run format:check`, `npm run verify` (lint + typecheck + vitest + build)
- **Manual / Target-Environment Checklist (after build):**
  - Open `/organizer/workshops` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
  - Test publishing an incomplete/past-dated draft (checklist blocks publish) → fix draft → publish (`DRAFT` → `PUBLISHED`).
  - Test editing a `PUBLISHED` workshop (`title` → `slug` updates, `description`, `coverImageUrl` replace/remove, `capacity` expansion and `422` below active registrations if applicable).
  - Verify `COMPLETED` / `CANCELED` remain read-only.
- **File Scope:**
  - `specs/client/web/web-workshop-publishing/verification.md`
  - `docs/client/web/feature-delivery.md`

---

## Verification Matrix

| Check Type                            | Scope                                                                                                                                                                        | Status                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Unit & Component Tests (`vitest`)     | `admin.ts`, `adminWorkshopService.ts`, `PublishWorkshopDialog`, `PublishedWorkshopEditorPage`, `AdminWorkshopListPage`, `AdminWorkshopDetailPage`, `WorkshopDraftEditorPage` | Pending (`T1`–`T5`)                 |
| Code Quality (`npm run verify`)       | ESLint + TypeScript `strict: true` + Vite production build                                                                                                                   | Pending (`T6`)                      |
| Format Check (`npm run format:check`) | Prettier formatting across `apps/web`                                                                                                                                        | Pending (`T6`)                      |
| Target-Env Live Integration           | Live `PATCH /{id}/publish` & `PUT /{id}` against local Spring Boot + MinIO + PostgreSQL                                                                                      | Pending (`T6` / human verification) |
| Responsive / Theme / A11y Inspection  | 320/390/768/1440 px, Light & Dark, EN & VI, native `<dialog>` focus trap & keyboard navigation                                                                               | Pending (`T6` / human verification) |
