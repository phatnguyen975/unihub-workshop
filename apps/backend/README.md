# UniHub Workshop — Core Backend Monolith

Core HTTP/SSE API server for UniHub Workshop, implemented as a **Spring Modulith** modular monolith on **Java 25** and **Spring Boot 4.0.6**.

## Responsibilities

- **Identity & Access (`iam`, `shared/security`):** Student self-registration with OTP activation, RS256 JWT issuance/refresh rotation, fail-closed Redis JTI revocation blacklist, JWKS & PEM public-key distribution, password reset, and organization member administration.
- **Workshops & Search (`workshops`, `search`):** Draft authoring, publishing, rescheduling, cancellation, staff assignment, brochure/cover uploads to MinIO, SWR Redis-cached catalog search over Elasticsearch, and Read Replica detail reads.
- **Registrations & Payments (`registrations`, `payments`):** Lock-free capacity checks, `Idempotency-Key` enforcement, free and Stripe Sandbox paid registrations, signed QR ticket generation, webhook processing (`/api/v1/payments/webhook`), and organizer/student payment history.
- **Attendance & Real-Time (`attendances`, `notifications`, `shared/realtime`):** Batch offline check-in reconciliation (`207 Multi-Status`), live attendance summaries, in-app notifications, and multiplexed SSE streaming (`/api/v1/stream/events`) bridged via Redis Pub/Sub.
- **Reliability & Telemetry (`shared/ratelimit`, `shared/config`, `shared/web`):** Distributed Bucket4j + Redis rate limiting (excluding `/actuator/**` and `/api/v1/payments/webhook`), Resilience4j circuit breakers, structured JSON/text request logging with `traceId` MDC, and `/actuator/prometheus`.

## Prerequisites

