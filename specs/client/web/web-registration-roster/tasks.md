# Tasks: Organizer Registration Roster (`web-registration-roster`)

> **Capability:** `web-registration-roster`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [workshop-registration-monitoring-and-roster.md](../../../../contracts/http/features/workshop-registration-monitoring-and-roster.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24; ready for implementation (`T1`–`T6`).

## Execution Order & Dependencies

```text
T1 (Client models, pure helpers, service contract, HTTP adapter & SSE stream helper)
  └─> T2 (Bilingual EN/VI copy for roster KPIs, filters, table/cards, SSE indicator & errors)
        └─> T3 (RegistrationRosterPage UI components + tests: KPI strip, filters, table/cards, SSE banner)
              └─> T4 (App route wiring, composition & entry actions in workshop detail/list)
                    └─> T5 (Unit/component tests across route, service, SSE & responsive states)
                          └─> T6 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- Both REST endpoints (`GET /api/v1/admin/workshops/{workshopId}/registrations/summary`, `GET /api/v1/admin/workshops/{workshopId}/registrations`) and the SSE endpoint (`GET /api/v1/stream/events` with `registration.updated` payload) are already implemented in `apps/backend/`; no blocking backend code changes are required per `SPEC.md` `D-04`, `D-05`, and `D-06`.
- All roster models, contracts, HTTP/SSE adapters, and page components live under `apps/web/src/features/registrations/` (matching `feature-delivery.md` **Source Owner:** `registrations`); cross-feature composition lives in `apps/web/src/app/`.
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Client Models, Helpers, Service Contract, HTTP Adapter & SSE Helper

- **Goal:** Add organizer registration roster types, pure helpers, service contract, HTTP adapter, and `fetch()` SSE stream parser/subscriber inside `src/features/registrations/`:
  - Model (`model/roster.ts`):
    - Types: `RegistrationRosterStatus` (`"PENDING" | "CONFIRMED" | "CANCELED" | "FAILED"`), `RosterStatusFilter` (`"ALL" | RegistrationRosterStatus`), `WorkshopRegistrationSummary`, `AttendeeRosterStudent`, `AttendeeRosterItem`, `RosterPage`, `RegistrationUpdatedEvent`, `RosterStreamState` (`"connecting" | "live" | "reconnecting" | "manual"`).
    - Pure helpers:
      - `applyRegistrationUpdatedEvent(summary, event)`: merges incoming 6-field SSE payload and computes `occupancyPercentage` rounded to 2 d.p. (`0` when `capacity <= 0`).
      - `mergeRosterItems(existing, incoming)`: appends cursor-paged items deduplicated by registration `id`.
      - `isValidRosterUuid(id)`: validates UUID format before issuing requests.
  - Service contract (`services/rosterContract.ts`):
    - `RegistrationRosterErrorCode` (`"invalid-id" | "invalid-cursor" | "unauthorized" | "forbidden" | "not-found" | "validation" | "rate-limited" | "offline" | "unavailable"`).
    - `RegistrationRosterService`: `getSummary(workshopId, signal?)`, `getRoster(workshopId, query?, signal?)`, `subscribeUpdates(workshopId, handlers, signal)`.
  - HTTP & SSE adapter (`data/http/rosterService.ts` + `data/http/rosterSse.ts`):
    - `getSummary` → `GET /api/v1/admin/workshops/{workshopId}/registrations/summary`.
    - `getRoster` → `GET /api/v1/admin/workshops/{workshopId}/registrations?size=20[&status=...][&cursor=...]`. Omit `status` when `"ALL"` / undefined. Map omitted `cursor.nextCursor` (from `@JsonInclude(NON_NULL)`) to `null`.
    - `subscribeUpdates` → `fetch()` stream to `GET /api/v1/stream/events` with `Authorization: Bearer <JWT>`, `Accept: text/event-stream`, and `AbortController` cleanup. Parse SSE frames incrementally (`event:` / `data:` lines separated by blank line), filter `registration.updated` events matching `workshopId`, validate the 6 numeric/string fields safely, and invoke `onEvent` / `onStateChange`. Never put JWT in query params.
    - Map `400` (invalid UUID vs invalid cursor), `401`, `403`, `404`, `422`, `429`, and network/offline errors cleanly.
- **Depends on:** None
- **File Scope:**
  - `apps/web/src/features/registrations/model/roster.ts` (+ `roster.test.ts`)
  - `apps/web/src/features/registrations/services/rosterContract.ts`
  - `apps/web/src/features/registrations/data/http/rosterSse.ts` (+ `rosterSse.test.ts`)
  - `apps/web/src/features/registrations/data/http/rosterService.ts` (+ `rosterService.test.ts`)
  - `apps/web/src/features/registrations/data/http/index.ts`
  - `apps/web/src/features/registrations/index.ts`
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-008`, `BR-001`–`BR-007`, `AC-003`–`AC-007`
- **Verification:** Unit tests for `applyRegistrationUpdatedEvent` (including `capacity === 0`), `mergeRosterItems`, SSE chunk parsing (split chunks, multi-line/comment heartbeats, malformed JSON ignored, wrong `workshopId` ignored), and `rosterService` HTTP mappings (omitted `nextCursor`, `status` omitted on `ALL`, `400`/`401`/`403`/`404`/`422`/`429`/offline).

### T2 — Bilingual EN/VI Copy

- **Goal:** Add natural English and Vietnamese copy keys for:
  - Page title, back link, workshop header metadata, `DRAFT` read-only notice.
  - KPI strip labels (**Confirmed**, **Pending**, **Available seats**, **Capacity**, **Occupancy**, **Last updated**), empty-activity hint.
  - Status filter labels (**All**, **Confirmed**, **Pending**, **Canceled**, **Failed**) and **Show all** reset button.
  - Table column headers (**Student**, **Student number**, **Status**, **Amount**, **Registered at**), **Free** price label, registration status badge labels.
  - **Load more** / loading state, **Refresh** / refreshing state, SSE connection indicator (`Live`, `Reconnecting`, `Manual`) and stale-update banner (**"New updates available — Refresh list"**).
  - Empty states (no registrations yet vs no matching status), error states (`not-found`/`forbidden`, `rate-limited`, `offline`, generic load error, load-more error, invalid cursor recovery).
  - **Registrations** entry action label on `AdminWorkshopDetailPage` and **View roster** row action label/tooltip on `AdminWorkshopListPage`.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-010`, `WRR-10`, `AC-008`
- **Verification:** Valid JSON and exact key parity between `en.json` and `vi.json`.

### T3 — `RegistrationRosterPage` & Subcomponents

- **Goal:** Build the mobile-first, React + Tailwind CSS v4 organizer roster page inside `src/features/registrations/ui/roster/`:
  - `RosterStatusBadge.tsx`: semantic status badge for `CONFIRMED`, `PENDING`, `CANCELED`, `FAILED`.
  - `RosterSummaryCards.tsx`: 4 KPI cards (**Confirmed**, **Pending**, **Available seats**, **Occupancy %** with accessible `role="progressbar"` over `capacity`) + **Last updated** timestamp (`formatDateTime`).
  - `RegistrationRosterPage.tsx`:
    - Header with back link to `/organizer/workshops/:id`, workshop title/schedule/status context slot, SSE connection indicator (`Live` / `Reconnecting` / `Manual`), and **Refresh** button.
    - Optional `DRAFT` read-only banner when workshop status is `DRAFT`.
    - Dismissible stale-update banner when SSE `registration.updated` arrives (**Refresh list** button).
    - Accessible **Status filter** chip/tab bar (`aria-pressed`) for `All` / `Confirmed` / `Pending` / `Canceled` / `Failed`; changing status resets cursor, aborts in-flight requests, and loads page 1.
    - Responsive roster list: semantic `<table>` on `md:` (`>= 768px`) and stacked cards on narrow mobile viewports (`< 768px`), displaying `fullName`, `studentNumber`, `email`, status badge, formatted price (`Free` or `Intl.NumberFormat`), and `registeredAt`.
    - **Load more** pagination button with inline loading state and inline error retry preserving existing rows.
    - Tailored empty states (no registrations vs no matching status with **Show all**).
    - Error views for `invalid-id`/`not-found`/`forbidden`, `rate-limited`/`offline`/generic errors (`role="alert"` + **Retry**), and `401` redirect via `onSessionExpired`.
    - Cleans up all `AbortController`s (HTTP + SSE) on unmount or `workshopId` change.
- **Depends on:** `T1`, `T2`
- **File Scope:**
  - `apps/web/src/features/registrations/ui/roster/RosterStatusBadge.tsx`
  - `apps/web/src/features/registrations/ui/roster/RosterSummaryCards.tsx`
  - `apps/web/src/features/registrations/ui/roster/RegistrationRosterPage.tsx`
  - `apps/web/src/features/registrations/index.ts`
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-010`, `BR-001`–`BR-007`, `WRR-01`–`WRR-10`, `AC-001`–`AC-008`
- **Verification:** Covered by `T5` component tests and `T6` visual/responsive verification at `320`/`390`/`768`/`1440` px.

### T4 — App Composition, Route Wiring & Entry Actions

- **Goal:** Wire `registrationRosterService` into app composition, register `/organizer/workshops/:id/registrations`, and add entry links from workshop detail and list pages:
  - Wire `registrationRosterService` (using the same authenticated `apiClient` / base URL + access token getter) in `src/app/services/runtimeApp.ts` / `composition.ts` / `scenarioWiring.ts`.
  - Add `/organizer/workshops/:id/registrations` route in `src/app/routes/AppRoutes.tsx` under the existing `ORGANIZER` + `organization` guard, passing workshop context loaded via `adminWorkshopService.get`.
  - Add a **Registrations** link button on `AdminWorkshopDetailPage.tsx` when `workshop.status !== "DRAFT"` linking to `/organizer/workshops/${workshop.id}/registrations` (`D-02`, `D-03`).
  - Add a **View roster** icon link (`ClipboardList` from `lucide-react`) on `AdminWorkshopListPage.tsx` rows when `workshop.status !== "DRAFT"` linking to `/organizer/workshops/${workshop.id}/registrations`.
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/app/services/composition.ts` / `runtimeApp.ts` / `scenarioWiring.ts`
  - `apps/web/src/app/routes/AppRoutes.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`, `D-02`, `D-03`, `D-07`, `AC-001`
- **Verification:** Component tests on `AdminWorkshopDetailPage` and `AdminWorkshopListPage` confirming link visibility (shown for `PUBLISHED`/`COMPLETED`/`CANCELED`, hidden for `DRAFT`) and route target.

### T5 — Component & Integration-Boundary Tests

- **Goal:** Add focused component tests verifying all acceptance criteria and edge cases:
  - `RegistrationRosterPage.test.tsx`: initial load (KPIs + page 1 roster), empty state (`All` vs filtered + **Show all**), status filter change (cursor reset + abort stale request), **Load more** append + deduplication + inline retry on error, **Refresh** reload, SSE `registration.updated` live KPI update + refresh banner + clear on refresh, SSE failure graceful degradation to `Manual`, `DRAFT` read-only banner, `400`/`403`/`404` fallback, `401` session expiry, `429`/offline retry.
  - Update `AdminWorkshopDetailPage.test.tsx` and `AdminWorkshopListPage.test.tsx` for the **Registrations** / **View roster** links and `DRAFT` hiding.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/registrations/ui/roster/RegistrationRosterPage.test.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopDetailPage.test.tsx`
  - `apps/web/src/features/workshops/ui/admin/AdminWorkshopListPage.test.tsx`
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-008`
- **Verification:** All new and existing Vitest suites pass with zero regressions.

### T6 — Verification, Quality Gates & Delivery Records

- **Goal:** Run full verification checks, review quality/accessibility/responsiveness, and record results:
  - Run `npm run format`, `npm run format:check`, and `npm run verify` in `apps/web/`.
  - Check live backend integration behavior (if local backend is running) and document what was verified vs pending manual checks.
  - Verify EN/VI localization, Light/Dark contrast, keyboard/focus, progressbar/filter ARIA semantics, and mobile-first layout across `320`/`390`/`768`/`1440` px.
  - Create `specs/client/web/web-registration-roster/verification.md` and update `docs/client/web/feature-delivery.md` upon acceptance.
- **Depends on:** `T5`
- **File Scope:**
  - `specs/client/web/web-registration-roster/verification.md`
  - `docs/client/web/feature-delivery.md`
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-008`
- **Verification:** Record exact commands, test counts, build output, live checks, and any pending manual checks.
