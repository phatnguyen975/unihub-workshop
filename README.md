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

<br />

<p>
  <a href="#overview">Overview</a> •
  <a href="#previews">Previews</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#monitoring-and-performance">Monitoring &amp; k6</a> •
  <a href="#application-guides">App Guides</a>
</p>

</div>

---

## Overview

**UniHub Workshop** is a full-stack, high-concurrency university workshop and event management platform supporting the entire event lifecycle across web, mobile, and distributed server runtimes:

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>🎓 Students (Web)</strong><br />
      Discover &amp; search workshops, register for free or Stripe paid events, view RS256-signed QR tickets, track payment history, and receive live SSE notifications.
    </td>
    <td width="33%" valign="top">
      <strong>🛠️ Organizers (Web)</strong><br />
      Author &amp; publish workshops with AI brochure summaries, assign check-in staff, monitor real-time rosters &amp; attendance, manage members, and inspect CSV ingestion reports.
    </td>
    <td width="33%" valign="top">
      <strong>📱 Check-In Staff (Mobile)</strong><br />
      Prepare assigned workshops offline, scan &amp; cryptographically verify QR tickets without internet via local SQLite + RSA public keys, and batch-sync attendance when online.
    </td>
  </tr>
</table>

### Engineering Highlights

| Pillar                        | Implementation                                                                                                                                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Traffic & Concurrency**     | Nginx `least_conn` across 2 Spring Modulith backend nodes, distributed Bucket4j + Redis rate limiting, lock-free seat capacity checks, and strict `Idempotency-Key` enforcement (verified `0` oversell & `0%` errors under 500-VU k6 spikes). |
| **Read/Write Scaling**        | Neon PostgreSQL Primary (writes & Flyway) + Read Replica (rosters & detail views), Redis Stale-While-Revalidate (SWR) caching over Elasticsearch full-text search.                                                                            |
| **Asynchronous Pipelines**    | Separate Spring Boot Workers runtime consuming RabbitMQ (`q.notifications`, `q.search`, `q.ai.summarization`), Spring Batch student CSV ingestion, Apache PDFBox + Gemini/Mock AI summaries, and TTL cleanup.                                 |
| **Real-Time & Offline-First** | Multiplexed Server-Sent Events (`/api/v1/stream/events`) bridged via Redis Pub/Sub; offline RSA QR signature verification and idempotent batch sync (`207 Multi-Status`) on React Native / Expo.                                              |
| **Observability & DevOps**    | Full-stack Docker Compose overlay (including Stripe CLI webhook forwarding), 8 Prometheus scrape targets, 8 IaC-provisioned Grafana dashboards, and 5 k6 performance scenarios.                                                               |

---

## Previews

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-discovery.png" alt="Web Workshop Discovery & Search" width="100%" />
      <br />
      <sub><strong>Web — Workshop Discovery &amp; SWR Catalog Search</strong></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-workshop-detail.png" alt="Web Workshop Detail & Registration" width="100%" />
      <br />
      <sub><strong>Web — Workshop Detail, Speakers &amp; Seat Availability</strong></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-organizer-dashboard.png" alt="Web Organizer Workshop Management" width="100%" />
      <br />
      <sub><strong>Web — Organizer Workshop Administration</strong></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/grafana-monitoring.png" alt="Grafana Live Multi-Node Telemetry" width="100%" />
      <br />
      <sub><strong>Grafana — Live Telemetry (Backend ×2 &amp; Workers)</strong></sub>
    </td>
  </tr>
</table>

### Mobile Check-In App (Offline-First Staff Companion)

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/mobile-assigned-workshops.jpg" alt="Mobile Assigned Workshops" width="200" />
      <br />
      <sub><strong>1. Assigned Workshops</strong></sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/mobile-offline-workspace.jpg" alt="Mobile Offline Preparation and RSA Key" width="200" />
      <br />
      <sub><strong>2. Offline Prep &amp; RSA Key</strong></sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/mobile-sync-queue.jpg" alt="Mobile Attendance Sync Queue" width="200" />
      <br />
      <sub><strong>3. Sync Queue &amp; Verdicts</strong></sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/mobile-live-attendance.jpg" alt="Mobile Live Attendance Monitoring" width="200" />
      <br />
      <sub><strong>4. Live Attendance (SSE)</strong></sub>
    </td>
  </tr>
</table>

---

## Architecture

<div align="center">
  <img src="docs/diagrams/system_architecture.svg" alt="UniHub Workshop System Architecture" width="100%" />
</div>

- **Managed PostgreSQL (Neon):** Hosted outside Docker with separate **Primary** (writes, Flyway migrations) and **Read Replica** (catalog details, reporting, rosters) endpoints on the same branch.
- **Core Backend (`apps/backend/`):** Spring Modulith modular monolith horizontally scaled across two instances (`8081`, `8082`) behind Nginx (`port 80`).
- **Background Workers (`apps/workers/`):** Independently runnable Spring Boot service (`8083`) handling RabbitMQ queues, SMTP/Mailpit email, Elasticsearch sync, CSV batch jobs, and AI summarization.
- **Clients (`apps/web/`, `apps/mobile/`):** Decoupled React 19 web portal and React Native / Expo mobile check-in app communicating strictly via approved [HTTP Contracts](contracts/http/README.md).

