# Mobile Tooling

## Scope and Runtime

App-local setup for the Expo / React Native / TypeScript application in `apps/mobile/` under [Mobile Tooling Plan](tooling-plan.md). Local verification ran on Node `v26.13.0` / npm `11.20.0`. Use `npm ci` from `apps/mobile/` after checkout. On Windows PowerShell, use `npm.cmd` / `npx.cmd` when script execution policy blocks `.ps1` wrappers.

Runtime target: **Expo Go (SDK 58)** on physical Android/iOS devices. All native dependencies are Expo SDK 58 bundled modules so day-to-day feature development uses Metro + Fast Refresh without custom native builds.

## Package Baseline

These are the versions installed and verified at setup; `apps/mobile/package-lock.json` owns exact dependency resolution.

| Package                          | Version Range          | Role                                                     |
| -------------------------------- | ---------------------- | -------------------------------------------------------- |
| `expo`                           | `~58.0.23`             | Expo runtime & CLI (`58.1.19`)                           |
| `expo-router`                    | `~58.0.30`             | File-based native navigation (`src/app/`)                |
| `react` / `react-native`         | `19.3.0` / `0.88.1`    | React Native core                                        |
| `react-native-safe-area-context` | `~5.11.1`              | Safe-area insets for Android/iOS                         |
| `react-native-screens`           | `~4.30.1`              | Native navigation screen containers                      |
| `expo-sqlite`                    | `~58.0.20`             | Durable JSI SQLite local storage (ADR-003)               |
| `expo-camera`                    | `~58.0.15`             | Camera preview, QR barcode scanning, torch & permissions |
| `expo-secure-store`              | `~58.0.4`              | Keychain/Keystore encrypted token storage                |
| `expo-haptics`                   | `~58.0.8`              | Tactile feedback for QR scan outcomes                    |
| `expo-network`                   | `~58.0.6`              | Network connectivity observation hints                   |
| `expo-crypto`                    | `~58.0.9`              | UUID generation (`sync_id`) & SHA-256 digest             |
| `expo-image-picker`              | `~58.0.10`             | Staff avatar image selection                             |
| `react-native-svg`               | `15.16.0`              | Vector rendering for UniHub logo & Lucide icons          |
| `lucide-react-native`            | `^1.96.0`              | Icon set matching `lucide-react` on Web                  |
| `@tanstack/react-query`          | `^5.108.9`             | Server state, caching & reconnect invalidation           |
| `react-hook-form`                | `^7.94.0`              | Form state & submission lifecycle                        |
| `zod`                            | `^4.6.7`               | Client & wire schema validation                          |
| `@hookform/resolvers`            | `^7.0.27`              | Zod resolver for React Hook Form                         |
| `jest` / `jest-expo`             | `~30.5.2` / `~58.0.18` | Unit & component test runner                             |
| `@testing-library/react-native`  | `^14.1.1`              | Accessible React Native component testing                |
| `eslint` / `typescript-eslint`   | `^10.17.0` / `^8.77.0` | Linting & custom import boundary enforcement             |
| `prettier`                       | `^3.10.3`              | Code formatting                                          |
| `typescript`                     | `~6.0.3`               | Strict TypeScript (`strict: true`)                       |

## Commands

Run from `apps/mobile/`:

| Command                | Purpose                                            |
| ---------------------- | -------------------------------------------------- |
| `npm run start`        | Start Expo Metro dev server (scan QR with Expo Go) |
| `npm run android`      | Launch on connected Android device                 |
| `npm run ios`          | Launch on iOS device                               |
| `npm run lint`         | ESLint + mobile source import boundary checks      |
| `npm run typecheck`    | Strict TypeScript check (`tsc --noEmit`)           |
| `npm test`             | Jest + `jest-expo` unit & component tests          |
| `npm run test:watch`   | Interactive Jest watch mode                        |
| `npm run format`       | Format codebase with Prettier                      |
| `npm run format:check` | Check formatting without writing                   |
| `npm run verify`       | Run `lint`, `typecheck` and `test` sequentially    |

## Testing and API Notes

- **RNTL v14 Async `render`:** `@testing-library/react-native` `^14.1.1` with React 19 uses an async `render(...)`. Always `await render(<Component />)` in component tests before querying `screen`.
- **TypeScript 6 Jest Globals:** `tsconfig.json` explicitly includes `"types": ["jest"]` so `describe`, `it` and `expect` resolve under TypeScript 6.
- **Offline RS256 QR Verification:** `GET /api/v1/auth/public-key` supplies an X.509 SPKI RSA PEM key. Implement offline verification in pure TypeScript (`src/shared/platform/`) using `expo-crypto` SHA-256 + `BigInt` RSA modular exponentiation so verification works in Expo Go and Jest without native OpenSSL/JSI modules.
- **Expo Plugins:** `app.json` registers `expo-router`, `expo-sqlite` and `expo-secure-store`.

## Import Boundaries

ESLint enforces [Mobile Source Structure](source-structure.md) via `apps/mobile/tooling/eslint-boundaries.mjs` and `apps/mobile/eslint.config.mjs`:

- `src/shared/` cannot import `src/app/`, `src/bootstrap/` or `src/features/`.
- `src/features/<feature>/` cannot import `src/app/`, `src/bootstrap/` or another feature.
- `src/bootstrap/` cannot import `src/app/`, and may import only feature public exports (`features/<feature>` / `index.ts`) or explicit `features/<feature>/data/{mock,http,local}/index` adapter entrypoints.
- `src/app/` may import only `src/bootstrap/`, feature public exports and `src/shared/`.
- No file under `src/` may import outside `apps/mobile/src/`.

## Verification Evidence

Verified on 2026-12-25 (`docs/mobile-workflow-prep`):

- `npm run lint` (`eslint .`): **PASS** (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 errors).
- `npm test` (`jest`): **PASS** — 1 suite, 2 tests passed (`tests/tooling/smoke.test.tsx`: RNTL async `render` of starter `HomeScreen`, `zod` schema validation and `QueryClient` instantiation).
- `npm run verify`: **PASS**.
- **Pending Native Verification:** Physical-device Expo Go launch, camera/QR scan, haptics, `expo-sqlite` persistence across app relaunch and real-device light/dark theme checks remain pending until capability implementation runs on a physical device.
