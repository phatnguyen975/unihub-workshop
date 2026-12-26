# UniHub Workshop — Mobile Check-In Application

Offline-first staff check-in mobile application for UniHub Workshop, built with **React Native 0.88**, **Expo SDK 58**, **Expo Router**, **SQLite**, and **Expo Camera**.

## Responsibilities

- **Staff Access & Security:** RS256 JWT login, refresh rotation, temporary-password onboarding, account profile/avatar/password/session management.
- **Assigned Workshops & Offline Preparation:** Fetches staff-assigned workshops, caches workshop rosters and the server's RSA public key (`GET /api/v1/auth/public-key`) into local SQLite for offline check-in.
- **Offline QR Ticket Capture:** Scans student QR tickets with the device camera, verifies RS256 signatures locally without internet access, prevents duplicate local scans, and queues attendance entries in SQLite.
- **Batch Attendance Sync & Live Monitoring:** Synchronizes queued check-ins via `POST /api/v1/workshops/{id}/attendances/sync` (`207 Multi-Status`, idempotent) and tracks live attendance counts via Server-Sent Events (`/api/v1/stream/events`).
- **Notifications:** Receives and manages staff notifications.

## Why Mobile Runs on the Host (Not in Docker)

The mobile app is **intentionally not containerized**. Running Expo/React Native requires direct access to an Android Emulator, iOS Simulator, or a physical phone over LAN/USB (with camera hardware for QR scanning). Run the backend and infrastructure in either **Full Docker Mode** or **Host Development Mode**, and run `apps/mobile` directly on your host machine pointing to the Nginx gateway on port `80`.

## Prerequisites

- [Node.js 24+](https://nodejs.org/) (with `npm`).
- One of:
  - A **physical phone** on the same Wi-Fi network with **Expo Go** installed (recommended for testing real camera QR scanning).
  - **Android Studio Emulator** or **iOS Simulator** (macOS).
- UniHub API Gateway (Nginx) running on port `80` (either Full Docker Mode or Host Development Mode).

## Configuration (`apps/mobile/.env`)

Copy `apps/mobile/.env.example` to `apps/mobile/.env`:

```bash
# Linux / macOS
cp apps/mobile/.env.example apps/mobile/.env

# Windows PowerShell
Copy-Item apps/mobile/.env.example apps/mobile/.env
```

Set `EXPO_PUBLIC_API_BASE_URL` based on where you run the mobile app:

| Target Device                   | `EXPO_PUBLIC_API_BASE_URL` Example | Notes                                                              |
| ------------------------------- | ---------------------------------- | ------------------------------------------------------------------ |
| **Physical Phone (same Wi-Fi)** | `http://<YOUR-LAN-IP>:80`          | Find LAN IPv4 via `ipconfig` (Windows) or `ifconfig` (macOS/Linux) |
| **Android Studio Emulator**     | `http://10.0.2.2:80`               | `10.0.2.2` routes to the host machine's `localhost`                |
| **iOS Simulator (macOS)**       | `http://localhost:80`              | Shares host loopback interface                                     |

### Media & Image Loading (MinIO over Nginx Port 80)

Workshop cover images and user avatars stored in MinIO often have URLs referencing `http://localhost:9000/unihub-media/...`. Because `localhost` on a phone refers to the phone itself:

- Nginx exposes a read-only proxy at `/unihub-media/` on port **`80`** forwarding to MinIO.
- The mobile app automatically rewrites local MinIO URLs (`localhost`, `127.0.0.1`, `minio`) through `resolveMediaUrl()` ([resolveMediaUrl.ts](src/shared/transport/resolveMediaUrl.ts)) to your `EXPO_PUBLIC_API_BASE_URL` on port `80`.
- Mobile therefore only needs port **`80`** reachable on your host — both newly uploaded images and older images saved with `localhost:9000` load seamlessly.

## Running the App

From `apps/mobile/`:

```bash
npm ci
npm start
```

This starts the Expo Metro bundler on port **`8080`** (avoiding backend ports `8081–8083`):

- **Physical Phone:** Scan the QR code shown in the terminal with **Expo Go** (Android) or the Camera app (iOS).
- **Android Emulator:** Press `a` in the Expo terminal or run `npm run android`.
- **iOS Simulator (macOS):** Press `i` in the Expo terminal or run `npm run ios`.

### Windows Firewall Note (Physical Devices)

If a physical phone on the same Wi-Fi cannot reach the API or Metro bundler, allow inbound TCP traffic on ports **`80`** (Nginx API & media) and **`8080`** (Expo Metro) for your Private network profile in Windows Defender Firewall.

## Scripts and Verification

Run from `apps/mobile/`:

| Command                | Purpose                                               |
| ---------------------- | ----------------------------------------------------- |
| `npm start`            | Start Expo Metro bundler on port `8080`               |
| `npm run android`      | Launch on Android Emulator / connected Android device |
| `npm run ios`          | Launch on iOS Simulator (macOS)                       |
| `npm run lint`         | Run ESLint                                            |
| `npm run typecheck`    | Run TypeScript compiler checks (`tsc --noEmit`)       |
| `npm test`             | Run Jest unit and React Native Testing Library tests  |
| `npm run verify`       | Run `lint` + `typecheck` + `test`                     |
| `npm run format:check` | Check Prettier formatting                             |

## Troubleshooting

| Issue                                          | Fix                                                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Network error when logging in on phone         | Verify `EXPO_PUBLIC_API_BASE_URL` uses your host LAN IPv4 (not `localhost`) and port `80` is open in firewall.              |
| Cover or avatar images fail to load            | Test `http://<YOUR-LAN-IP>/unihub-media/...` in the phone's browser; confirm `unihub-nginx` and `unihub-minio` are healthy. |
| Offline QR verification fails after key change | Refresh the cached RSA public key while online (`GET /api/v1/auth/public-key`) or re-prepare the workshop.                  |
| Expo Go cannot connect to Metro bundler        | Confirm phone and computer are on the same Wi-Fi and port `8080` is allowed through the firewall.                           |
