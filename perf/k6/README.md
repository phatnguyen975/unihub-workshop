# UniHub Workshop — k6 Performance Testing

Performance and concurrency test suite targeting the full UniHub stack through Nginx (`http://localhost` by default), with Backend nodes (`8081`, `8082`), Workers (`8083`), and Docker infrastructure (`infra/docker-compose.yml`) running concurrently.

## Directory Layout

```text
perf/k6/
├── README.md
├── config/
│   └── env.js                         # BASE_URL, PROFILE (smoke/load/spike), stages, context loader
├── lib/
│   └── http-helpers.js                # UUIDv4, virtual X-Forwarded-For IP, JSON headers, parsers
├── scripts/
│   ├── setup-perf-data.mjs            # Provisions/reuses organizer, staff, students & workshops via API + Mailpit
│   └── generate-student-directory-sql.mjs # Optional SQL generator for bulk student_directory seeding
└── scenarios/
    ├── 01-catalog-browse-swr.js       # Public catalog listing, search (SWR cache) & workshop detail (Replica)
    ├── 02-registration-spike.js       # Concurrent flash-sale registration + idempotency + oversell guard
    ├── 03-rate-limit-and-auth.js      # Bucket4j auth-tier (20/60s) and default-tier (100/60s) 429 verification
    ├── 04-attendance-sync-batch.js    # Staff offline check-in batch sync (SUCCESS / ALREADY_USED / INVALID_TICKET)
    └── 05-mixed-workload.js           # Combined realistic traffic (70% browse, 20% student, 5% SSE, 5% organizer)
```

## Prerequisites

1. `k6` installed (`k6 version`).
2. Local infrastructure running (`cd infra && docker compose up -d`).
3. Both backend nodes (`8081`, `8082`) and workers (`8083`) running.
4. Grafana open at `http://localhost:3000` (folder `UniHub`, time range `Last 15 minutes`, refresh `5s`/`15s`).

## Step 1: Prepare Test Data (for Scenarios 02, 04, 05)

Scenarios `01` and `03` require no authentication and can run immediately.
For authenticated scenarios (`02`, `04`, `05`), generate `perf/k6/.generated/perf-context.json` (gitignored):

```powershell
$env:PERF_ORGANIZER_EMAIL="<your-organizer-email>"
$env:PERF_ORGANIZER_PASSWORD="<your-organizer-password>"
node perf/k6/scripts/setup-perf-data.mjs
```

> If `student_directory` does not yet contain the CSV students, either upload `docs/data/students-csv/students-2026-08-31T010000Z.csv` to MinIO per `docs/data/students-csv/minio-csv-upload-guide.md`, or generate an idempotent SQL insert with:
> `node perf/k6/scripts/generate-student-directory-sql.mjs 100 <organization-uuid>`

## Step 2: Run Scenarios

All scenarios default to `BASE_URL=http://localhost` (through Nginx) and `PROFILE=smoke`.
Switch profiles with `-e PROFILE=load` or `-e PROFILE=spike`, or override peak VUs directly with `-e VUS=500`.

```powershell
# Scenario 01 — Catalog Browse & SWR Cache
k6 run -e PROFILE=smoke perf/k6/scenarios/01-catalog-browse-swr.js
k6 run -e PROFILE=spike -e VUS=500 perf/k6/scenarios/01-catalog-browse-swr.js

# Scenario 02 — Flash-Sale Registration Spike & Oversell Guard
k6 run -e PROFILE=spike perf/k6/scenarios/02-registration-spike.js

# Scenario 03 — Rate Limit & Admission Control (HTTP 429)
k6 run perf/k6/scenarios/03-rate-limit-and-auth.js

# Scenario 04 — Staff Attendance Sync Batch
k6 run -e PROFILE=smoke perf/k6/scenarios/04-attendance-sync-batch.js

# Scenario 05 — Combined Mixed Workload (up to 500 VUs)
k6 run -e PROFILE=smoke perf/k6/scenarios/05-mixed-workload.js
k6 run -e PROFILE=spike -e VUS=500 perf/k6/scenarios/05-mixed-workload.js
```
