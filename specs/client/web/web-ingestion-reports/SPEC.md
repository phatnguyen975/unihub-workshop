# Capability: Student Ingestion Reject Reports

> **Capability:** `web-ingestion-reports`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Experience/UI baseline:** Experience map and delivery inventory revision 1; web UI baseline and foundation prototype revision 6 with the approved React access shell addendum (`72d1160`)  
> **Approval:** Human approved `SPEC.md` revision 1 and decisions `D-01`–`D-07` on 2026-12-24.

## Actors and Preconditions

`web-ingestion-reports` (`WS-22`) implements organizer journey `WJ-08` (`web-access` → `web-ingestion-reports`; `web-notifications` provides an alternate entry point). It lets an authenticated `ORGANIZER` inspect nightly student CSV ingestion job reports scoped to their own organization and download available rejection artifacts via short-lived pre-signed URLs.

- **Authenticated Organizer (`ORGANIZER` with valid `organization`):** Can list their organization's ingestion job reports (ordered newest first), inspect outcome metrics and source file metadata, and request a short-lived MinIO/S3 pre-signed download URL for any report where `artifactAvailable = true`.
- **Anonymous Visitor:** Cannot access organizer ingestion report routes; redirects via `web-access` (`/login?next=...`).
- **Student (`STUDENT`) and Staff (`STAFF`):** Cannot access organizer ingestion report routes; renders the standard access-denied status page.
- **Organizer without organization claim:** Renders the missing-organization fallback per `web-access` (`missingOrg`).
- **No write/admin controls:** No CSV upload, job retry, schedule control, or MinIO browser is provided.

### Entry and Exit Points

- **Entry:**
  - Organizer workspace sidebar (`Shell.tsx`) link to `/organizer/ingestion-reports`.
  - Direct URL navigation to `/organizer/ingestion-reports`.
  - Clicking a `FILE_COMPLETED` or `FILE_REJECTED` notification from the bell popover or `/notifications` (safe deep link per `D-06`).
- **Exit:**
  - Triggering a browser download for a reject artifact via the pre-signed URL (does not leave the report list).
  - Navigating to other organizer workspace sections (`/organizer/workshops`, `/organizer/members`), `/notifications`, `/account/settings`, or signing out.

### Consumed Prerequisites

| Producer Capability | Consumed Output                                                                                                                  | Approved Revision / Evidence                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `web-access`        | Session restoration, `ORGANIZER` role + organization guard, safe `?next=` return intent, session-expiry flow, workspace shell    | `SPEC.md` rev 1, accepted MOCK `72d1160`, accepted login/temp-password INTEGRATION (2026-12-15) |
| `web-notifications` | Alternate entry via `FILE_COMPLETED` / `FILE_REJECTED` notifications (`notificationLink.ts` allowlist to be extended per `D-06`) | `SPEC.md` rev 1, accepted INTEGRATION `7051174` (2026-12-24)                                    |

### Reference Sources

| Source                                                                                                                                                                          | Concern                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Product Overview](../../../../docs/product-overview.md) and [Product Features](../../../../docs/product-features.md)                                                           | `ingestion-reject-report` product scope and tenant isolation                             |
| [Experience Map](../../../../docs/client/web/experience-map.md) and [Delivery Catalog](../../../../docs/client/web/feature-delivery.md)                                         | `WS-22`, journey `WJ-08`, `operations` source ownership                                  |
| [Web UI Design](../../../../docs/client/web/ui-design.md)                                                                                                                       | Visual baseline, `WEB-UI-001`–`014`, Tailwind v4 utility conventions                     |
| [Web Source Structure](../../../../docs/client/web/source-structure.md)                                                                                                         | Feature boundaries under `src/features/` and composition under `src/app/`                |
| [Ingestion Reject Report Contract](../../../../contracts/http/features/ingestion-reject-report.md)                                                                              | Approved REST contract for `GET /api/v1/admin/ingestion-jobs` and `.../reject-artifact`  |
| [Server Ingestion Reject Report Spec](../../../../specs/server/ingestion-reject-report/SPEC.md)                                                                                 | Backend behavior, security, DB schema, error semantics                                   |
| [IngestionJobController.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/presentation/controllers/IngestionJobController.java)                        | Verified live controller for both read endpoints                                         |
| [ListIngestionJobsUseCaseImpl.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/application/usecases/ListIngestionJobsUseCaseImpl.java)                | Current `size` validation (`> 100` throws `400` instead of clamping — see `D-07`)        |
| [MinioArtifactPresignAdapter.java](../../../../apps/backend/src/main/java/com/unihub/workshop/workshops/infrastructure/storage/MinioArtifactPresignAdapter.java)                | Current `S3Presigner` config (missing path-style + public endpoint support — see `D-07`) |
| [FileCompletedNotificationHandler.java](../../../../apps/workers/src/main/java/com/unihub/workshop/workers/notifications/inbound/handler/FileCompletedNotificationHandler.java) | Current worker notification `actionUrl` (`/admin/import` — see `D-06`)                   |
| [FileRejectedNotificationHandler.java](../../../../apps/workers/src/main/java/com/unihub/workshop/workers/notifications/inbound/handler/FileRejectedNotificationHandler.java)   | Current worker notification `actionUrl` (`/admin/import` — see `D-06`)                   |