### Technology Stack

| Layer                | Technologies                                                              |
| -------------------- | ------------------------------------------------------------------------- |
| **Web Portal**       | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query, Stripe JS   |
| **Mobile App**       | React Native 0.88, Expo SDK 58, Expo Router, SQLite, Expo Camera          |
| **Server Runtime**   | Java 25, Spring Boot 4.0.6, Gradle Wrapper 9.5.1, Spring Modulith 2.0.6   |
| **Data & Storage**   | Neon PostgreSQL 18, Redis 8.6, Elasticsearch 9.4.2, MinIO (`pgsty/silo`)  |
| **Async & Realtime** | RabbitMQ 4.3, Spring Batch, Redis Pub/Sub, Server-Sent Events (SSE)       |
| **Ops & Telemetry**  | Docker Compose, Nginx 1.30, Micrometer, Prometheus 3.12, Grafana 13.1, k6 |

---

## Quick Start

UniHub supports two local workflows: **Full Docker Mode** (run the entire server + web + monitoring stack in containers with one command) and **Host Development Mode** (run infrastructure in Docker and apps directly on your host for rapid IDE/HMR iteration).

> [!TIP]
> **Mobile (`apps/mobile`) always runs on the host machine** (Expo Go on a physical phone, Android Emulator, or iOS Simulator) and connects to the Nginx gateway on port `80`. Nginx also proxies `/unihub-media/` on port `80` so mobile devices load MinIO images without opening port `9000`.

### Prerequisites