- **Host Development Mode:** [JDK 25](https://adoptium.net/temurin/releases/) (Gradle Wrapper `9.5.1` is included — no global Gradle install required), OpenSSL, Docker infrastructure running (`infra/docker-compose.yml`), and a Neon PostgreSQL project (Primary + Read Replica).
- **Full Docker Mode:** [Docker with Compose](https://docs.docker.com/compose/install/), OpenSSL, and a Neon PostgreSQL project.

## Configuration

### 1. Generate RSA-2048 JWT Signing Keys

Run once from the **repository root** to generate an unencrypted PKCS#8 private key and X.509 public key (gitignored):

```bash
# Linux / macOS
mkdir -p apps/backend/src/main/resources/security
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out apps/backend/src/main/resources/security/private.pem
openssl pkey -in apps/backend/src/main/resources/security/private.pem -pubout -out apps/backend/src/main/resources/security/public.pem
```

```powershell
# Windows PowerShell
New-Item -ItemType Directory -Force apps/backend/src/main/resources/security
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out apps/backend/src/main/resources/security/private.pem
openssl pkey -in apps/backend/src/main/resources/security/private.pem -pubout -out apps/backend/src/main/resources/security/public.pem
```

> Do not regenerate this key pair unnecessarily — rotating keys invalidates all existing JWTs and cached mobile offline QR verification keys.

### 2. Create and Fill `apps/backend/.env`

Copy `apps/backend/.env.example` to `apps/backend/.env` and fill in your values:

- **Neon PostgreSQL:**
  - `SPRING_DATASOURCE_PRIMARY_URL`: Direct (**unpooled**) JDBC URL (`jdbc:postgresql://<primary-host>:5432/<db>?sslmode=require`) so Flyway advisory locks stay on one session.
  - `SPRING_DATASOURCE_REPLICA_URL`: Read Replica compute JDBC URL on the **same Neon branch**.
  - Set matching `*_USERNAME` and `*_PASSWORD` variables (do not embed credentials in JDBC URLs).
- **Local Infrastructure (must match `infra/.env`):**
  - `SPRING_DATA_REDIS_HOST=localhost`, `SPRING_DATA_REDIS_PORT=6379`, `SPRING_DATA_REDIS_PASSWORD`
  - `SPRING_RABBITMQ_HOST=localhost`, `SPRING_RABBITMQ_PORT=5672`, `SPRING_RABBITMQ_USERNAME`, `SPRING_RABBITMQ_PASSWORD`
  - `SPRING_ELASTICSEARCH_URIS=http://localhost:9200`
  - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION=ap-southeast-1`, `AWS_S3_ENDPOINT=http://localhost:9000`
- **Seed Data & OTP:**
  - `SEED_ORGANIZATIONS`: JSON array of root organizations, e.g. `[{"name":"Faculty of IT","slug":"information-technology"}]`
  - `SEED_ROOT_ORGANIZERS`: JSON array referencing a seeded `orgSlug`, e.g. `[{"email":"organizer@example.com","displayName":"Root Organizer","orgSlug":"information-technology"}]`
  - `APP_OTP_HMAC_SECRET`: Long random local secret for HMAC-SHA256 OTP hashing.
  - On first startup, the backend logs the seeded organizer's temporary password once. Exchange it via `POST /api/v1/auth/password/temporary` before normal login.
- **Stripe Sandbox (required only for paid workshops):**
  - `STRIPE_SECRET_KEY`: `sk_test_...` from your Stripe Sandbox.
  - `STRIPE_WEBHOOK_SECRET`: `whsec_...` from your Stripe CLI listener (host `stripe listen` or Docker `unihub-stripe-cli`).

## Running in Host Development Mode

1. Start local infrastructure from the repository root:
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```
2. Start **Backend Node 1** (`8081`) first and wait until Flyway migrations and startup complete:
   ```bash
   # Linux / macOS
   cd apps/backend
   SERVER_PORT=8081 HOSTNAME=unihub-backend-1 ./gradlew bootRun
   ```
   ```powershell
   # Windows PowerShell
   Set-Location apps/backend
   $env:SERVER_PORT="8081"; $env:HOSTNAME="unihub-backend-1"; .\gradlew.bat bootRun
   ```
3. Start **Backend Node 2** (`8082`) in a second terminal:
   ```bash
   # Linux / macOS
   cd apps/backend
   SERVER_PORT=8082 HOSTNAME=unihub-backend-2 ./gradlew bootRun
   ```
   ```powershell
   # Windows PowerShell
   Set-Location apps/backend
   $env:SERVER_PORT="8082"; $env:HOSTNAME="unihub-backend-2"; .\gradlew.bat bootRun
   ```
4. _(Optional — Paid Registrations)_ Run Stripe CLI in a separate terminal:
   ```bash
   stripe login
   stripe listen --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled,charge.refunded --forward-to http://localhost/api/v1/payments/webhook
   ```
   Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env` and restart both backend nodes.

## Running in Full Docker Mode

The Docker image is defined in [Dockerfile](Dockerfile) (`eclipse-temurin:25-jdk-alpine` builder → `eclipse-temurin:25-jre-alpine` non-root runtime). Neither `.env` nor `*.pem` keys are baked into the image.

Stop any host backend processes on `8081`/`8082`, then from `infra/`:

```bash
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build
```

What `infra/docker-compose.apps.yml` automatically configures for `backend-1` and `backend-2`:

- Loads your existing `apps/backend/.env` via `env_file` and overrides internal Docker hostnames (`redis`, `rabbitmq`, `elasticsearch`, `minio`).
- Mounts `apps/backend/src/main/resources/security` read-only at `/app/security` and sets `RSA_PRIVATE_KEY=file:/app/security/private.pem` and `RSA_PUBLIC_KEY=file:/app/security/public.pem`.
- Waits for `backend-1` healthcheck before starting `backend-2` so Flyway migrations never race.
- Starts `unihub-stripe-cli` automatically forwarding Stripe webhooks to `http://nginx:80/api/v1/payments/webhook`. Run `docker logs unihub-stripe-cli` once to align `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env` if needed, then recreate `backend-1` and `backend-2`.

## Verification

| Check                 | URL / Expected Result                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| Node 1 / 2 Health     | `http://localhost:8081/actuator/health`, `http://localhost:8082/actuator/health` → `200 {"status":"UP"}` |
| Prometheus Metrics    | `http://localhost:8081/actuator/prometheus` → `200 text/plain` (direct)                                  |
| Nginx Security Guard  | `http://localhost/actuator/prometheus` → `404` (blocked externally)                                      |
| Load-Balanced Catalog | `http://localhost/api/v1/workshops` → alternates `unihub-backend-1` / `2`                                |
| Swagger UI            | `http://localhost:8081/swagger-ui.html`                                                                  |

## Testing and Build Commands

Run from `apps/backend/`:

```bash
# Linux / macOS
./gradlew test
./gradlew bootJar

# Windows PowerShell
.\gradlew.bat test
.\gradlew.bat bootJar
```

`./gradlew test` includes `ModulithArchitectureTest` enforcing Spring Modulith module boundaries.

## Troubleshooting

| Issue                                   | Fix                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| Missing RSA key at startup              | Generate `private.pem` (PKCS#8) and `public.pem` (X.509) in `src/main/resources/security/`. |
| Flyway lock or connection error         | Use Neon's **direct/unpooled** Primary URL and start `backend-1` before `backend-2`.        |
| `502 Bad Gateway` on `http://localhost` | Verify both backend instances are healthy and Nginx upstream targets match your run mode.   |
| Stripe webhook `400` signature error    | Align `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env` with your active listener and restart. |
