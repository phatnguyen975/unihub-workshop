# Verification: Organization Member Administration (`web-member-administration`)

> **Capability:** `web-member-administration`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec Revision:** 1 (`APPROVED`)  
> **Task Plan Revision:** 1 (`APPROVED`)  
> **Status:** `VERIFICATION_PENDING` (automated checks passed; target-environment manual & human acceptance checks pending)

## Automated Checks Executed

| Scope | Command | Result | Date |
| --- | --- | --- | --- |
| Backend unit tests (`T1`) | `.\gradlew.bat test --tests "*GetOrganizationMemberUseCaseImplTest" --tests "*OrganizationControllerDetailTest"` in `apps/backend/` | `PASSED` (`BUILD SUCCESSFUL`) | 2026-12-21 |
| Web formatting | `npm run format:check` in `apps/web/` | `PASSED` (`All matched files use Prettier code style!`) | 2026-12-21 |
| Web lint, typecheck, tests & build | `npm run verify` in `apps/web/` (`eslint . && tsc -b && vitest run && tsc -b && vite build`) | `PASSED` (`0` lint errors/warnings, `54` test files / `375` tests passed, production build succeeded) | 2026-12-21 |

## Pending Target-Environment & Human Checks

- Run backend and web locally and verify `/organizer/members` as an `ORGANIZER` account:
  - List members, verify caller-omission note, filter by role/status, search keyword, clear filters, and cursor **Load more**.
  - Open `/organizer/members/:userId` for both a staff/organizer member and a linked student (`organizationName`, `studentNumber`, `studentFaculty`).
  - Provision a new `STAFF` / `ORGANIZER` account via the **Add member** modal, verify `201` success toast + list refetch, and verify `409` duplicate email stays in the modal.
  - Suspend and restore a member via confirmation dialog (and confirm suspended account cannot keep active session).
- Inspect responsive layout (`320 / 390 / 768 / 1440 px`), EN/VI localization, Light/Dark contrast, keyboard focus, and native dialogs.
- Confirm real browser 200% zoom and screen-reader behavior.

## Human Acceptance

Pending explicit human confirmation after target-environment review.
