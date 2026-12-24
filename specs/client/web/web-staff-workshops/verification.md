# Verification: Staff Assigned Workshop Portal (`web-staff-workshops`)

> **Capability:** `web-staff-workshops`  
> **Platform/Mode:** Web / `INTEGRATION`  
> **Spec:** [SPEC.md](SPEC.md) rev 1 (`APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) rev 1 (`APPROVED`)  
> **Branch:** `feat/web-staff-workshops`  
> **Date:** 2026-12-24  
> **Technical Status:** `VERIFIED` (automated checks); live target-environment & human acceptance pending.

## Automated Checks Executed

| Scope   | Command                                                                                                                                                                                          | Result                                             |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| Backend | `.\gradlew.bat :test --tests "com.unihub.workshop.workshops.application.usecases.GetStaffAssignedWorkshopDetailUseCaseImplTest" --tests "com.unihub.workshop.workshops.presentation.controllers.StaffWorkshopControllerTest" --tests "com.unihub.workshop.workshops.application.usecases.ListStaffAssignedWorkshopsUseCaseImplTest" --no-daemon` | `PASS` (`BUILD SUCCESSFUL`)                        |
| Web     | `npm run format:check`                                                                                                                                                                           | `PASS` (All matched files use Prettier code style) |
| Web     | `npm run lint`                                                                                                                                                                                   | `PASS` (0 errors, 0 warnings)                      |
| Web     | `npm run typecheck`                                                                                                                                                                              | `PASS` (`tsc -b`, 0 errors)                        |
| Web     | `npm test`                                                                                                                                                                                       | `PASS` (79 test files, 496 tests passed)           |
| Web     | `npm run build`                                                                                                                                                                                  | `PASS` (`vite build` succeeded in 1.24s)           |

## Commits Delivered

- `489cdc4` — `docs(web): approve web-staff-workshops spec and tasks`
- `9eab901` — `feat(backend): add staff assigned workshop detail endpoint` (T1)
- `fca3368` — `feat(web): add staff workshop models and HTTP adapter` (T2)
- `2ab45c9` — `feat(web): add EN/VI copy for staff workshops portal` (T3)
- `e89af28` — `feat(web): build staff workshop list and detail pages` (T4)
- `4444052` — `feat(web): wire staff workshops routes, guards and nav` (T5)
- T6/T7 verification commit follows.

## Pending Manual / Target-Environment Checks

- Live browser test against running backend with a provisioned `STAFF` account (list filters, cursor pagination, `PUBLISHED` and `COMPLETED` detail views, read-only attendance snapshot, `Check-in on Mobile` card).
- Visual review across Light/Dark themes, EN/VI locales, and `320`/`390`/`768`/`1440` px viewports.
- Human acceptance decision before updating `docs/client/web/feature-delivery.md` to `ACCEPTED`.