### Decision Record

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Status    | Gap Resolved |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------ |
| D-01 | **Direct integration mode:** Build directly with React + Tailwind CSS v4 against the live backend API (`INTEGRATION` mode). Skip deterministic mock build and plain HTML prototype stages (consistent with capabilities `12`–`21`).                                                                                                                                                                                                                                                                                                     | Confirmed | Mode         |
| D-02 | **Route, sidebar label & feature folder:** Add route `/organizer/ingestion-reports` (guarded for `ORGANIZER` with valid `organization`) and sidebar item **Ingestion reports** (VI: **Báo cáo import**) in `Shell.tsx`. Place client code in a dedicated `src/features/ingestion/` folder (`model/`, `services/`, `data/http/`, `ui/`, `index.ts`).                                                                                                                                                                                     | Confirmed | Architecture |
| D-03 | **Single list page with expandable detail dialog/panel (no separate detail route):** Because the backend has no `GET /api/v1/admin/ingestion-jobs/{jobId}` endpoint and the list item already carries all public fields, clicking a report row/card opens a clean detail dialog (`<dialog>`) displaying full `sourceFileKey`, outcome explanation, row counts (`processedRowCount`, `rejectedRowCount`), `completedAt`, artifact type (`SOURCE_FILE` / `ROW_REPORT` once fetched), and download/expiry actions.                         | Confirmed | Gap #3       |
| D-04 | **Pagination & outcome filter:** Use server cursor pagination (**Load more**, default `size=20`, no duplicate IDs). Because the backend does not accept query filters (`outcome` / date), keep filters simple as **client-side outcome chips** (`All` / `Completed` / `Completed with rejects` / `File rejected`) scoped to loaded items — with a clear note if more pages exist to load. No backend filter API change required.                                                                                                        | Confirmed | Gap #4       |
| D-05 | **Artifact download & expiry UX:** Clicking **Download** calls `GET /api/v1/admin/ingestion-jobs/{jobId}/reject-artifact` on demand to obtain a fresh pre-signed URL (`downloadUrl`, `expiresAt`). Immediately trigger download (or open in a safe new tab via `noopener,noreferrer`) **and** show the returned `artifactType` (`ROW_REPORT` / `SOURCE_FILE`), exact `expiresAt` timestamp, a **Download again / Refresh link** action when expired or needed, and clear error states (`404`, `429`, `500`, `503`).                     | Confirmed | Gap #5       |
| D-06 | **Notification deep-link alignment:** Extend `notificationLink.ts` `ALLOWLIST_BY_ROLE.ORGANIZER` to allow `/organizer/ingestion-reports`, and normalize the existing worker-emitted `/admin/import` path to `/organizer/ingestion-reports` for `FILE_COMPLETED`/`FILE_REJECTED` notifications. Also update `FileCompletedNotificationHandler.java` and `FileRejectedNotificationHandler.java` to emit `/organizer/ingestion-reports` for newly created notifications.                                                                   | Confirmed | Gap #6       |
| D-07 | **Backend alignment fixes (in-scope during implementation):** (a) Update `MinioArtifactPresignAdapter.java` to enable `pathStyleAccessEnabled(true)` (matching `S3StorageConfig`), support optional `aws.s3.public-url-base` (matching `MinioMediaStorageAdapter`) so browser downloads work when backend uses Docker hostname `minio:9000`, and declare `aws.s3.bucket` in `application.yml`. (b) Update `ListIngestionJobsUseCaseImpl.java` to clamp `size > 100` to `100` instead of throwing `400`, matching the approved contract. | Confirmed | Gap #1, #2   |

