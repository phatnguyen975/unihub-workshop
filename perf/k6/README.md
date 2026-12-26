# UniHub Workshop — k6 Performance Testing

End-to-end performance, concurrency, and admission-control test suite built with **k6**. All scenarios target the Nginx API Gateway (`http://localhost` by default) while Backend Node 1 (`8081`), Backend Node 2 (`8082`), Background Workers (`8083`), and infrastructure services run concurrently — working identically against either **Full Docker Mode** or **Host Development Mode**.

## Directory Layout

```text
perf/k6/
├── README.md
├── config/
│   └── env.js                             # BASE_URL, PROFILE (smoke/load/spike), stages, context loader
├── lib/
│   └── http-helpers.js                    # UUIDv4, virtual X-Forwarded-For IP, JSON headers, parsers
├── scripts/
│   ├── setup-perf-data.mjs                # Provisions/reuses organizer, staff, students & workshops via API + Mailpit
│   └── generate-student-directory-sql.mjs # Optional idempotent SQL generator for bulk student_directory rows
└── scenarios/
    ├── 01-catalog-browse-swr.js           # Public catalog list/search (Redis SWR) & detail (Read Replica)
    ├── 02-registration-spike.js           # Concurrent flash-sale registration + idempotency + oversell guard
    ├── 03-rate-limit-and-auth.js          # Bucket4j auth-tier (20/60s) & default-tier (100/60s) 429 checks
    ├── 04-attendance-sync-batch.js        # Staff offline check-in batch sync (SUCCESS / ALREADY_USED / INVALID_TICKET)
    └── 05-mixed-workload.js               # 4 parallel scenarios: browse (70%), student (20%), SSE (5%), organizer (5%)
```

> Runtime-generated credentials and workshop IDs are written to `perf/k6/.generated/perf-context.json`, which is gitignored.

## Prerequisites

1. **k6** installed (`k6 version`) and **Node.js 24+** (for the zero-dependency setup script).
2. Full UniHub stack running (either `cd infra && docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d` or Host Development Mode with `8081`, `8082`, and `8083` up).
3. **Mailpit enabled on Workers** (`mailpit:1025` in Full Docker Mode, or `localhost:1025` with `SPRING_MAIL_SMTP_AUTH=false` in Host Mode) so `setup-perf-data.mjs` can read temporary passwords and student activation OTPs from `http://localhost:8025` without sending external emails.
4. Grafana open at **`http://localhost:3000`** (folder **`UniHub`**, time range **`Last 15 minutes`**, auto-refresh **`5s`** or **`15s`**).

## Step 1: Prepare Test Data (Required for Scenarios 02, 04, and 05)

Scenarios **01** and **03** require no authentication and can run immediately.
For authenticated scenarios (**02**, **04**, **05**), run `setup-perf-data.mjs` from the **repository root**:

```bash
# Linux / macOS
PERF_ORGANIZER_EMAIL="<organizer-email>" \
PERF_ORGANIZER_PASSWORD="<organizer-password>" \
node perf/k6/scripts/setup-perf-data.mjs
```

```powershell
# Windows PowerShell
$env:PERF_ORGANIZER_EMAIL="<organizer-email>"
$env:PERF_ORGANIZER_PASSWORD="<organizer-password>"
node perf/k6/scripts/setup-perf-data.mjs
```

The script automatically:

1. Logs in as the Organizer (auto-exchanging a first-login temporary password if needed).
2. Provisions/reuses a `STAFF` user via Mailpit temporary-password capture.
3. Creates and publishes 3 fresh workshops (`Perf Spike Workshop`, `Perf Attendance Workshop` with staff assigned, `Perf Mixed Workshop`).
4. Registers/activates/logs in up to `PERF_STUDENT_LIMIT` students from `docs/data/students-csv/students-2026-08-31T010000Z.csv` via Mailpit OTP capture.
5. Pre-registers 20 tickets into `Perf Attendance Workshop` for Scenario 04 and writes `perf/k6/.generated/perf-context.json`.

### Setup Script Environment Variables

| Variable                  | Default                                                  | Purpose                                                 |
| ------------------------- | -------------------------------------------------------- | ------------------------------------------------------- |
| `PERF_ORGANIZER_EMAIL`    | _(required)_                                             | Organizer account email                                 |
| `PERF_ORGANIZER_PASSWORD` | _(required)_                                             | Organizer account password                              |
| `BASE_URL`                | `http://localhost`                                       | Nginx API Gateway URL                                   |
| `MAILPIT_URL`             | `http://localhost:8025`                                  | Mailpit HTTP API for OTP / temp password capture        |
| `PERF_STAFF_EMAIL`        | `perf.staff@unihub.edu.vn`                               | Staff email provisioned/reused for Scenario 04          |
| `PERF_PASSWORD`           | `PerfTest@123`                                           | Password assigned to generated staff & student accounts |
| `PERF_STUDENT_CSV`        | `docs/data/students-csv/students-2026-08-31T010000Z.csv` | Source CSV of student accounts                          |
| `PERF_STUDENT_LIMIT`      | `40`                                                     | Maximum number of students to prepare                   |
| `PERF_SPIKE_CAPACITY`     | `20`                                                     | Seat capacity of `Perf Spike Workshop` (Scenario 02)    |

