# Verification: Workshop Draft Authoring (`web-workshop-authoring`)

> **Capability:** `web-workshop-authoring`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec / Tasks:** [SPEC.md](SPEC.md) rev 1 (`APPROVED`), [tasks.md](tasks.md) rev 1 (`APPROVED`)  
> **Technical Status:** `VERIFIED` (automated web checks passed)  
> **Human Acceptance:** `ACCEPTED`, acceptance revision 1 on 2026-12-22 on branch `feat/web-workshop-authoring` (`1248c40`). User manually verified live backend integration (list, filters/sort, cursor load-more, create/edit/delete draft, cover & speaker media uploads, `organizationName` display, and polished React/Tailwind UI).

## Automated Checks Executed

| Check | Command (`apps/web/`) | Result |
| --- | --- | --- |
| Formatting | `npm run format:check` | PASS — all matched files use Prettier code style |
| Lint | `npm run lint` | PASS — 0 errors (1 pre-existing warning in `ProvisionMemberDialog.tsx`) |
| Typecheck | `npm run typecheck` | PASS (`tsc -b`) |
| Unit & Component Tests | `npm test` | PASS — 60 test files, 400 tests passed |
| Production Build | `npm run build` | PASS — `dist/` built cleanly |

## Capability Tests Added

- `src/features/workshops/model/admin.test.ts` (7 tests)
- `src/features/workshops/data/http/adminWorkshopService.test.ts` (6 tests)
- `src/features/workshops/ui/admin/AdminWorkshopListPage.test.tsx` (3 tests)
- `src/features/workshops/ui/admin/AdminWorkshopDetailPage.test.tsx` (3 tests)
- `src/features/workshops/ui/admin/WorkshopDraftEditorPage.test.tsx` (3 tests)
- `src/features/workshops/ui/admin/DeleteDraftDialog.test.tsx` (3 tests)

## Pending Manual / Target-Environment Checks

1. Sign in as `ORGANIZER` against the live backend (`http://localhost`) and open `/organizer/workshops`.
2. Verify search, `status`, `priceType`, `sort`, **Clear filters**, and **Load more** cursor pagination.
3. Create a draft with cover image upload, schedule/timezone, capacity, price/currency (`USD`/`VND`), and speakers with avatars; verify redirect to `/organizer/workshops/:id/edit` and subsequent update.
4. Open a `PUBLISHED` workshop detail (`/organizer/workshops/:id`) and confirm **Edit draft** / **Delete draft** are hidden and `/edit` shows the non-editable notice.
5. Delete a `DRAFT` from list, detail, or edit and verify permanent removal.
6. Check EN/VI, Light/Dark themes, 320/390/768/1440 px viewports, 200% zoom, and keyboard focus.
