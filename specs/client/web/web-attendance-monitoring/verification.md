# Verification: Organizer Attendance Monitoring (`web-attendance-monitoring`)

> **Capability:** `web-attendance-monitoring`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API + additive `D-03` backend enrichment)  
> **Status:** `ACCEPTED` (human accepted on 2026-12-24 after live UI/SSE review and alignment fixes)  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Tasks Reference:** [tasks.md](tasks.md) revision 1 (`APPROVED`)

## Automated Verification Evidence

| Target | Command | Result |
| --- | --- | --- |
| Backend (`T1`) | `gradlew.bat :test --tests "com.unihub.workshop.attendances.*" --no-daemon` | `PASS` (`BUILD SUCCESSFUL in 29s`) |
| Web Formatting | `npm run format:check` (`apps/web`) | `PASS` (All matched files use Prettier code style) |
| Web Lint | `npm run lint` (`apps/web`) | `PASS` (0 errors, 0 warnings) |
| Web Typecheck | `npm run typecheck` (`apps/web`) | `PASS` |
| Web Unit & Component Tests | `npm test` (`apps/web`) | `PASS` (**75/75 test files, 481/481 tests**) |
| Web Production Build | `npm run build` (`apps/web`) | `PASS` (`built in 11.57s`) |

## Commits on `feat/web-attendance-monitoring`

- `2b29e4a` — `docs(web): approve web-attendance-monitoring spec and tasks`
- `3a8648c` — `feat(backend): enrich attendance summary recentScans with student` (`T1`)
- `52271f5` — `feat(web): add attendance client layer and shared SSE transport` (`T2`)
- `d859d2c` — `feat(web): add EN/VI copy for attendance monitoring` (`T3`)
- `6c1bb02` — `feat(web): build AttendanceMonitoringPage and subcomponents` (`T4`)
- `d1fa8ee` — `feat(web): wire attendance route and cross-link actions` (`T5`)
- `T6`/`T7` — `AttendanceMonitoringPage.test.tsx`, `retryAfterSeconds` cleanup, loop refactor, and verification records.

- `681524f` — `fix(web): align attendance layout, badge, and title with roster`
- `18d214e` — `perf(web): reuse single multiplexed SSE stream across routes`

## Human Acceptance (2026-12-24)

The user manually verified the integrated live behavior (KPIs, `recentScans` student enrichment, cross-links between `Registrations` and `Attendance`, aligned layout/stream badge/title, and shared multiplexed SSE hub staying `Live` across route transitions) and explicitly accepted `web-attendance-monitoring`.