> If your Neon database does not yet have the CSV rows in `student_directory`, either upload `docs/data/students-csv/students-2026-08-31T010000Z.csv` to MinIO per [MinIO CSV Upload Guide](../../docs/data/students-csv/minio-csv-upload-guide.md), or generate an idempotent SQL insert with:
> `node perf/k6/scripts/generate-student-directory-sql.mjs 100 <organization-uuid>`

## Step 2: Load Profiles and Overrides

All ramping scenarios support `PROFILE` and direct overrides via `-e KEY=VALUE`:

| Profile             | Typical Peak VUs | Duration | Use Case                                 |
| ------------------- | :--------------: | :------: | ---------------------------------------- |
| `smoke` _(default)_ |     `10–20`      |  `~35s`  | Fast sanity verification (`0%` errors)   |
| `load`              |    `150–200`     |  `~3m`   | Sustained baseline latency (`p95`/`p99`) |
| `spike`             |      `500`       | `~2m15s` | Local flash-sale surge simulation        |

Supported runtime overrides: `BASE_URL`, `PROFILE`, `VUS`, `RAMP_UP`, `HOLD`, `RAMP_DOWN`.

## Step 3: Run Scenarios and Monitor in Grafana

|   #    | Scenario & Command                                                                                                                                                                        | What It Verifies                                                                                                                                     | Grafana Dashboards to Watch                                                            |
| :----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **01** | **Catalog Browse & SWR Cache**<br>`k6 run -e PROFILE=smoke perf/k6/scenarios/01-catalog-browse-swr.js`<br>`k6 run -e PROFILE=spike -e VUS=500 perf/k6/scenarios/01-catalog-browse-swr.js` | Redis SWR catalog throughput, Neon Read Replica detail reads, Nginx `least_conn` balance (`backend-1` vs `backend-2`)                                | `Nginx — API Gateway`, `JVM & Spring Boot`, `Database — HikariCP`                      |
| **02** | **Flash-Sale Registration Spike**<br>`k6 run -e PROFILE=spike perf/k6/scenarios/02-registration-spike.js`                                                                                 | Concurrent seat race (`201` vs `409`), `Idempotency-Key` replay consistency, hard DB `teardown()` oversell check (`confirmed + pending <= capacity`) | `UniHub — Application Metrics` (`HTTP 409`), `RabbitMQ Metrics`, `Database — HikariCP` |
| **03** | **Rate Limit & Auth Admission Control**<br>`k6 run perf/k6/scenarios/03-rate-limit-and-auth.js`                                                                                           | Exact Bucket4j enforcement on `auth-tier` (20/60s) and `default-tier` (100/60s), `429` status, `Retry-After` & `X-RateLimit-*` headers               | `Redis & Bucket4j` (`HTTP 429` & Drop Rate by URI)                                     |
| **04** | **Staff Attendance Sync Batch**<br>`k6 run -e PROFILE=load perf/k6/scenarios/04-attendance-sync-batch.js`                                                                                 | Bulk check-in reconciliation (`207 Multi-Status`) across `SUCCESS`, `ALREADY_USED`, and `INVALID_TICKET` outcomes                                    | `UniHub — Application Metrics` (`Attendance Sync Throughput & Outcomes`)               |
| **05** | **Mixed Workload (up to 500 VUs)**<br>`k6 run -e PROFILE=smoke perf/k6/scenarios/05-mixed-workload.js`<br>`k6 run -e PROFILE=spike -e VUS=500 perf/k6/scenarios/05-mixed-workload.js`     | Realistic simultaneous traffic: 70% catalog browse, 20% student activity, 5% live SSE connections, 5% organizer monitoring                           | All **8** dashboards in folder `UniHub`                                                |

## Troubleshooting

| Symptom                                                              | Cause & Fix                                                                                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setup-perf-data.mjs` cannot find OTP / temp password in Mailpit     | Ensure `unihub-workers` is running and sending mail to Mailpit (`localhost:1025` or `mailpit:1025`) with `SPRING_MAIL_SMTP_AUTH=false`.                            |
| Students get `403` during `attendance-prep`                          | Students are not linked in `student_directory`. Seed `student_directory` first (via MinIO CSV ingestion or `generate-student-directory-sql.mjs`) and re-run setup. |
| Re-running Scenario 02 returns all `409`                             | The previous `Perf Spike Workshop` is already sold out. Re-run `node perf/k6/scripts/setup-perf-data.mjs` to publish a fresh spike workshop.                       |
| `request timeout` warnings on `/api/v1/stream/events` in Scenario 05 | Expected behavior — SSE streams stay open indefinitely, so `sse_listeners` intentionally uses `timeout: "6s"` to hold and release live connections cleanly.        |
