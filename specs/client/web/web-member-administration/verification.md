# Verification: Organization Member Administration (`web-member-administration`)

> **Capability:** `web-member-administration`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec Revision:** 1 (`APPROVED`)  
> **Task Plan Revision:** 1 (`APPROVED`)  
> **Status:** `ACCEPTED` (human accepted live behavior and UI on 2026-12-21)

## Automated Checks Executed

| Scope | Command | Result | Date |
| --- | --- | --- | --- |
| Backend unit tests (`T1`) | `.\gradlew.bat test --tests "*GetOrganizationMemberUseCaseImplTest" --tests "*OrganizationControllerDetailTest"` in `apps/backend/` | `PASSED` (`BUILD SUCCESSFUL`) | 2026-12-21 |
| Backend suspend tx fix | `.\gradlew.bat test --tests "*UpdateMemberStatusUseCaseImplTest"` in `apps/backend/` | `PASSED` (`BUILD SUCCESSFUL`) | 2026-12-21 |
| Web formatting | `npm run format:check` in `apps/web/` | `PASSED` (`All matched files use Prettier code style!`) | 2026-12-21 |
| Web lint, typecheck, tests & build | `npm run verify` in `apps/web/` (`eslint . && tsc -b && vitest run && tsc -b && vite build`) | `PASSED` (`0` lint errors/warnings, `54` test files / `375` tests passed, production build succeeded) | 2026-12-21 |

## Human Target-Environment Verification and Fixes

- **Backend read-only transaction fix (`60ff067`, `cd756ed`):** Fixed `cannot execute UPDATE in a read-only transaction` on member suspend by wrapping DB writes in an explicit primary read-write `TransactionTemplate` (`readOnly = false`) and setting `spring.jpa.open-in-view: false` so read-only replica connections are never reused across write transactions.
- **UI polish (`7a39d37`):** Balanced padding on the Account settings notice, moved the search icon inside the search input, replaced native `<select>` elements with `CustomSelect` (`ChevronDown` icon and highlighted active option), added avatar borders, recolored the `STAFF` badge to sky blue, renamed `View details` to `View` / `Xem` without hover underline, and aligned hover styles across list and detail views.

## Human Acceptance

`ACCEPTED`, acceptance revision 1 on 2026-12-21 on branch `feat/web-member-administration` (`7a39d37`). The user manually verified live backend behavior (including suspend/restore after the transaction fix) and the updated UI, and explicitly confirmed acceptance.
