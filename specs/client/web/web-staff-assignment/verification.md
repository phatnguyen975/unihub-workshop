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

## Human Acceptance (2026-12-24)

- **Decision:** `ACCEPTED`, revision 1 on 2026-12-24 on branch `feat/web-staff-assignment` (`c4de14c` + `"Cancel"` button label polish).
- **Verified scope:** Assigned check-in staff roster across all workshop statuses, debounced search + cursor load-more available staff, atomic batch assign (`<= 50`), single revoke confirmation, read-only/started gating, dialog backdrop close, balanced divider spacing, single search clear control, subtle avatar borders, EN/VI copy, and Light/Dark themes.

## Remaining Non-Blocking Checks

- Real browser zoom (200%) and screen-reader dialog focus certification.