## Functional Requirements (FR)

| ID     | Observable Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-001 | Provide authenticated route `/organizer/ingestion-reports` restricted to `ORGANIZER` with a valid `organization` claim. Redirect anonymous visitors to `/login?next=/organizer/ingestion-reports`; show access-denied for `STUDENT`/`STAFF` and `missingOrg` when the organizer has no organization. Add sidebar navigation entry **Ingestion reports** in `Shell.tsx`.                                                                                                                    |
| FR-002 | On mount, fetch the first page of organization-scoped reports via `GET /api/v1/admin/ingestion-jobs?size=20`. Display a loading skeleton/indicator, and append subsequent pages when clicking **Load more** using `data.cursor.nextCursor` without duplicate IDs. Provide a manual **Refresh** button that resets to page 1.                                                                                                                                                               |
| FR-003 | Summarize each loaded report clearly in a responsive list (table on desktop `md+`, stacked cards on narrow mobile viewports `< md`): derived filename (basename of `sourceFileKey`), semantic outcome badge (`Completed`, `Completed with rejects`, or `File rejected`), `processedRowCount`, `rejectedRowCount`, localized `completedAt`, and artifact action.                                                                                                                            |
| FR-004 | Provide client-side filter chips (`All`, `Completed`, `With rejects`, `File rejected`) operating over the loaded reports (`D-04`). When a filter hides all currently loaded rows while `hasMore` is `true`, show a helpful message prompting the user to load more or clear the filter.                                                                                                                                                                                                    |
| FR-005 | Clicking a report opens an accessible detail dialog (`<dialog>`, `Escape`/backdrop close, restored focus) showing the full `sourceFileKey`, `id` (copyable reference ID), outcome badge with plain-language explanation, `processedRowCount`, `rejectedRowCount`, `completedAt`, and artifact availability status (`D-03`).                                                                                                                                                                |
| FR-006 | On reports where `artifactAvailable = true`, provide a **Download reject report** action (in both row/card and detail dialog) that calls `GET /api/v1/admin/ingestion-jobs/{jobId}/reject-artifact`. Disable the button while generating the URL to prevent duplicate calls. On success, display `artifactType` (`ROW_REPORT` or `SOURCE_FILE`), `expiresAt`, and initiate download safely (no navigation away, `noopener,noreferrer` fallback link visible if popup/download is blocked). |
| FR-007 | Track whether a previously generated pre-signed URL has expired (`now >= expiresAt`). When expired, mark the cached link as expired and allow one-click **Get fresh link** to call `GET .../reject-artifact` again. Never reuse an expired URL or accept arbitrary object keys.                                                                                                                                                                                                            |
| FR-008 | On reports where `artifactAvailable = false` (clean `COMPLETED` run with `rejectedRowCount = 0`), display a muted label ("No reject artifact") with no active download button and never call `GET .../reject-artifact`.                                                                                                                                                                                                                                                                    |
| FR-009 | Handle API errors distinctly with `role="alert"` and actionable recovery: `400` bad cursor (reset to page 1 with notice), `401` (trigger session expiry redirect to `/login?next=...`), `403` (access denied state), `404` on artifact endpoint (explain report or artifact is unavailable and refresh list), `429` (rate limit message with retry), `500`/`503`/network (recoverable error banner with **Retry**).                                                                        |
| FR-010 | Extend `notificationLink.ts` so `FILE_COMPLETED` / `FILE_REJECTED` notifications (both legacy `/admin/import` and `/organizer/ingestion-reports`) safely navigate `ORGANIZER` users to `/organizer/ingestion-reports` (`D-06`).                                                                                                                                                                                                                                                            |
| FR-011 | Support English (`EN` default) and Vietnamese (`VI`) via `useLocale()` and `Intl` date/number formatting. Never translate `sourceFileKey`, filenames, or UUIDs. Support Light and Dark themes using semantic Tailwind v4 tokens. Ensure mobile-first responsiveness at 320/390/768/1440 px with zero horizontal page overflow.                                                                                                                                                             |

