# Tasks: Workshop Draft Authoring (`web-workshop-authoring`)

> **Capability:** `web-workshop-authoring`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [workshop-creation-and-draft-management.md](../../../../contracts/http/features/workshop-creation-and-draft-management.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-22; ready for implementation (`T1`–`T7`).

## Execution Order & Dependencies

```text
T1 (Web models, validation, service contract, HTTP adapter & app composition)
  └─> T2 (Route guards, organizer Shell sidebar & EN/VI copy)
        ├─> T3 (Organizer workshop list page: table, filters, search, sort & cursor paging)
        ├─> T4 (Read-only workshop detail page for any status)
        ├─> T5 (Draft create/edit page: media upload, speakers, optimistic lock 409)
        └─> T6 (Delete draft confirmation dialog wired to list, detail & edit)
              └─> T7 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- All 5 backend endpoints are already implemented in `AdminWorkshopController.java`; no blocking backend code tasks are needed. Optional doc sync for `contracts/http/features/workshop-creation-and-draft-management.md` (`publishedAt`/`canceledAt`, max 10 speakers) can be handled in `T7` if desired.
- `T3`–`T6` build cohesive vertical slices directly in React + Tailwind CSS v4 under `apps/web/src/features/workshops/ui/admin/`, reusing existing shared primitives (`Avatar`, `CloseButton`, `Field`, `CustomSelect` or equivalent shared select, `styles.ts`, `format.ts`, `typeGuards.ts`).
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Client Models, Validation, HTTP Adapter & Composition

- **Goal:** Add strict TypeScript client types, Zod validation schemas (draft form, speaker rules, max 10 speakers, unique case-insensitive emails, schedule required when speakers present, `endsAt > startsAt`, image file validation ≤ 5 MB JPEG/PNG/WebP), `AdminWorkshopService` interface, HTTP adapter mapping `/api/v1/admin/workshops*` (including `postForm` for `/media/upload` and RFC 7807 error mapping for `401`, `403`, `404`, `409`, `422`, `429`), and wire through the shared `AuthorizedApi` in `composition.ts`.
- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/workshops/model/admin.ts` (+ `admin.test.ts`)
  - `apps/web/src/features/workshops/services/adminContract.ts`
  - `apps/web/src/features/workshops/data/http/adminWorkshopService.ts` (+ `adminWorkshopService.test.ts`)
  - `apps/web/src/features/workshops/data/http/index.ts` (export `createHttpAdminWorkshopService`)
  - `apps/web/src/features/workshops/index.ts` (export public admin types/components)
  - `apps/web/src/app/services/composition.ts` & `apps/web/src/app/review/scenarioWiring.ts`
- **Acceptance (`SPEC.md`):** `FR-002`, `FR-005`–`FR-009`, `FR-012`, `FR-013`, `BR-002`–`BR-008`, `AC-004`–`AC-007`, `AC-009`, `AC-010`
- **Verification:** Unit tests covering query parameter serialization, cursor/summary/detail parsing (including optional `publishedAt`/`canceledAt` and numeric/string `price`), client validation (blank title, URL, `endsAt <= startsAt`, >10 speakers, duplicate email, speakers without schedule, image type/size), `saveDraft` payload (`speakers` always included with normalized `sortOrder`), `409`/`422`/`429`/`401` error mapping, and `uploadMedia` multipart form submission.

### T2 — Route Guards, Organizer Shell Navigation & Bilingual Copy

- **Goal:** Protect `/organizer/workshops`, `/organizer/workshops/new`, `/organizer/workshops/:id`, and `/organizer/workshops/:id/edit` for `ORGANIZER` with valid organization; extend `safeDestination` for allowed routes and query params (`status`, `priceType`, `q`, `from`, `to`, `sort`, `cursor`); extend `Shell.tsx` `workspace` check to `pathname.startsWith("/organizer/workshops/")` so the organizer sidebar stays visible across list/new/detail/edit; add EN/VI copy keys.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/features/identity/model/access.ts` (+ `access.test.ts`)
  - `apps/web/src/app/layouts/Shell.tsx` (+ `Shell.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx`
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-001`, `FR-013`, `FR-014`, `BR-001`, `WOA-01`, `WOA-13`, `WOA-14`, `AC-001`, `AC-010`, `AC-011`
- **Verification:** Unit/component tests verifying `requiredRole`, `safeDestination`, sidebar active state on `/organizer/workshops*`, and anonymous / `STUDENT` / `STAFF` access denial.

### T3 — Organizer Workshop List Page

- **Goal:** Build the mobile-first organizer workshop list page at `/organizer/workshops` using Tailwind v4 utilities, named scrollable table region (`role="region"`, `aria-label`, `tabIndex={0}`), 48 px square rounded cover thumbnail (cover crop or neutral fallback), left-aligned title + location cell, centered status badge (`DRAFT`, `PUBLISHED`, `COMPLETED`, `CANCELED`), schedule with timezone or `Not scheduled`, formatted price (`Free` or `Intl` currency), capacity, speaker count, and actions (view detail; **Edit** / **Delete** only for `DRAFT`). Include **Create workshop** button (20 px SVG plus icon), URL-synced filters (`q`, `status`, `priceType`, `from`/`to`, `sort`), **Clear filters**, cursor **Load more** (deduplicated by `id`, error preserves rows + inline **Retry**), empty states (no workshops vs. no filter matches), loading/error/`429`/offline states, and stale-response guarding.
- **Depends on:** `T2`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/WorkshopStatusBadge.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx` (+ `AdminWorkshopListPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (wire `/organizer/workshops`)
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-004`, `FR-013`, `FR-014`, `WOA-01`–`WOA-04`, `WOA-13`, `WOA-14`, `AC-001`–`AC-003`, `AC-010`, `AC-011`
- **Verification:** Component tests covering initial render, status-gated action buttons, filter/search/sort URL sync & cursor reset, empty org vs. filtered empty state, **Load more** append & continuation failure retry, stale response ignored, and EN/VI formatting.

### T4 — Read-Only Workshop Detail Page

- **Goal:** Build `/organizer/workshops/:id` for any owned workshop status showing cover banner, title, slug, status badge, schedule with timezone, location, fee/currency, capacity, description, timestamps (`createdAt`, `updatedAt`, `publishedAt`, `canceledAt` when present), ordered speaker cards (avatar, name, email, bio, safe external LinkedIn link with `rel="noopener noreferrer"`), and **Back to Workshops**. Show **Edit draft** and **Delete draft** actions only when `status === "DRAFT"`. Render consistent not-found panel for malformed UUID, `404`, or `403`.
- **Depends on:** `T2`, `T3`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx` (+ `AdminWorkshopDetailPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (wire `/organizer/workshops/:id`)
- **Acceptance (`SPEC.md`):** `FR-010`, `FR-013`, `FR-014`, `BR-002`, `BR-007`, `WOA-10`, `WOA-13`, `AC-008`, `AC-010`
- **Verification:** Component tests covering `DRAFT` (shows Edit/Delete), `PUBLISHED`/`COMPLETED`/`CANCELED` (hides Edit/Delete, shows `publishedAt`/`canceledAt`), speaker rendering, invalid UUID / `404` uniform not-found state, and error/retry.

### T5 — Workshop Draft Create / Edit Page

- **Goal:** Build `/organizer/workshops/new` and `/organizer/workshops/:id/edit` occupying the organizer content area while retaining the sidebar (`WEB-UI-014`). Display read-only organization ownership, fields for `title`, `description`, cover image upload/preview/remove (`COVER_IMAGE`), `location`, IANA `timezone` (default `Asia/Ho_Chi_Minh`), `startsAt` & `endsAt`, `capacity`, `price` & `currency` (`USD`/`VND`), and repeatable `speakers` section (0–10, add/remove/reorder up & down, avatar upload/preview/remove `SPEAKER_AVATAR`). Handle inline validation, pending submit guard, create `201` (navigate to `/organizer/workshops/:id/edit` with canonical `id`/`version`), update `200` (update `version`/`slug`/`updatedAt`), `422` server validation/speaker conflicts, `409 Conflict` banner preserving user edits with **Reload latest**, and non-`DRAFT` `/edit` notice linking to `/organizer/workshops/:id`.
- **Depends on:** `T2`, `T4`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/MediaUploadField.tsx` (reusable cover/avatar uploader with instant preview, size/type validation & remove)
  - `apps/web/src/features/workshops/ui/admin/SpeakersEditor.tsx` (add/remove/reorder up to 10 speakers with per-speaker inline errors)
  - `apps/web/src/features/workshops/ui/admin/WorkshopDraftEditorPage.tsx` (+ `WorkshopDraftEditorPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (wire `/organizer/workshops/new` and `/organizer/workshops/:id/edit`)
- **Acceptance (`SPEC.md`):** `FR-005`–`FR-009`, `FR-011`, `FR-013`, `FR-014`, `BR-002`–`BR-006`, `BR-008`, `WOA-05`–`WOA-09`, `WOA-11`, `AC-004`–`AC-008`
- **Verification:** Component tests covering inline validation, cover & speaker avatar upload/error/remove, speaker add/reorder/remove/max-10/duplicate-email/missing-schedule, create `201` transition to edit, update `200` version increment, `422` speaker conflict surfacing, `409` conflict banner + **Reload latest**, and non-`DRAFT` edit guard.

### T6 — Delete Draft Confirmation Dialog

- **Goal:** Build the reusable native `<dialog>` confirmation modal naming the workshop title and warning deletion is permanent (cascades speakers and media). Wire into `AdminWorkshopListPage`, `AdminWorkshopDetailPage`, and `WorkshopDraftEditorPage`. Cancel sends no request; confirm calls `DELETE /api/v1/admin/workshops/{id}`, shows success toast on `204`, removes item from list or navigates back to `/organizer/workshops`, and handles `409`/`404` cleanly.
- **Depends on:** `T3`, `T4`, `T5`
- **File Scope:**
  - `apps/web/src/features/workshops/ui/admin/DeleteDraftDialog.tsx` (+ `DeleteDraftDialog.test.tsx`)
  - Wire into `AdminWorkshopListPage.tsx`, `AdminWorkshopDetailPage.tsx`, `WorkshopDraftEditorPage.tsx`, and `AppRoutes.tsx`
- **Acceptance (`SPEC.md`):** `FR-012`, `BR-002`, `WOA-12`, `AC-009`
- **Verification:** Component tests covering open/cancel no-op, confirm `204` success callback, `409` non-draft error message, and `404` recovery.

### T7 — Verification, Quality Gates & Delivery Records

- **Goal:** Run formatting, lint, typecheck, unit/component tests, and production build; inspect responsive/theme/a11y rules (`WEB-UI-001`–`007`, `010`, `012`–`014`); record verification results in `verification.md` and update `docs/client/web/feature-delivery.md` (keeping human acceptance separate until user confirms).
- **Depends on:** `T1`–`T6`
- **Commands:**
  - Web: `npm run format`, `npm run format:check`, `npm run verify` (lint + typecheck + vitest + build)
- **Manual / Target-Environment Checklist (after build):**
  - Open `/organizer/workshops` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
  - Verify filter/search/sort/load-more, create draft with cover image & speaker avatar, edit & trigger `409` stale version if possible, view `PUBLISHED` read-only detail & non-editable `/edit` guard, and delete draft.
- **File Scope:**
  - `specs/client/web/web-workshop-authoring/verification.md`
  - `docs/client/web/feature-delivery.md`

---

## Verification Matrix

| Check Type                           | Scope                                                                                                                                                                                             | Status                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Web unit/component tests             | `admin.test.ts`, `adminWorkshopService.test.ts`, `access.test.ts`, `Shell.test.tsx`, `AdminWorkshopListPage.test.tsx`, `AdminWorkshopDetailPage.test.tsx`, `WorkshopDraftEditorPage.test.tsx`, `DeleteDraftDialog.test.tsx` | Planned (`T1`–`T6`)                       |
| Format / Lint / Typecheck / Build    | `npm run format:check` + `npm run verify` in `apps/web/`                                                                                                                                          | Planned (`T7`)                            |
| Target-environment & visual check    | Live API + EN/VI + Light/Dark + 320/390/768/1440 px                                                                                                                                               | Pending human/runtime verification (`T7`) |
| Real 200% zoom & screen-reader check | Keyboard focus, native `<dialog>`, table region, form errors                                                                                                                                      | Human check                               |
