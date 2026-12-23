# Verification: Organizer Registration Roster (`web-registration-roster`)

> **Capability:** `web-registration-roster`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Branch:** `feat/web-registration-roster`  
> **Spec Revision:** [SPEC.md](SPEC.md) rev 1 (`APPROVED`)  
> **Tasks Revision:** [tasks.md](tasks.md) rev 1 (`APPROVED`)  
> **Date:** 2026-12-24

## Automated Verification Results

Executed from `apps/web/`:

| Command | Result | Details |
| --- | --- | --- |
| `npm run format:check` | PASS | All matched files use Prettier code style |
| `npm run lint` | PASS | 0 errors, 0 warnings |
| `npm run typecheck` | PASS | `tsc -b` exited with 0 |
| `npm test` | PASS | 71 test files passed (71), 465 tests passed (465) |
| `npm run build` | PASS | `vite build` succeeded (`dist/assets/index-pE0wEgU4.js` 930.20 kB, 1.11s) |

## New Test Coverage

- `src/features/registrations/model/roster.test.ts` (4 tests): UUID validation, `applyRegistrationUpdatedEvent` (including `capacity === 0` and negative seat clamping), `mergeRosterItems` deduplication.
- `src/features/registrations/data/http/rosterSse.test.ts` (4 tests): frame parsing, ignoring heartbeats / wrong `workshopId` / malformed JSON, missing-token fallback to `manual`, streaming split chunks with `Authorization: Bearer` header.
- `src/features/registrations/data/http/rosterService.test.ts` (4 tests): invalid UUID short-circuit, `200 OK` summary parsing, omitting `status` on `ALL` and mapping omitted `nextCursor` (`@JsonInclude(NON_NULL)`) to `null`, error mappings (`400`, `401`, `403`, `429`, network).
- `src/features/registrations/ui/roster/RegistrationRosterPage.test.tsx` (6 tests): KPI + roster load, status filter cursor reset, **Load more** deduplication, SSE `registration.updated` KPI update + refresh banner, `DRAFT` read-only banner, `401` session expiry.

## Human Acceptance (2026-12-24)

- **Status:** `ACCEPTED` (acceptance revision 1, branch `feat/web-registration-roster`).
- Manually verified against running backend including live SSE `registration.updated` updates (after `SecurityConfig` `DispatcherType.ASYNC` permitAll, `RealtimeRedisConfig` `@ConditionalOnBean` removal, and `rosterSse` 401 token refresh retry).
- UI refinements accepted: removed *"New registration updates are available."* banner, refined `Live`/`Connecting`/`Manual` badges, and switched table/card status badges to clean semantic pill chips without leading dots.
- `apps/backend`: `.\gradlew.bat :compileJava --quiet` passed (exit code 0).
- Real 200% zoom and assistive-technology checks remain pending.
