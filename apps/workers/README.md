# UniHub Workshop — Background Workers

Asynchronous processing runtime for UniHub Workshop on **Java 25** and **Spring Boot 4.0.6**, built with hexagonal module boundaries.

## Responsibilities

- **Notifications Pipeline (`notifications`):** Consumes `q.notifications` from RabbitMQ, renders HTML/text emails via Thymeleaf, delivers via SMTP (Mailpit or Gmail/external SMTP) behind a Resilience4j `emailProvider` circuit breaker, persists in-app notifications, and broadcasts real-time updates to backend SSE hubs via Redis Pub/Sub.
- **Search Index Sync (`search_sync`):** Consumes `q.search` lifecycle events (`published`, `updated`, `rescheduled`, `completed`, `canceled`) and keeps Elasticsearch synchronized, plus periodic reconciliation.
- **Nightly Student CSV Ingestion (`batch_ingestion`):** Spring Batch job reading CSV drops from MinIO `unihub-csv-drops/inbox/<organization-slug>/`, bulk-upserting `student_directory`, archiving valid files, writing rejection reports, and emitting organizer notifications.
- **AI Brochure Summarization (`ai_processing`):** Consumes `q.ai.summarization`, extracts PDF text with Apache PDFBox, generates summaries via `mock` or Google Gemini (`aiProvider` circuit breaker + exponential retries + DLQ), and pushes completion events via Redis Pub/Sub.
- **Scheduled Maintenance (`maintenance`):** Periodic TTL cleanup of expired `idempotency_keys`, `refresh_tokens`, and `user_verification_tokens`.

## Prerequisites

- **Host Development Mode:** [JDK 25](https://adoptium.net/temurin/releases/), Docker infrastructure running (`infra/docker-compose.yml`), and **Backend Node 1 already started** (workers disables Flyway and expects database migrations to exist).
- **Full Docker Mode:** [Docker with Compose](https://docs.docker.com/compose/install/).

## Configuration (`apps/workers/.env`)

Copy `apps/workers/.env.example` to `apps/workers/.env` and configure:

- **Neon PostgreSQL:** Use the **same** Primary and Read Replica JDBC URLs and credentials as `apps/backend/.env`.
- **Local Infrastructure (must match `infra/.env`):**
  - `SPRING_DATA_REDIS_HOST=localhost`, `SPRING_DATA_REDIS_PORT=6379`, `SPRING_DATA_REDIS_PASSWORD`
  - `SPRING_RABBITMQ_HOST=localhost`, `SPRING_RABBITMQ_PORT=5672`, `SPRING_RABBITMQ_USERNAME`, `SPRING_RABBITMQ_PASSWORD`
  - `SPRING_ELASTICSEARCH_URIS=http://localhost:9200`
  - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION=ap-southeast-1`, `AWS_S3_ENDPOINT=http://localhost:9000`
- **Email Delivery — choose one:**
  - **Local Mailpit (recommended for dev & perf testing):**
    ```dotenv
    SPRING_MAIL_HOST=localhost
    SPRING_MAIL_PORT=1025
    SPRING_MAIL_USERNAME=
    SPRING_MAIL_PASSWORD=
    SPRING_MAIL_SMTP_AUTH=false
    SPRING_MAIL_SMTP_STARTTLS=false
    ```
    All emails are captured at `http://localhost:8025` without sending external mail.
  - **Gmail / External SMTP:**
    ```dotenv
    SPRING_MAIL_HOST=smtp.gmail.com
    SPRING_MAIL_PORT=587
    SPRING_MAIL_USERNAME=your-email@gmail.com
    SPRING_MAIL_PASSWORD=your-app-password
    SPRING_MAIL_SMTP_AUTH=true
    SPRING_MAIL_SMTP_STARTTLS=true
    ```
- **AI Summarization:**
  - Set `AI_PROVIDER=mock` for offline deterministic responses, or `AI_PROVIDER=gemini` with `AI_GEMINI_API_KEY` and `AI_GEMINI_MODEL`.
- **CSV Ingestion:**
  - Set `INGESTION_EXPECTED_FACULTIES` to match your seeded organization names (comma-separated). See [MinIO CSV Upload Guide](../../docs/data/students-csv/minio-csv-upload-guide.md) for fixture upload steps.

## Running in Host Development Mode

1. Ensure `infra/docker-compose.yml` is up and **Backend Node 1** has completed Flyway migrations.
2. Start Workers on port `8083`:

```bash
# Linux / macOS
cd apps/workers
SERVER_PORT=8083 HOSTNAME=unihub-workers ./gradlew bootRun
```

```powershell
# Windows PowerShell
Set-Location apps/workers
$env:SERVER_PORT="8083"; $env:HOSTNAME="unihub-workers"; .\gradlew.bat bootRun
```

## Running in Full Docker Mode

The Docker image is defined in [Dockerfile](Dockerfile) (`eclipse-temurin:25-jdk-alpine` builder → `eclipse-temurin:25-jre-alpine` non-root runtime).

Stop any host workers process on `8083`, then from `infra/`:

```bash
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build
```

In Full Docker Mode, `infra/docker-compose.apps.yml`:

- Loads `apps/workers/.env` via `env_file` and overrides Docker-internal hostnames (`redis`, `rabbitmq`, `elasticsearch`, `minio`).
- Defaults email delivery to the local `mailpit` container (`DOCKER_MAIL_HOST=mailpit`, `DOCKER_MAIL_PORT=1025`, `DOCKER_MAIL_SMTP_AUTH=false`, `DOCKER_MAIL_SMTP_STARTTLS=false`). Override those `DOCKER_MAIL_*` variables in `infra/.env` if you want containerized workers to send via external SMTP.
- Waits for `backend-1` to become healthy before starting.

## Verification

| Check              | URL / Expected Result                                                                 |
| ------------------ | ------------------------------------------------------------------------------------- |
| Workers Health     | `http://localhost:8083/actuator/health` → `200 {"status":"UP"}`                       |
| Prometheus Metrics | `http://localhost:8083/actuator/prometheus` → `application="unihub-workers"`          |
| RabbitMQ Consumers | `http://localhost:15672` → `q.notifications`, `q.search`, `q.ai.summarization` = `1`  |
| Mailpit Inbox      | `http://localhost:8025` → captures OTP, account provisioning, and registration emails |

## Testing and Build Commands

Run from `apps/workers/`:

```bash
# Linux / macOS
./gradlew test
./gradlew bootJar

# Windows PowerShell
.\gradlew.bat test
.\gradlew.bat bootJar
```

## Troubleshooting

| Issue                                         | Fix                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `SMTP delivery failed: Authentication failed` | For Mailpit (`1025`), ensure `SPRING_MAIL_SMTP_AUTH=false` and `SPRING_MAIL_SMTP_STARTTLS=false`. |
| Missing tables at startup                     | Start `backend-1` first; workers has `spring.flyway.enabled=false`.                               |
| Messages piling up in `q.dlq.unihub`          | Inspect worker logs and RabbitMQ Management UI (`http://localhost:15672`) for the root cause.     |
| Prometheus target `unihub-workers:8083` DOWN  | Confirm workers is listening on `8083` and running in the matching mode (host vs Docker).         |
