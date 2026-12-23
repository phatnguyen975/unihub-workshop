# Verification Record: Workshop Staff Assignment (`web-staff-assignment`)

> **Capability:** `web-staff-assignment`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Branch:** `feat/web-staff-assignment`  
> **Spec:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) revision 1 (`APPROVED`, `T1`–`T6`)  
> **Date:** 2026-12-24

## Automated Verification

Executed from `apps/web/`:

| Check                  | Command                 | Result                                         |
| ---------------------- | ----------------------- | ---------------------------------------------- |
| Formatting             | `npm run format:check`  | `PASS` (All matched files use Prettier style)  |
| Lint & boundaries      | `npm run lint`          | `PASS` (0 errors, 0 warnings)                  |
| TypeScript strict      | `npm run typecheck`     | `PASS` (`tsc -b`, 0 errors)                    |
| Unit & component tests | `npm test`              | `PASS` (67 test files, 447 tests passed)       |
| Production build       | `npm run build`         | `PASS` (`dist/` built cleanly in 13.93s)       |

## Task Delivery Summary

| Task | Commit / Scope                                                     |
| ---- | ------------------------------------------------------------------ |
| `T1` | `b71685c` — Models, helpers, service contract, HTTP adapter, stubs |
| `T2` | `6e06b1f` — EN/VI localization keys (684 keys, full parity)        |
| `T3` | `9d56a6e` — `AssignStaffDialog` and `RevokeStaffDialog` + tests    |
| `T4` | `ffcad7f` — `AssignedStaffSection` + tests                         |
| `T5` | Wired into `AdminWorkshopDetailPage`, `AdminWorkshopListPage`, and `index.ts` (including ESLint/type fixes) |
| `T6` | Automated verification & this record                               |

## Pending Manual / Target-Environment Checks

- Live backend smoke test against running stack (list assigned across statuses, debounced search + load-more available staff, atomic batch assign, revoke, started/draft read-only states).
- Manual responsive review at `320`, `390`, `768`, and `1440` px in Light and Dark themes, EN and VI locales.
- Real browser zoom (200%) and screen-reader dialog focus check.
- Explicit human acceptance decision before marking `web-staff-assignment` `ACCEPTED` in `docs/client/web/feature-delivery.md`.
