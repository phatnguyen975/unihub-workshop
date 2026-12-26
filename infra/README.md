# UniHub Workshop — Infrastructure and Monitoring

Docker Compose topology, service configurations, API gateway routing, and Prometheus/Grafana observability IaC for UniHub Workshop.

## Topology and Run Modes

This directory supports two local operating modes using a base infrastructure file plus an optional application overlay:

| Mode                      | Compose Command (run from `infra/`)                                             | What Runs in Docker                                                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Host Development Mode** | `docker compose up -d`                                                          | Infrastructure only (`nginx`, `redis`, `rabbitmq`, `elasticsearch`, `minio`, `minio-init`, `mailpit`, `prometheus`, `grafana`, exporters). Nginx and Prometheus route to host-run apps on ports `8081`, `8082`, and `8083`. |
| **Full Docker Mode**      | `docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build` | All infrastructure **plus** `unihub-backend-1` (`8081`), `unihub-backend-2` (`8082`), `unihub-workers` (`8083`), `unihub-web` (`5173`), and `unihub-stripe-cli` on `unihub-network`.                                        |

> **PostgreSQL** is hosted externally on **Neon** (Primary + Read Replica) and is intentionally omitted from Docker Compose. **Mobile (`apps/mobile`)** always runs on the host machine and connects to Nginx on port `80`.

## Directory Layout

```text
infra/
├── README.md
├── .env.example
├── docker-compose.yml             # Base local infrastructure & monitoring stack
├── docker-compose.apps.yml        # Full-stack overlay (backend x2, workers, web, stripe-cli)
├── nginx/
│   ├── nginx.conf                 # Base Nginx tuning
│   └── templates/
│       └── default.conf.template  # Load balancing, SSE streaming, /unihub-media/ proxy, /actuator block
├── redis/redis.conf               # Cache, Bucket4j rate limits, JTI blacklist, SSE Pub/Sub
├── rabbitmq/
│   ├── rabbitmq.conf              # Broker settings & Prometheus plugin
│   ├── enabled_plugins
│   └── definitions.json.template  # Pre-declared exchanges, queues, and DLQ topology
├── elasticsearch/elasticsearch.yml
├── minio/init/create-buckets.sh   # Idempotent bucket bootstrap (media, brochures, csv-drops)
├── prometheus/prometheus.yml      # 8 scrape jobs (backend, workers, infra, minio-bucket)
└── grafana/
    ├── provisioning/
    │   ├── datasources/prometheus.yml
    │   └── dashboards/dashboards.yml
    └── dashboards/                # 8 IaC-provisioned dashboard JSON definitions
```

## Services and Configuration

### Infrastructure Services (`docker-compose.yml`)