## Business Rules (BR)

| ID     | Rule                                                                                                                                                                     | Source                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| BR-001 | Only an authenticated `ORGANIZER` can access `/organizer/ingestion-reports` or call `/api/v1/admin/ingestion-jobs*`. Organization scoping comes strictly from `jwt.org`. | Contract §1–§3, Server FR-01–FR-03            |
| BR-002 | Report list is strictly read-only. No CSV upload, deletion, retry, or scheduling controls exist on this page.                                                            | Product features, `feature-delivery.md`, Spec |
| BR-003 | Clients must never send arbitrary MinIO/S3 object keys or construct pre-signed URLs manually; download URLs come strictly from `GET .../reject-artifact`.                | Contract §3, Server FR-14, BR-05              |
| BR-004 | `artifactAvailable = false` correlates with `404 Not Found` on the artifact endpoint; UI must prevent invoking download when unavailable.                                | Contract §6                                   |
| BR-005 | A `404` response on `reject-artifact` does not distinguish between missing report, another organization's report, or missing artifact (prevents enumeration).            | Contract §3, Server BR-04                     |
| BR-006 | Pre-signed URLs are short-lived (default 15 minutes). The client tracks `expiresAt` strictly from the server response and requests a fresh URL once expired.             | Contract §3, Server BR-06                     |
| BR-007 | Keyset pagination uses opaque `nextCursor` values from the server response and does not fabricate offsets or reorder items client-side.                                  | Contract §2–§3                                |

## User Flow and UI State Matrix

| Scenario | Screen / State                                                            | Expected Behavior                                                                                                                                   | Rule References            |
| -------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| WIR-01   | Initial load (reports exist)                                              | Loading skeleton displays, then newest-first list renders with filename, outcome badge, processed/rejected counts, `completedAt`, and actions.      | WEB-UI-004/005             |
| WIR-02   | Empty state (0 reports for organization)                                  | Shows calm empty state explaining nightly CSV import reports will appear here after the first run. No error banner.                                 | WEB-UI-005/006             |
| WIR-03   | Pagination (**Load more**)                                                | Appends next page without duplicate IDs; button shows loading state and disables until done; disappears when `hasMore = false`.                     | WEB-UI-005                 |
| WIR-04   | Client-side outcome filter chips                                          | Filters loaded rows cleanly (`All`, `Completed`, `With rejects`, `File rejected`). Shows clear-filter/load-more cue when filtered list is empty.    | WEB-UI-005/006             |
| WIR-05   | Open report detail dialog                                                 | Displays full `sourceFileKey`, report ID (with copy feedback), outcome explanation, counts, timestamp, and artifact status/download.                | WEB-UI-005/006             |
| WIR-06   | Clean run (`artifactAvailable = false`)                                   | Shows `Completed` badge and muted "No reject artifact" text; no download button and no artifact API request.                                        | BR-004, FR-008             |
| WIR-07   | Download artifact (`ROW_REPORT` / `SOURCE_FILE`)                          | Calls `GET .../reject-artifact`, shows loading state, triggers download, displays `artifactType`, `expiresAt`, and direct fallback link.            | FR-006, `D-05`             |
| WIR-08   | Pre-signed link expired (`now >= expiresAt`)                              | Visually marks link expired and offers **Get fresh link** to call `GET .../reject-artifact` again.                                                  | FR-007, BR-006             |
| WIR-09   | Error handling (`400`, `401`, `403`, `404`, `429`, `500`, `503`, offline) | `400` resets cursor; `401` redirects to login; `403` shows denied; `404` on artifact refreshes list; `429`/`500`/`503`/offline show retry banner.   | FR-009, WEB-UI-002/005     |
| WIR-10   | Entry via `FILE_COMPLETED` / `FILE_REJECTED` notif                        | Clicking notification in bell popover or `/notifications` safely routes `ORGANIZER` to `/organizer/ingestion-reports`.                              | FR-010, `D-06`             |
| WIR-11   | Responsive (320/390/768/1440 px), EN/VI, Light/Dark                       | Stacked cards on mobile, clean table on `md+`, zero horizontal overflow, visible focus rings, accessible labels and `role="alert"`/`role="status"`. | WEB-UI-001/003/006/007/012 |

