# Verification & Acceptance: Workshop Publishing and Updates (`web-workshop-publishing`)

> **Capability:** `web-workshop-publishing`  
> **Platform / Mode:** Web / `INTEGRATION`  
> **Branch:** `feat/web-workshop-publishing`  
> **Spec:** [SPEC.md](SPEC.md) (rev 1, `APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) (rev 1, `APPROVED`)

## Automated Verification

Executed after final code edit on `apps/web`:

- `npm --prefix apps/web run format:check` — **PASSED** (Prettier clean across all files)
- `npm --prefix apps/web run verify`:
  - `npm run lint` (ESLint + module boundary rules) — **PASSED** (0 errors; 1 pre-existing warning in `ProvisionMemberDialog.tsx`)
  - `npm run typecheck` (`tsc -b`, `strict: true`) — **PASSED**
  - `npm test` (`vitest run`) — **PASSED** (62 test files, 414 tests passed)
  - `npm run build` (`vite build`) — **PASSED**

## Target-Environment Manual Checklist & Human Acceptance

- **Status:** `ACCEPTED` (2026-12-23 on `feat/web-workshop-publishing`)
- [x] Open `/organizer/workshops` as an `ORGANIZER` against local backend (`320`/`390`/`768`/`1440` px, `EN`/`VI`, Light/Dark).
- [x] Click **Publish** on an incomplete or past-dated `DRAFT` → verify readiness checklist blocks **Confirm publish** and **Edit draft** navigates to edit.
- [x] Publish a complete future `DRAFT` → verify `PATCH /api/v1/admin/workshops/{id}/publish` (`200`) transitions status to `PUBLISHED` and sets `publishedAt`.
- [x] Edit a `PUBLISHED` workshop (`title` → `slug` updates, `description`, `coverImageUrl` replace/remove, `capacity`) → verify `PUT /api/v1/admin/workshops/{id}` (`200`) and locked fields remain read-only.
- [x] Verify `COMPLETED` and `CANCELED` workshops remain read-only.
