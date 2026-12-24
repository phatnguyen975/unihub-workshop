# Tasks: Student Ingestion Reject Reports (`web-ingestion-reports`)

> **Capability:** `web-ingestion-reports`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Contract Reference:** [ingestion-reject-report.md](../../../../contracts/http/features/ingestion-reject-report.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-24; ready for implementation (`T1`–`T6`).

## Execution Order & Dependencies

```text
T1 (Backend & Worker alignment: MinIO path-style + public URL base, size clamping, notification actionUrl + tests)
  └─> T2 (Web feature scaffold: models, pure helpers, service contract, HTTP adapter & app composition)
        ├─> T3 (EN/VI copy, route guards, Shell sidebar navigation & notification deep-link alignment)
        │     └─> T4 (IngestionReportsPage: responsive list/cards, filter chips, cursor Load more, states)
        │           └─> T5 (IngestionReportDetailDialog + on-demand artifact download & expiry tracking)
        └─> T6 (Verification, quality gates, responsive/theme/a11y review & delivery records)
```

- `T1` fixes the verified backend and worker gaps (`D-06`, `D-07`) without changing the public API contract shape.
- No mock service fake and no plain HTML prototype are built (`D-01`).
- No CSV upload, job retry, schedule control, or separate detail route is added (`D-03`, `BR-002`).

---

## Task Breakdown

### T1 — Backend & Worker Alignment (`D-06`, `D-07`)

- **Goal:** Ensure MinIO pre-signed URLs work reliably in local/Docker browsers, align `size > 100` clamping with the approved HTTP contract, and emit the real web route `/organizer/ingestion-reports` from ingestion notification handlers.
- **Depends on:** None
- **File Scope:**
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/infrastructure/storage/MinioArtifactPresignAdapter.java` (enable `S3Configuration.builder().pathStyleAccessEnabled(true).build()`; support optional `aws.s3.public-url-base` endpoint override for browser-reachable pre-signed URLs)
  - `apps/backend/src/main/resources/application.yml` (declare `aws.s3.bucket: ${AWS_S3_BUCKET:unihub-csv-drops}` and `aws.s3.public-url-base: ${AWS_S3_PUBLIC_URL_BASE:}`)
  - `apps/backend/src/main/java/com/unihub/workshop/workshops/application/usecases/ListIngestionJobsUseCaseImpl.java` (clamp `size > 100` to `100` instead of throwing `400`, keep `< 1` as `400`)
  - `apps/backend/src/test/java/com/unihub/workshop/workshops/application/usecases/ListIngestionJobsUseCaseImplTest.java` (update/add test for clamping `size > 100` to `100`)
  - `apps/backend/src/test/java/com/unihub/workshop/workshops/infrastructure/storage/MinioArtifactPresignAdapterTest.java` (new unit test covering path-style & public URL base presigning)
  - `apps/workers/src/main/java/com/unihub/workshop/workers/notifications/inbound/handler/FileCompletedNotificationHandler.java` (`"/admin/import"` → `"/organizer/ingestion-reports"`)
  - `apps/workers/src/main/java/com/unihub/workshop/workers/notifications/inbound/handler/FileRejectedNotificationHandler.java` (`"/admin/import"` → `"/organizer/ingestion-reports"`)
  - Corresponding worker handler unit tests (`FileCompletedNotificationHandlerTest.java`, `FileRejectedNotificationHandlerTest.java`)
- **Acceptance (`SPEC.md`):** `D-06`, `D-07`, `AC-004`, `AC-007`
- **Verification:** Run targeted backend tests (`gradlew.bat :test --tests "com.unihub.workshop.workshops.*Ingestion*" --tests "com.unihub.workshop.workshops.*Presign*" --no-daemon`) and worker handler tests (`gradlew.bat :test --tests "com.unihub.workshop.workers.notifications.inbound.handler.File*" --no-daemon`).

### T2 — Web Feature Scaffold, Models, HTTP Adapter & Composition

- **Goal:** Create `apps/web/src/features/ingestion/` following `source-structure.md` (`model/`, `services/`, `data/http/`, `index.ts`) with strict TypeScript types, pure helpers (outcome classification, filename extraction from `sourceFileKey`, filter matching, expiry check, duplicate-free page merging), service interface, HTTP adapter over `AuthorizedApi`, and wire it into `app/services/composition.ts` and `app/review/scenarioWiring.ts`.
- **Depends on:** `T1` (contract alignment)
- **File Scope:**
  - `apps/web/src/features/ingestion/model/ingestion.ts` (+ `ingestion.test.ts`)
  - `apps/web/src/features/ingestion/services/contract.ts`
  - `apps/web/src/features/ingestion/data/http/ingestionReportService.ts` (+ `ingestionReportService.test.ts`)
  - `apps/web/src/features/ingestion/data/http/index.ts`
  - `apps/web/src/features/ingestion/index.ts`
  - `apps/web/src/app/services/composition.ts`
  - `apps/web/src/app/review/scenarioWiring.ts`
- **Acceptance (`SPEC.md`):** `FR-002`, `FR-003`, `FR-006`–`FR-009`, `BR-001`–`BR-007`, `AC-001`, `AC-004`–`AC-006`
- **Verification:** Unit tests covering:
  - `sourceFileKey` basename extraction, outcome classification (`COMPLETED_CLEAN`, `COMPLETED_WITH_REJECTS`, `FILE_REJECTED`), client-side filter chips, cursor page merge without duplicate IDs, and `isArtifactUrlExpired`.
  - `listIngestionJobs` success/empty/cursor/error mapping (`400`, `401`, `403`, `429`, `500`, `503`, offline).
  - `getRejectArtifactUrl` success (`ROW_REPORT`, `SOURCE_FILE`, `downloadUrl`, `expiresAt`) and error mapping (`400`, `401`, `403`, `404`, `429`, `500`, `503`, offline).

### T3 — EN/VI Copy, Route Guards, Shell Sidebar & Notification Deep Link

- **Goal:** Add bilingual EN/VI strings, protect `/organizer/ingestion-reports` for `ORGANIZER` with valid `organization`, add the **Ingestion reports** link to the organizer sidebar in `Shell.tsx`, register the route and document title in `AppRoutes.tsx`, and update `notificationLink.ts` to allow `/organizer/ingestion-reports` and normalize legacy `/admin/import` notifications.
- **Depends on:** `T2`
- **File Scope:**
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
  - `apps/web/src/features/identity/model/access.ts` (+ `access.test.ts`)
  - `apps/web/src/features/notifications/model/notificationLink.ts` (+ `notification.test.ts`)
  - `apps/web/src/app/layouts/Shell.tsx` (+ `Shell.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx`
- **Acceptance (`SPEC.md`):** `FR-001`, `FR-010`, `FR-011`, `D-02`, `D-06`, `AC-007`
- **Verification:** Unit tests for `requiredRole`/`safeDestination` (`/organizer/ingestion-reports`), `resolveSafeNotificationRoute` (both `/organizer/ingestion-reports` and legacy `/admin/import` for `ORGANIZER`; rejected for `STUDENT`/`STAFF`), and `Shell` organizer sidebar link visibility.

### T4 — `IngestionReportsPage` (Responsive List/Cards, Filter Chips & Pagination)

- **Goal:** Build the main read-only organizer ingestion reports page using Tailwind CSS v4 mobile-first utilities (`md:` table on desktop, stacked cards on mobile `< md`), header with **Refresh** button, subtle KPI summary strip (loaded count, with rejects, file rejected), client-side outcome filter chips (`All`, `Completed`, `With rejects`, `File rejected`), semantic status badges (`statusTone`), **Load more** cursor pagination, calm empty/filtered-empty states, loading skeleton, and distinct error banners (`400` cursor reset, `401` session expiry redirect, `403`, `429`, `500`/`503`/offline with **Retry**).
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/features/ingestion/ui/IngestionReportsPage.tsx` (+ `IngestionReportsPage.test.tsx`)
  - `apps/web/src/features/ingestion/index.ts`
  - `apps/web/src/app/routes/AppRoutes.tsx` (replace placeholder with `IngestionReportsPage`)
- **Acceptance (`SPEC.md`):** `FR-002`–`FR-004`, `FR-008`, `FR-009`, `FR-011`, `WIR-01`–`WIR-04`, `WIR-06`, `WIR-09`, `WIR-11`, `AC-001`, `AC-002`, `AC-005`, `AC-006`, `AC-008`
- **Verification:** Component tests covering initial load, empty state, **Load more** pagination without duplicate IDs, outcome filter chips (including empty-after-filter cue when `hasMore`), **Refresh**, `400` cursor reset, `401` redirect, and `429`/`500`/offline retry.

### T5 — `IngestionReportDetailDialog` & On-Demand Artifact Download/Expiry

- **Goal:** Build the accessible native `<dialog>` for inspecting a single report's full context (`sourceFileKey`, copyable report `id`, outcome badge + plain-language description, `processedRowCount`, `rejectedRowCount`, `completedAt`, artifact availability) and wire the shared on-demand artifact download controller into both list rows/cards and the dialog: disable while fetching, trigger safe download (`noopener,noreferrer`) on `200`, show returned `artifactType` (`ROW_REPORT` / `SOURCE_FILE`), exact `expiresAt` timestamp, fallback direct link, expired link badge + **Get fresh link** action once `now >= expiresAt`, and `404` handling that refreshes the list.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/ingestion/ui/IngestionReportDetailDialog.tsx` (+ `IngestionReportDetailDialog.test.tsx`)
  - `apps/web/src/features/ingestion/ui/useArtifactDownload.ts` (+ `useArtifactDownload.test.ts` or tested through page/dialog tests)
  - `apps/web/src/features/ingestion/ui/IngestionReportsPage.tsx` (wire dialog + download button state)
- **Acceptance (`SPEC.md`):** `FR-005`–`FR-009`, `BR-003`–`BR-006`, `D-03`, `D-05`, `WIR-05`–`WIR-09`, `AC-003`–`AC-006`
- **Verification:** Component tests covering dialog open/close/Escape/backdrop/focus restoration, ID copy toast, `artifactAvailable = false` (no button, no API call), `artifactAvailable = true` download flow (`ROW_REPORT` & `SOURCE_FILE`), `expiresAt` expiry transition + **Get fresh link**, `404` list refresh, and `429`/`500`/`503` error feedback.

### T6 — Verification, Quality Gates & Delivery Records

- **Goal:** Run formatting, linting, TypeScript checks, unit/component tests, and production build; run targeted backend/worker tests; perform responsive (320/390/768/1440 px), EN/VI, Light/Dark, and keyboard/a11y review; and record evidence and acceptance status in `verification.md` and `docs/client/web/feature-delivery.md`.
- **Depends on:** `T5`
- **File Scope:**
  - `specs/client/web/web-ingestion-reports/verification.md` (new)
  - `docs/client/web/feature-delivery.md` (update status once accepted by human)
- **Acceptance (`SPEC.md`):** `AC-001`–`AC-008`
- **Verification:**
  - `apps/web`: `npm run format`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
  - `apps/backend` & `apps/workers`: targeted JUnit tests from `T1`
  - Manual verification against live backend + MinIO (downloading real `ROW_REPORT` and `SOURCE_FILE` artifacts, verifying expired URL refresh, notification deep link, EN/VI, Light/Dark, 320–1440 px).
