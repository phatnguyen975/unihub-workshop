# Task Plan: In-App Notification Inbox

> **Capability:** `web-notifications`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec:** [SPEC.md](SPEC.md) revision 1 (`APPROVED` on 2026-12-24)  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24.  
> **Branch:** `feat/web-notifications`

## Prerequisite Outputs

| Producer                  | Consumed Output                                               | Status   |
| ------------------------- | ------------------------------------------------------------- | -------- |
| `web-access`              | Session restoration, auth guard, `Shell.tsx` `header-actions` | Accepted |
| `web-ticket-wallet`       | `/tickets`, `/tickets/:id` routes for student deep links      | Accepted |
| `web-workshop-publishing` | `/organizer/workshops`, `/organizer/workshops/:id` routes     | Accepted |
| `web-staff-workshops`     | `/staff/workshops`, `/staff/workshops/:id` routes             | Accepted |
| Backend `notifications`   | 4 REST endpoints under `/api/v1/notifications` + SSE catalog  | Live     |

## Task Breakdown

| ID     | Task                                                                                                                                                                                                                                                                                                        | Scope / Files                                                                                                                                                                                                  | Depends On     | Verification                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------ |
| WN-T01 | **Models, event copy mapper, and safe deep-link resolver:** Define TypeScript types (`NotificationItem`, `NotificationPage`, `NotificationFilter`, `NotificationError`), EN/VI `eventKey` formatter (`D-04`), and role-aware allowlisted `actionUrl` resolver (`D-05`).                                     | `apps/web/src/features/notifications/model/` + unit tests                                                                                                                                                      | None           | Vitest unit tests for copy & URL safety    |
| WN-T02 | **Service contract and HTTP adapter:** Define `NotificationService` interface and implement HTTP adapter for `GET /unread-count`, `GET /notifications`, `PATCH /{id}/read`, `PATCH /read-all` using `shared/transport/http.ts`. Handle `400`/`401`/`403`/`404`/`429`/`500`/offline errors.                  | `apps/web/src/features/notifications/services/`, `data/http/`, `index.ts` + tests                                                                                                                              | WN-T01         | Vitest adapter tests covering all 4 routes |
| WN-T03 | **Shared notification context & SSE sync (`D-03`):** Create a lightweight provider/hook managing `unreadCount`, optimistic/monotonic read updates, and multiplexed SSE subscriptions (`notification.read`, `notification.new`) via `shared/transport/sse.ts`.                                               | `apps/web/src/features/notifications/ui/NotificationsProvider.tsx` (or hook) + tests                                                                                                                           | WN-T02         | Vitest tests for SSE sync & fallback       |
| WN-T04 | **Header bell button & popover (`D-02`):** Add `NotificationBell` component (unread badge capped at `99+`, popover previewing 5 items, mark read / mark all read, `Escape`/outside-click dismiss, **View all** link) and mount in `Shell.tsx` `header-actions` for authenticated users.                     | `apps/web/src/features/notifications/ui/NotificationBell.tsx`, `apps/web/src/app/layouts/Shell.tsx` + tests                                                                                                    | WN-T03         | Component tests + Shell tests              |
| WN-T05 | **Full `/notifications` inbox page & routing:** Build `NotificationsPage` (`All` / `Unread` tabs, keyset **Load more**, mark read / mark all read, empty/error/retry states, EN/VI + Light/Dark Tailwind v4 styling). Wire `/notifications` route in `AppRoutes.tsx`, `scenarioWiring.ts`, and `access.ts`. | `apps/web/src/features/notifications/ui/NotificationsPage.tsx`, `apps/web/src/app/routes/AppRoutes.tsx`, `apps/web/src/app/review/scenarioWiring.ts`, `apps/web/src/features/identity/model/access.ts` + tests | WN-T03         | Component tests for tabs, paging, errors   |
| WN-T06 | **Localization strings & verification:** Add all EN/VI keys to `src/shared/ui/en.json` and `src/shared/ui/vi.json`. Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` in `apps/web`. Record results in `verification.md`.                                    | `apps/web/src/shared/ui/{en,vi}.json`, `specs/client/web/web-notifications/verification.md`                                                                                                                    | WN-T04, WN-T05 | Full `apps/web` verify suite passes        |

## Execution Order

`WN-T01` → `WN-T02` → `WN-T03` → (`WN-T04` ‖ `WN-T05`) → `WN-T06`
