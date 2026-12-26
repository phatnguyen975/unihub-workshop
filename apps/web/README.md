# UniHub Workshop — Web Application

Student and Organizer web portal for UniHub Workshop, built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS 4**, **TanStack Query**, and **Stripe Elements**.

## Responsibilities

- **Student Experience:** Workshop catalog browsing/search, workshop details & AI brochure summary, free & Stripe paid registration checkout, QR ticket viewing, payment history, real-time in-app notifications (SSE), profile & session management.
- **Organizer Experience:** Workshop draft authoring (rich text, cover image, speakers, PDF brochure upload), publishing/rescheduling/cancellation, staff assignment, live registration roster & attendance monitoring (SSE), organization member management, payment history, and student CSV ingestion reports.
- **Staff Web View:** Assigned workshops overview for staff accounts.

## Prerequisites

- **Host Development Mode:** [Node.js 24+](https://nodejs.org/) (with `npm`), and the UniHub API Gateway running on `http://localhost` (port `80`).
- **Full Docker Mode:** [Docker with Compose](https://docs.docker.com/compose/install/).

## Configuration (`apps/web/.env`)

Copy `apps/web/.env.example` to `apps/web/.env`:

```bash
# Linux / macOS
cp apps/web/.env.example apps/web/.env

# Windows PowerShell
Copy-Item apps/web/.env.example apps/web/.env
```

Configure the public Vite variables:

```dotenv
# Nginx API Gateway URL (port 80)
VITE_API_BASE_URL=http://localhost

# Public Stripe Sandbox publishable key (pk_test_...) for paid workshop checkout
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key
```

> `VITE_*` variables are embedded into the browser bundle at build time. Never place secret keys (`sk_test_...`, `whsec_...`) in `apps/web/.env`.

## Running in Host Development Mode

From `apps/web/`:

```bash
npm ci
npm run dev
```

Open **`http://localhost:5173`** in your browser. Vite Hot Module Replacement (HMR) updates changes immediately.

## Running in Full Docker Mode

The production static build is defined in [Dockerfile](Dockerfile) (`node:24-alpine` builder → `nginx:1.30-alpine` runtime) with SPA routing configured in [nginx.conf](nginx.conf).

Stop any host Vite server on `5173`, then from `infra/`:

```bash
docker compose -f docker-compose.yml -f docker-compose.apps.yml up -d --build
```

How `unihub-web` works in Full Docker Mode:

- Serves the compiled SPA at **`http://localhost:5173`** with `try_files $uri $uri/ /index.html;` (deep-link refreshes work on every route), gzip compression, immutable caching for `/assets/`, and a `/healthz` healthcheck.
- Automatically reads `apps/web/.env` during `npm run build` via a BuildKit build secret (`secrets: [web_env]`) — you do not need to duplicate `VITE_STRIPE_PUBLISHABLE_KEY` into `infra/.env`, and `.env` is never stored in the final image.

## Scripts and Verification

Run from `apps/web/`:

| Command                | Purpose                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Start Vite development server (`http://localhost:5173`)     |
| `npm run build`        | Type-check (`tsc -b`) and build production bundle (`dist/`) |
| `npm run preview`      | Preview the local production build                          |
| `npm run lint`         | Run ESLint                                                  |
| `npm run typecheck`    | Run TypeScript compiler checks                              |
| `npm test`             | Run Vitest unit & component tests                           |
| `npm run test:e2e`     | Run Playwright end-to-end tests                             |
| `npm run verify`       | Run `lint` + `typecheck` + `test` + `build`                 |
| `npm run verify:all`   | Run `verify` + Playwright E2E tests                         |
| `npm run format:check` | Check Prettier formatting                                   |

## Troubleshooting

| Issue                                     | Fix                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| API requests fail with network/CORS error | Confirm Nginx is healthy on `http://localhost/healthz` and `VITE_API_BASE_URL=http://localhost`. |
| Stripe payment form does not render       | Set a valid `pk_test_...` in `apps/web/.env`; in Docker mode rebuild with `up -d --build web`.   |
| Workshop cover/avatar images fail         | Confirm MinIO (`9000`) and Nginx `/unihub-media/` proxy (`80`) are running and healthy.          |
