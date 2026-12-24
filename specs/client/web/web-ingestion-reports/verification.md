# Verification: Student Ingestion Reject Reports (`web-ingestion-reports`)

> **Capability:** `web-ingestion-reports`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Spec:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) revision 1 (`APPROVED`)  
> **Branch:** `feat/web-ingestion-reports`  
> **Status:** `ACCEPTED` (human acceptance revision 1 on 2026-12-24 after UI polish `dab07c4`)

## Automated Checks Executed (2026-12-24)

| Scope                    | Command                                                                                                                                                                                                                        | Result                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| Backend (`apps/backend`) | `.\gradlew.bat :test --tests "com.unihub.workshop.workshops.application.usecases.ListIngestionJobsUseCaseImplTest" --tests "com.unihub.workshop.workshops.infrastructure.storage.MinioArtifactPresignAdapterTest" --no-daemon` | `BUILD SUCCESSFUL`                     |
| Workers (`apps/workers`) | `.\gradlew.bat :test --tests "com.unihub.workshop.workers.notifications.inbound.handler.File*" --no-daemon`                                                                                                                    | `BUILD SUCCESSFUL`                     |
| Web (`apps/web`)         | `npm.cmd run format:check`                                                                                                                                                                                                     | Passed (Prettier clean)                |
| Web (`apps/web`)         | `npm.cmd run lint`                                                                                                                                                                                                             | Passed (0 errors, 0 warnings)          |
| Web (`apps/web`)         | `npm.cmd run typecheck`                                                                                                                                                                                                        | Passed (`tsc -b` clean)                |
| Web (`apps/web`)         | `npm.cmd test`                                                                                                                                                                                                                 | Passed (**93 test files / 546 tests**) |
| Web (`apps/web`)         | `npm.cmd run build`                                                                                                                                                                                                            | Passed (`dist/` built in 1.21s)        |

## Manual Verification Pending (Target Environment)

- Sign in as `ORGANIZER`, open `/organizer/ingestion-reports` from the sidebar, and verify live report loading, KPI counts, outcome filter chips, and **Load more** cursor pagination.
- Verify downloading a real `ROW_REPORT` and/or `SOURCE_FILE` artifact from MinIO via the pre-signed URL (`pathStyleAccessEnabled(true)` and optional `AWS_S3_PUBLIC_URL_BASE`).
- Verify expired-link UI and **Get fresh link** refresh behavior.
- Click a `FILE_COMPLETED` / `FILE_REJECTED` notification (including legacy `/admin/import`) and confirm safe navigation to `/organizer/ingestion-reports`.
- Inspect Light/Dark themes, EN/VI locales, keyboard/dialog focus behavior, and responsive layout at 320 / 390 / 768 / 1440 px.