## Data, Action and Error Requirements

### Wire Endpoints Consumed

1. **`GET /api/v1/admin/ingestion-jobs?cursor=&size=20`**
   - Response `data.items[]`: `{ id, sourceFileKey, outcome, processedRowCount, rejectedRowCount, completedAt, artifactAvailable }`
   - Response `data.cursor`: `{ nextCursor?, hasMore }`
2. **`GET /api/v1/admin/ingestion-jobs/{jobId}/reject-artifact`**
   - Response `data`: `{ jobId, artifactType, downloadUrl, expiresAt }`

### Proposed Backend / Worker Alignment (`D-06`, `D-07`)

1. **`MinioArtifactPresignAdapter.java`:** Add `serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())` and support optional `aws.s3.public-url-base` URL rewriting (preserving signature/path or presigning against public endpoint when configured — to be verified against MinIO local during implementation).
2. **`application.yml`:** Add explicit `aws.s3.bucket: ${AWS_S3_BUCKET:unihub-csv-drops}` and `aws.s3.public-url-base: ${AWS_S3_PUBLIC_URL_BASE:}` documentation/config bindings.
3. **`ListIngestionJobsUseCaseImpl.java`:** Clamp `size > 100` to `100` instead of throwing `400`, matching `contracts/http/features/ingestion-reject-report.md`.
4. **`FileCompletedNotificationHandler.java` & `FileRejectedNotificationHandler.java`:** Change hardcoded `actionUrl` from `"/admin/import"` to `"/organizer/ingestion-reports"`.

## Acceptance Criteria

| ID     | Given / When / Then                                                                                                                                              | Coverage                            |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| AC-001 | Given an `ORGANIZER` with valid org, when opening `/organizer/ingestion-reports`, then newest-first reports load with metrics, badges, and cursor **Load more**. | FR-001–003, WIR-01/03 · Unit/manual |
| AC-002 | Given an empty org or client-side outcome filter with zero matches, then calm empty/filter states render with clear actions.                                     | FR-004, WIR-02/04 · Unit/component  |
| AC-003 | Given a report item, when clicking to inspect details, then the accessible dialog shows full `sourceFileKey`, ID copy, counts, timestamp, and artifact status.   | FR-005, WIR-05 · Unit/component     |
| AC-004 | Given `artifactAvailable = true`, when downloading, then `GET .../reject-artifact` returns `downloadUrl`/`expiresAt`, tracks expiry, and refreshes on demand.    | FR-006/007, WIR-07/08 · Unit/manual |
| AC-005 | Given `artifactAvailable = false`, then no download button is active and no artifact request is sent.                                                            | FR-008, WIR-06 · Unit/component     |
| AC-006 | Given `400`/`401`/`403`/`404`/`429`/`500`/`503`/offline errors, then each renders the matching recovery or redirect behavior.                                    | FR-009, WIR-09 · Unit/component     |
| AC-007 | Given a `FILE_COMPLETED` or `FILE_REJECTED` notification (legacy `/admin/import` or `/organizer/ingestion-reports`), then clicking routes safely to the page.    | FR-010, WIR-10 · Unit/component     |
| AC-008 | Given EN/VI, Light/Dark, and 320/390/768/1440 px viewports, then layout is mobile-first, keyboard-accessible, and has zero horizontal overflow.                  | FR-011, WIR-11 · Visual/manual      |

## Out of Scope and Dependencies

- **Out of Scope:** CSV upload UI, manual job triggering or scheduling controls, server-side outcome/date filtering endpoints, parsing/previewing CSV contents inside the browser, MinIO bucket browsing, deterministic mock build, and plain HTML prototype.
- **Next Step:** After human confirms `SPEC.md` revision 1 and decisions `D-01`–`D-07`, proceed to `specs/client/web/web-ingestion-reports/tasks.md` (plan).
