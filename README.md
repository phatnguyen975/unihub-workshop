<div align="center">
  <h1>UniHub Workshop</h1>
  <small>
    <strong>Author:</strong> Nguyễn Tấn Phát
  </small> <br />
  <p>An EMS for managing university workshops and events</p>
</div>

<div align="center">

[![ci-backend](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-backend.yml/badge.svg)](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-backend.yml)
[![ci-workers](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-workers.yml/badge.svg)](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-workers.yml)
[![ci-web](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-web.yml/badge.svg?branch=main)](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-web.yml)
[![ci-mobile](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-mobile.yml/badge.svg?branch=main)](https://github.com/phatnguyen975/unihub-workshop/actions/workflows/ci-mobile.yml)

![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0.6-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=black)
![React Native](https://img.shields.io/badge/React%20Native-0.88.1-61DAFB?logo=react&logoColor=black)

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-1.30-009639?logo=nginx&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-8.6-DC382D?logo=redis&logoColor=white)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-4.3-FF6600?logo=rabbitmq&logoColor=white)
![Elasticsearch](https://img.shields.io/badge/Elasticsearch-9.4.2-005571?logo=elasticsearch&logoColor=white)

</div>

## Overview

UniHub Workshop is an end-to-end university workshop and event management platform built for three roles:

- **Students** discover and search workshops, register for free or paid events, receive RS256-signed QR tickets, and get real-time updates.
- **Organizers** author and publish workshops, assign check-in staff, monitor registration rosters, attendance, payment history, and student CSV ingestion reports.
- **Check-In Staff** prepare assigned workshops for offline use, scan and cryptographically verify QR tickets without network access, and batch-sync check-ins when connectivity returns.

## Core Capabilities

- **Workshop Discovery & Search:** Stale-While-Revalidate (SWR) Redis caching backed by Elasticsearch full-text search and Read Replica queries.
- **High-Concurrency Registration & Payments:** Distributed Bucket4j + Redis rate limiting, lock-free capacity protection, strict `Idempotency-Key` enforcement, and Stripe Sandbox checkout/webhooks.
- **Offline-First Staff Check-In:** Local RSA public-key verification and SQLite queuing on mobile with idempotent batch reconciliation (`207 Multi-Status`) on the backend.
- **Real-Time Event Streaming:** Multiplexed Server-Sent Events (`/api/v1/stream/events`) bridged across horizontally scaled backend nodes via Redis Pub/Sub.
- **Asynchronous Background Pipelines:** RabbitMQ-driven email/in-app notifications, Elasticsearch index sync, nightly student CSV ingestion via Spring Batch, AI brochure summarization (Mock or Google Gemini), and scheduled TTL cleanup.
- **Observability & Performance Testing:** Micrometer + Prometheus scraping across all runtimes and infrastructure services, 8 IaC-provisioned Grafana dashboards, and a 5-scenario k6 load/concurrency test suite.

## Architecture

![System Architecture](docs/diagrams/system_architecture.svg)

- **Database:** PostgreSQL 18 runs on **Neon** (external cloud) with separate **Primary** (writes, Flyway migrations, consistency-sensitive reads) and **Read Replica** (catalog details, reporting, rosters) endpoints.
- **Backend (`apps/backend/`):** Spring Modulith modular monolith horizontally scaled across two instances (`8081`, `8082`) behind Nginx (`least_conn`).
- **Workers (`apps/workers/`):** Independently runnable Spring Boot runtime (`8083`) consuming RabbitMQ queues and executing scheduled jobs.
- **Web (`apps/web/`) & Mobile (`apps/mobile/`):** Independent React 19 (web) and React Native / Expo (mobile) clients communicating strictly through [Public HTTP Contracts](contracts/http/README.md).

### Technology Stack

| Layer                | Stack                                                                     |
| -------------------- | ------------------------------------------------------------------------- |
| Web Client           | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query, Stripe JS   |
| Mobile Client        | React Native 0.88, Expo SDK 58, Expo Router, SQLite, Expo Camera          |
| Server Runtime       | Java 25, Spring Boot 4.0.6, Gradle Wrapper 9.5.1                          |
| Core Backend         | Spring Modulith 2.0.6, Spring Security (RS256 JWT), JPA/JDBC, Flyway      |
| Background Workers   | Spring Batch, RabbitMQ Consumers, Apache PDFBox, Google Gemini / Mock AI  |
| Data & Storage       | Neon PostgreSQL 18, Redis 8.6, Elasticsearch 9.4.2, MinIO (`pgsty/silo`)  |
| Messaging & Realtime | RabbitMQ 4.3, Redis Pub/Sub, Server-Sent Events (SSE)                     |
| Gateway & Monitoring | Nginx 1.30, Docker Compose, Micrometer, Prometheus 3.12, Grafana 13.1, k6 |

## Applications and Guides

Each application and operational area has its own dedicated setup, configuration, verification, and troubleshooting guide:

| Directory       | Responsibility                                                    | Detailed Guide                                  |
| --------------- | ----------------------------------------------------------------- | ----------------------------------------------- |
| `apps/backend/` | Core HTTP/SSE API, auth, registrations, payments, attendance      | [Backend README](apps/backend/README.md)        |
| `apps/workers/` | RabbitMQ consumers, email/SSE notifications, CSV batch, AI jobs   | [Workers README](apps/workers/README.md)        |
| `apps/web/`     | Student & organizer web portal (React + Vite)                     | [Web README](apps/web/README.md)                |
| `apps/mobile/`  | Offline-first staff check-in app (Expo / React Native)            | [Mobile README](apps/mobile/README.md)          |
| `infra/`        | Docker Compose topology (infra + full-stack overlay), monitoring  | [Infrastructure README](infra/README.md)        |
| `perf/k6/`      | k6 load, spike, rate-limit, concurrency, and mixed workload suite | [Performance Testing README](perf/k6/README.md) |

## Quick Start

UniHub supports two local workflows: **Full Docker Mode** (run infrastructure, both backend nodes, workers, web, and Stripe CLI in containers with one command) and **Host Development Mode** (run infrastructure in Docker and applications directly on your machine for fast IDE/HMR iteration). **Mobile always runs on the host** (emulator or physical device).

### Prerequisites

- **All modes:** [Git](https://git-scm.com/), [Docker with Compose](https://docs.docker.com/compose/install/), OpenSSL (for RSA key generation), and a [Neon PostgreSQL](https://console.neon.tech/) project with both a **Primary** (direct/unpooled) and **Read Replica** endpoint on the same branch.
- **Host Development Mode & Mobile:** [JDK 25](https://adoptium.net/temurin/releases/) (for host backend/workers) and [Node.js 24+](https://nodejs.org/) (for host web/mobile).
- **Optional integrations:** [Stripe Sandbox](https://docs.stripe.com/sandboxes) keys for paid registration testing; [Google AI Studio](https://aistudio.google.com/apikey) key for real Gemini brochure summaries (or set `AI_PROVIDER=mock`).

### Step 1: Clone, Create `.env` Files, and Generate RSA Keys

```bash
git clone https://github.com/phatnguyen975/unihub-workshop.git
cd unihub-workshop
```

Copy the environment templates (never commit real `.env` files or `.pem` keys):

```bash
# Linux / macOS
cp infra/.env.example infra/.env
cp apps/backend/.env.example apps/backend/.env
cp apps/workers/.env.example apps/workers/.env
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

```powershell
# Windows PowerShell
Copy-Item infra/.env.example infra/.env
Copy-Item apps/backend/.env.example apps/backend/.env
Copy-Item apps/workers/.env.example apps/workers/.env
Copy-Item apps/web/.env.example apps/web/.env
Copy-Item apps/mobile/.env.example apps/mobile/.env
```

Generate the RS256 JWT signing key pair once:

```bash
# Linux / macOS (in PowerShell use: New-Item -ItemType Directory -Force apps/backend/src/main/resources/security)
mkdir -p apps/backend/src/main/resources/security
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out apps/backend/src/main/resources/security/private.pem
openssl pkey -in apps/backend/src/main/resources/security/private.pem -pubout -out apps/backend/src/main/resources/security/public.pem
```

Fill in the credentials in each `.env` file (Neon Primary/Replica URLs and matching Redis, RabbitMQ, and MinIO credentials across `infra/.env`, `apps/backend/.env`, and `apps/workers/.env`). See [Backend README](apps/backend/README.md) and [Workers README](apps/workers/README.md) for field-by-field instructions.

### Step 2A: Run Full Docker Mode (Recommended for Demo & End-to-End Testing)

Ensure ports `80`, `3000`, `5173`, `8081–8083`, `9000–9001`, `9090` are free on the host, then run:

```bash
cd infra
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.apps.yml ps
```

This builds and starts `unihub-backend-1` (`8081`), `unihub-backend-2` (`8082`), `unihub-workers` (`8083`), `unihub-web` (`5173`), `unihub-stripe-cli`, and all infrastructure services on `unihub-network`. `unihub-web` automatically reads `apps/web/.env` via a BuildKit build secret during `npm run build`.

To stop while preserving data volumes:

```bash
cd infra
docker compose -f docker-compose.yml -f docker-compose.apps.yml down
```

### Step 2B: Run Host Development Mode (Recommended for Active Coding)

1. Start infrastructure only:
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```
2. Start each application on your host following its dedicated guide:
   - [apps/backend/README.md](apps/backend/README.md) — start Node 1 (`8081`) first for Flyway, then Node 2 (`8082`)
   - [apps/workers/README.md](apps/workers/README.md) — start Workers (`8083`)
   - [apps/web/README.md](apps/web/README.md) — `npm run dev` (`5173`)
   - [apps/mobile/README.md](apps/mobile/README.md) — `npm start` (Metro `8080`, connects to Nginx port `80`)

## Ports and Addresses

| Service                | Local Address                                     | Notes                                                                       |
| ---------------------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| Web Application        | `http://localhost:5173`                           | Vite dev server (Host mode) or Nginx SPA container (Full Docker mode)       |
| Nginx API Gateway      | `http://localhost` (port `80`)                    | Load-balances Backend 1 & 2, proxies `/unihub-media/`, blocks `/actuator`   |
| Core Backend Node 1/2  | `http://localhost:8081` / `http://localhost:8082` | Direct health/Swagger (`:8081/swagger-ui.html`) and Prometheus scraping     |
| Background Workers     | `http://localhost:8083`                           | Health and Prometheus scraping (`/actuator/prometheus`)                     |
| Mobile Metro Bundler   | `http://localhost:8080`                           | Always runs on host; device/emulator targets Nginx on port `80`             |
| Grafana                | `http://localhost:3000`                           | 8 pre-provisioned dashboards in folder `UniHub`                             |
| Prometheus             | `http://localhost:9090`                           | Targets at `/targets` (8/8 jobs: backend, workers, infra, minio-bucket)     |
| Mailpit UI / SMTP      | `http://localhost:8025` / `localhost:1025`        | Local email inbox for OTPs, invitations, and notifications                  |
| MinIO S3 API / Console | `http://localhost:9000` / `http://localhost:9001` | Buckets: `unihub-media`, `unihub-brochures`, `unihub-csv-drops`             |
| RabbitMQ AMQP / UI     | `localhost:5672` / `http://localhost:15672`       | Queues: `q.notifications`, `q.search`, `q.ai.summarization`, `q.dlq.unihub` |
| Redis                  | `localhost:6379`                                  | SWR cache, Bucket4j rate limits, JWT revocation, SSE Pub/Sub                |
| Elasticsearch          | `http://localhost:9200`                           | Workshop full-text search index                                             |
| Neon PostgreSQL        | Cloud Primary / Read Replica endpoints            | External managed PostgreSQL; not part of Docker Compose                     |

## Monitoring and Performance Testing

- **Observability:** Open Grafana at `http://localhost:3000` (folder **`UniHub`**) for 8 IaC-provisioned dashboards covering JVM & Spring Boot, HikariCP, Redis & Bucket4j, RabbitMQ, Resilience4j Circuit Breakers, MinIO Storage, Nginx Gateway, and UniHub Application Metrics (SSE, Attendance Sync, AI Summarization, HTTP 409/5xx).
- **Load & Concurrency Testing:** Run the k6 suite in [perf/k6/README.md](perf/k6/README.md) against Nginx to verify SWR catalog throughput (up to 500 VUs), flash-sale registration oversell protection, Bucket4j rate-limit enforcement, staff attendance batch sync, and combined mixed workloads.

## Repository Structure

| Path         | Responsibility                                                                               |
| ------------ | -------------------------------------------------------------------------------------------- |
| `apps/`      | `backend`, `workers`, `web`, and `mobile` applications with app-specific `README.md`         |
| `infra/`     | Docker Compose (`docker-compose.yml`, `docker-compose.apps.yml`), Nginx, Prometheus, Grafana |
| `perf/`      | k6 performance test scripts, environment profiles, and automated test data setup             |
| `contracts/` | Approved public HTTP/SSE wire contracts, standards, and contract registry                    |
| `docs/`      | Product requirements, architecture, ADRs, database schemas, and delivery catalogs            |
| `specs/`     | Server feature and client capability specifications, task plans, and verification            |
| `.github/`   | Scope-aware GitHub Actions CI workflows ([CI Guide](.github/CI.md))                          |
| `.agents/`   | Agent rules, workflows, skills, and artifact templates ([AGENTS.md](AGENTS.md))              |

See [Documentation Map](docs/README.md) and [Repository Structure](docs/repository-structure.md) for canonical ownership across specifications, ADRs, and delivery catalogs.

## License

This repository is distributed under the [MIT License](LICENSE). Imported agent skills retain their applicable licenses in their respective directories.