- **Required for all modes:** [Git](https://git-scm.com/), [Docker with Compose](https://docs.docker.com/compose/install/), OpenSSL (for RSA key generation), and a [Neon PostgreSQL](https://console.neon.tech/) project with a **Primary** (direct/unpooled) and **Read Replica** endpoint on the same branch.
- **Required for Host Development Mode & Mobile:** [JDK 25](https://adoptium.net/temurin/releases/) (backend/workers include Gradle Wrapper) and [Node.js 24+](https://nodejs.org/) (web/mobile).
- **Optional integrations:** [Stripe Sandbox](https://docs.stripe.com/sandboxes) keys (`sk_test_...`, `pk_test_...`) for paid registrations; [Google AI Studio](https://aistudio.google.com/apikey) key for Gemini brochure summaries (or set `AI_PROVIDER=mock`).

### 1. Clone, Copy Environment Templates & Generate RSA Keys

```bash
git clone https://github.com/phatnguyen975/unihub-workshop.git
cd unihub-workshop
```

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

Generate the RS256 JWT signing key pair once from the repository root:

```bash
# Linux / macOS (PowerShell: New-Item -ItemType Directory -Force apps/backend/src/main/resources/security)
mkdir -p apps/backend/src/main/resources/security
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out apps/backend/src/main/resources/security/private.pem
openssl pkey -in apps/backend/src/main/resources/security/private.pem -pubout -out apps/backend/src/main/resources/security/public.pem
```

> [!IMPORTANT]
> Before starting, fill in your Neon Primary/Replica URLs, matching Redis/RabbitMQ/MinIO credentials across `infra/.env`, `apps/backend/.env`, and `apps/workers/.env`, plus `SEED_ORGANIZATIONS`, `SEED_ROOT_ORGANIZERS`, and `APP_OTP_HMAC_SECRET` in `apps/backend/.env`. Never commit `.env` files or `.pem` keys. See [Backend README](apps/backend/README.md) and [Workers README](apps/workers/README.md) for every field.

### 2A. Run Full Docker Mode (One Command — Recommended for Demo & Testing)

Make sure host ports `80`, `3000`, `5173`, `8081–8083`, `9000–9001`, and `9090` are free, then run:

```bash
cd infra
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.apps.yml ps
```

- Automatically builds and wires `unihub-backend-1` (`8081`), `unihub-backend-2` (`8082`), `unihub-workers` (`8083`), `unihub-web` (`5173`, reading `apps/web/.env` via BuildKit secret), `unihub-stripe-cli`, and all infrastructure services on `unihub-network`.
- Open **Web** at `http://localhost:5173`, **Grafana** at `http://localhost:3000`, **Mailpit** at `http://localhost:8025`, and **Swagger** at `http://localhost:8081/swagger-ui.html`.
- _(One-time for Stripe paid checkout)_ Check `docker logs unihub-stripe-cli` to align `STRIPE_WEBHOOK_SECRET` in `apps/backend/.env`, then run `docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --force-recreate backend-1 backend-2`.
- Stop while preserving data volumes: `docker compose -f docker-compose.yml -f docker-compose.apps.yml down`.

### 2B. Run Host Development Mode (Recommended for Active Coding)

1. Start local infrastructure only:
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```
2. Start each application on your host following its dedicated guide:
   - **Backend (`8081` first for Flyway, then `8082`):** [apps/backend/README.md](apps/backend/README.md)
   - **Workers (`8083`):** [apps/workers/README.md](apps/workers/README.md)
   - **Web (`5173` via Vite HMR):** [apps/web/README.md](apps/web/README.md)
   - **Mobile (Metro `8080`, connects to Nginx `80`):** [apps/mobile/README.md](apps/mobile/README.md)

<details>
<summary><strong>Ports and Service Addresses Reference</strong></summary>

| Service                 | Local Address                                     | Notes                                                                       |
| ----------------------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| Web Application         | `http://localhost:5173`                           | Vite dev server (Host mode) or Nginx SPA container (Full Docker mode)       |
| Nginx API Gateway       | `http://localhost` (port `80`)                    | Load-balances Backend 1 & 2, proxies `/unihub-media/`, blocks `/actuator/*` |
| Core Backend Node 1 / 2 | `http://localhost:8081` / `http://localhost:8082` | Direct Actuator health/metrics & Swagger UI (`:8081/swagger-ui.html`)       |
| Background Workers      | `http://localhost:8083`                           | Direct Actuator health & Prometheus metrics                                 |
| Mobile Metro Bundler    | `http://localhost:8080`                           | Runs on host; targets Nginx port `80` (`10.0.2.2` / LAN IP)                 |
| Grafana                 | `http://localhost:3000`                           | 8 pre-provisioned dashboards in folder `UniHub`                             |
| Prometheus              | `http://localhost:9090`                           | 8 scrape targets at `/targets`                                              |
| Mailpit UI / SMTP       | `http://localhost:8025` / `localhost:1025`        | Local email capture for OTPs, invitations & notifications                   |
| MinIO S3 API / Console  | `http://localhost:9000` / `http://localhost:9001` | Buckets: `unihub-media`, `unihub-brochures`, `unihub-csv-drops`             |
| RabbitMQ AMQP / UI      | `localhost:5672` / `http://localhost:15672`       | Queues: `q.notifications`, `q.search`, `q.ai.summarization`, `q.dlq.unihub` |
| Redis                   | `localhost:6379`                                  | SWR cache, Bucket4j rate limits, JWT blacklist, SSE Pub/Sub                 |
| Elasticsearch           | `http://localhost:9200`                           | Workshop full-text search index                                             |
| Neon PostgreSQL         | Cloud Primary / Read Replica endpoints            | External managed PostgreSQL; omitted from Compose                           |

</details>

---

## Monitoring and Performance

- **Grafana (`http://localhost:3000` → folder `UniHub`):** 8 IaC-provisioned dashboards covering JVM & Spring Boot, Database HikariCP, Redis & Bucket4j, RabbitMQ Metrics, Resilience4j Circuit Breakers, MinIO Storage, Nginx API Gateway, and UniHub Application Metrics (SSE, Attendance Sync, AI Summarization, HTTP 409/5xx).
- **k6 Load & Concurrency Suite ([perf/k6/README.md](perf/k6/README.md)):** 5 end-to-end scenarios targeting Nginx with an automated API + Mailpit data setup script — covering 500-VU catalog browse/SWR surges, flash-sale registration oversell guards, exact Bucket4j rate-limit enforcement, staff attendance batch sync, and 500-VU mixed workloads.

---

## Application Guides

| Directory       | Responsibility                                                       | Setup & Run Guide                               |
| --------------- | -------------------------------------------------------------------- | ----------------------------------------------- |
| `apps/backend/` | Core HTTP/SSE API, auth, registrations, payments, attendance         | [Backend README](apps/backend/README.md)        |
| `apps/workers/` | RabbitMQ consumers, email/SSE notifications, CSV batch, AI jobs      | [Workers README](apps/workers/README.md)        |
| `apps/web/`     | Student & organizer web portal (React + Vite)                        | [Web README](apps/web/README.md)                |
| `apps/mobile/`  | Offline-first staff check-in app (Expo / React Native)               | [Mobile README](apps/mobile/README.md)          |
| `infra/`        | Docker Compose (`base` + `apps` overlay), Nginx, Prometheus, Grafana | [Infrastructure README](infra/README.md)        |
| `perf/k6/`      | k6 performance test scenarios & automated test data generator        | [Performance Testing README](perf/k6/README.md) |

## Repository & Documentation Map

| Path         | Responsibility                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `docs/`      | Product overview, ADRs, system design, database schemas, delivery catalogs ([Documentation Map](docs/README.md)) |
| `contracts/` | Approved public HTTP/SSE wire contracts and standards ([Contract Registry](contracts/http/README.md))            |
| `specs/`     | Server feature and client capability specifications, tasks, and verification records                             |
| `.github/`   | Scope-aware GitHub Actions CI workflows & `CI Gate` ([CI Guide](.github/CI.md))                                  |
| `.agents/`   | Agent rules, workflows, skills, and artifact templates ([AGENTS.md](AGENTS.md))                                  |

## License

This repository is distributed under the [MIT License](LICENSE). Imported agent skills retain their applicable licenses in their respective directories.