| Service                       | Ports           | Responsibility & Key Config                                                                                                                                                                                                 |
| ----------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unihub-nginx`                | `80`            | `least_conn` load balancing across Backend 1 & 2, long-lived SSE proxy (`/api/v1/stream/`), read-only MinIO media proxy (`/unihub-media/`, GET/HEAD only), explicit `404` block on `/actuator/*`, internal `/nginx_status`. |
| `unihub-redis`                | `6379`          | SWR catalog cache, distributed Bucket4j rate-limit counters, fail-closed JWT JTI blacklist, SSE Pub/Sub.                                                                                                                    |
| `unihub-rabbitmq`             | `5672`, `15672` | Queues `q.notifications`, `q.search`, `q.ai.summarization`, and `q.dlq.unihub`; Prometheus metrics on internal port `15692`.                                                                                                |
| `unihub-elasticsearch`        | `9200`, `9300`  | Full-text workshop search read model.                                                                                                                                                                                       |
| `unihub-minio` & `minio-init` | `9000`, `9001`  | S3-compatible object storage (`pgsty/silo`). One-shot `minio-init` exits `0` after creating `unihub-media`, `unihub-brochures`, and `unihub-csv-drops`.                                                                     |
| `unihub-mailpit`              | `1025`, `8025`  | Local SMTP capture server (`1025`, no auth/TLS) and web inbox UI (`http://localhost:8025`).                                                                                                                                 |
| `unihub-nginx-exporter`       | internal `9113` | Exports Nginx `stub_status` metrics to Prometheus.                                                                                                                                                                          |
| `unihub-redis-exporter`       | internal `9121` | Exports Redis memory, clients, and command metrics to Prometheus.                                                                                                                                                           |
| `unihub-prometheus`           | `9090`          | 15s scrape interval, 15d TSDB retention, `--web.enable-lifecycle` live config reload.                                                                                                                                       |
| `unihub-grafana`              | `3000`          | Auto-provisioned Prometheus datasource and 8 dashboards (`disableDeletion: true`, `allowUiUpdates: false`).                                                                                                                 |

### Application Overlay Services (`docker-compose.apps.yml`)

| Service             | Port   | Notes                                                                                                                                            |
| ------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `unihub-backend-1`  | `8081` | Uses `apps/backend/.env`, overrides internal Docker hosts, mounts `security/` PEM keys read-only, runs Flyway first.                             |
| `unihub-backend-2`  | `8082` | Waits for `unihub-backend-1` to become `healthy` before starting.                                                                                |
| `unihub-workers`    | `8083` | Uses `apps/workers/.env`, overrides internal Docker hosts, defaults SMTP to `mailpit:1025` (`DOCKER_MAIL_*` overridable).                        |
| `unihub-web`        | `5173` | Production React/Vite SPA served by Nginx; automatically loads `apps/web/.env` via BuildKit build secret (`web_env`).                            |
| `unihub-stripe-cli` | —      | Forwards Stripe Sandbox payment events directly to `http://nginx:80/api/v1/payments/webhook` using `STRIPE_SECRET_KEY` from `apps/backend/.env`. |

## Environment Setup

Copy `infra/.env.example` to `infra/.env` and align credentials with `apps/backend/.env` and `apps/workers/.env`:

| `infra/.env` Variable                                      | Must Match in `apps/backend/.env` & `apps/workers/.env` |
| ---------------------------------------------------------- | ------------------------------------------------------- |
| `REDIS_PASSWORD`                                           | `SPRING_DATA_REDIS_PASSWORD`                            |
| `RABBITMQ_DEFAULT_USER`, `RABBITMQ_DEFAULT_PASS`           | `SPRING_RABBITMQ_USERNAME`, `SPRING_RABBITMQ_PASSWORD`  |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | Same variable names                                     |
| `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD`             | Grafana login (`http://localhost:3000`)                 |

Optional overrides in `infra/.env` for Full Docker Mode:

- `AWS_S3_PUBLIC_URL_BASE` (default `http://localhost:9000`): override if you want uploaded media URLs to embed a specific LAN IP or domain.
- `DOCKER_MAIL_HOST`, `DOCKER_MAIL_PORT`, `DOCKER_MAIL_SMTP_AUTH`, `DOCKER_MAIL_SMTP_STARTTLS`: default to `mailpit:1025` with auth/TLS disabled.

## Operations

Run all commands from `infra/`.

### Start and Inspect

```bash
# Host Development Mode (infrastructure only)
docker compose up -d
docker compose ps -a

# Full Docker Mode (infrastructure + backend x2 + workers + web + stripe-cli)
# Stop any host processes on ports 8081, 8082, 8083, and 5173 first.
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.apps.yml ps -a
```

### Stripe Webhook Secret Alignment (Full Docker Mode, One-Time)

Inspect the `unihub-stripe-cli` startup log to confirm its persistent `whsec_...` signing secret matches `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env`:

```bash
docker logs unihub-stripe-cli
```

If you update `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env`, recreate the backend containers so they pick up the change:

```bash
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --force-recreate backend-1 backend-2
```

### Live-Reload Prometheus & Inspect Logs

```bash
# Reload prometheus.yml without restarting the container
curl -X POST http://localhost:9090/-/reload

# Tail logs for any service
docker compose logs --tail 100 nginx
docker compose -f docker-compose.yml -f docker-compose.apps.yml logs --tail 100 backend-1
```

### Stop and Preserve or Reset Data

```bash
# Stop containers while preserving all named volumes (Redis, RabbitMQ, ES, MinIO, Mailpit, Prometheus, Grafana)
docker compose -f docker-compose.yml -f docker-compose.apps.yml down

# Stop and DELETE local Docker volumes (does NOT affect external Neon PostgreSQL)
docker compose -f docker-compose.yml -f docker-compose.apps.yml down -v
```

## Observability Dashboards (Grafana)

Open **`http://localhost:3000`** → **Dashboards** → folder **`UniHub`**. All 8 dashboards are version-controlled under [grafana/dashboards/](grafana/dashboards/) and support `datasource` and `instance` filtering:

| Dashboard File                      | Coverage                                                                                                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `jvm-spring-boot.json`              | CPU usage, heap/non-heap memory, heap ratio, GC pause rate, JVM & Tomcat thread pools, HTTP request rate by status                                                                                     |
| `database-hikaricp.json`            | Active/idle/max connections, pending threads, acquisition latency, timeouts (Primary & Replica pools)                                                                                                  |
| `redis-bucket4j.json`               | HTTP 429 rate-limit drops (total & by URI), Redis unavailable fallback events, memory, connected clients, ops/sec                                                                                      |
| `rabbitmq-metrics.json`             | Ready & unacknowledged (`unacked`) messages, active consumers, publish vs delivery rates per queue                                                                                                     |
| `resilience4j-circuit-breaker.json` | Active circuit breaker state, failure rate, slow call rate, call volume by kind, rejected calls                                                                                                        |
| `minio-storage.json`                | Cluster objects/storage, per-bucket storage & object counts (`minio-bucket` job), S3 API throughput & errors                                                                                           |
| `nginx-api-gateway.json`            | Active, waiting, reading, writing connections, and gateway request throughput                                                                                                                          |
| `unihub-application-metrics.json`   | Active SSE connections per node, SSE pushed events & disconnects, offline attendance sync outcomes, AI summarization & realtime notification worker pipelines, auth Redis errors, HTTP 409 & 5xx rates |

Verify all **8 Prometheus scrape targets** (`backend` ×2, `workers`, `nginx`, `redis`, `rabbitmq`, `minio`, `minio-bucket`) show **`UP`** at **`http://localhost:9090/targets`**.
