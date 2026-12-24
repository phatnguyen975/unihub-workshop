# Verification: In-App Notification Inbox

> **Capability:** `web-notifications`  
> **Platform/Mode:** Web / `INTEGRATION`  
> **Branch:** `feat/web-notifications`  
> **Spec:** [SPEC.md](SPEC.md) rev 1 (`APPROVED` 2026-12-24)  
> **Tasks:** [tasks.md](tasks.md) rev 1 (`WN-T01`–`WN-T06`)

## Automated Verification

Executed on `apps/web` (`feat/web-notifications`):
- `npm run lint` — **PASSED** (0 errors, 0 warnings)
- `npm run typecheck` — **PASSED**
- `npm test` — **PASSED** (`84` test files, `508` tests passed)
- `npm run build` — **PASSED** (`dist/` built cleanly)

Executed on `apps/backend`:
- `.\gradlew.bat :test --tests "com.unihub.workshop.notifications.*" --no-daemon` — **PASSED**

## Task Commits

- `a6c2614` — `docs(web): approve web-notifications spec and task plan`
- `b8f549a` — `feat(web): add notification models, copy mapper and link guard` (`WN-T01`)
- `ac0dee3` — `feat(web): add notification service contract and HTTP adapter` (`WN-T02`)
- `021b83d` — `feat(web): add NotificationsProvider with SSE sync` (`WN-T03`)
- `208fe96` — `feat(web): add NotificationBell popover to header shell` (`WN-T04`)
- `ce54502` — `feat(web): add /notifications inbox page, routing and i18n` (`WN-T05`)
- `d0d12a4` — `fix(web): resolve lint rules and record WN-T06 verification` (`WN-T06`)
- `345c290` — `fix(web): send bearer auth header on notification requests`
- `f085f81` — `style(web): polish notification disabled cursor, chips and check button`
- `ae7fbef` — `fix(web): reset NotificationsProvider state when switching accounts`
- `ec60ea9` — `fix(web): accumulate read notification IDs across mark-read actions`
- `7051174` — `style(web): tighten spacing above notification Load more button`

## Human Integration Acceptance (2026-12-24)

**Decision:** `ACCEPTED` (revision 1) on branch `feat/web-notifications` (`7051174`).  
Manually verified by the user across authenticated roles: header bell unread badge and popover, `/notifications` inbox (`All`/`Unread` filter chips, cursor pagination **Load more**), live SSE sync, account switching isolation, sequential mark-read persistence, and UI polish.
