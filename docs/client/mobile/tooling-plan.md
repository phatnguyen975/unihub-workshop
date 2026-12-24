# Mobile Tooling Setup Plan

> **Status:** APPROVED (Scope Confirmed in Session)<br>
> **Revision:** 1<br>
> **Approval:** Human confirmed the mobile package stack, Expo Go compatibility target, StyleSheet + theme tokens styling approach and direct-integration readiness on 2026-12-25. Setup evidence and outstanding checks are recorded in [Mobile Tooling](tooling.md).

## Scope and Prerequisites

Configure the existing React Native / TypeScript / Expo Router application in `apps/mobile/` using [Mobile Experience Map](experience-map.md), [Mobile Feature Delivery](feature-delivery.md), [Mobile Source Structure](source-structure.md), [Mobile Persistence Design](database-schema.md), [ADR-002](../adrs/ADR-002-mobile-app-framework.md) and [ADR-003](../adrs/ADR-003-mobile-local-database.md). Work is app-local; no backend, worker, web, infrastructure or public contract changes.

## Package Selection

All native modules are selected strictly from **Expo SDK 58 bundled modules** so the app remains 100% runnable in **Expo Go** on physical Android/iOS devices without requiring custom native builds during feature development.

| Concern                    | Selected Packages                                                                               | Responsibility                                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Routing                    | `expo-router`, `react-native-screens`, `react-native-safe-area-context`                         | File-based native navigation (`src/app/` routes/layouts only), safe areas and typed routes                    |
| Remote / Server State      | `@tanstack/react-query`                                                                         | Async API state, cache identity, invalidation and reconnect refetching behind feature service contracts       |
| Form State & Validation    | `react-hook-form`, `zod`, `@hookform/resolvers`                                                 | Typed client schemas, API payload validation, form drafts and field-level error handling                      |
| Styling, Icons & Vector    | React Native `StyleSheet`, `lucide-react-native`, `react-native-svg`                            | Semantic theme tokens matching Web 1:1, consistent Lucide icons and crisp UniHub SVG brand logo               |
| Local Persistence (SQLite) | `expo-sqlite`                                                                                   | Durable JSI-based local SQLite for `mobile_assigned_workshops`, `mobile_public_keys` and `mobile_sync_queue`  |
| Secure Token Storage       | `expo-secure-store`                                                                             | OS Keychain/Keystore encrypted persistence for staff `accessToken` and `refreshToken`                         |
| Camera & QR Scanning       | `expo-camera`                                                                                   | Native camera viewfinder, QR barcode scanning, permission flow and torch control                              |
| Haptics & Connectivity     | `expo-haptics`, `expo-network`                                                                  | Tactile scan feedback (success/duplicate/invalid) and connectivity observation hints                          |
| Crypto & Media             | `expo-crypto`, `expo-image-picker`                                                              | Device UUID generation (`sync_id`), SHA-256 digest for offline RS256 QR verification, and staff avatar picker |
| Unit / Component Testing   | `jest`, `jest-expo`, `@types/jest`, `@testing-library/react-native`                             | Deterministic model, SQLite-adapter, service and accessible RN component behavior verification                |
| Linting & Formatting       | `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals`, `prettier` | Strict lint checks, React Hooks rules and enforced `src/` import boundaries (`tooling/eslint-boundaries.mjs`) |

### Deliberate Omissions

- **No NativeWind / Tailwind CSS:** Avoided to prevent Metro/Babel compatibility friction with Expo 58 / React Native 0.88 and keep styling deterministic via typed `StyleSheet` tokens aligned 1:1 with Web.
- **No Axios / Redux / UI Component Kits:** Native `fetch` behind `src/shared/transport/`, TanStack Query for server state and focused shared native controls under `src/shared/ui/` keep the stack lean and consistent with `apps/web/`.
- **Offline RS256 Verification Strategy:** Because Hermes/Expo Go does not bundle Node `crypto` or full Web Crypto `RSASSA-PKCS1-v1_5`, offline QR signature verification against the server's RSA PEM public key (`GET /api/v1/auth/public-key`) is implemented in pure TypeScript using `BigInt` modular exponentiation + `expo-crypto` SHA-256 (SPKI/ASN.1 DER parser + PKCS#1 v1.5 digest verification) inside `src/shared/platform/` — zero native build dependencies required.

## Ownership and Source Boundaries

- `src/app/` contains Expo Router routes and layouts only; it may import `src/bootstrap/`, feature public exports (`src/features/<feature>`) and `src/shared/`.
- `src/bootstrap/` owns providers, adapter factories, public runtime config and startup/migration/foreground lifecycle; it may import feature public exports and explicit `src/features/<feature>/data/{mock,http,local}/index` entrypoints.
- `src/features/<feature>/` owns cohesive product responsibilities; features cannot import `app/`, `bootstrap/` or another feature.
- `src/shared/` owns reusable native UI, theme tokens, i18n, HTTP/SSE transport and platform wrappers (`expo-sqlite`, `expo-camera`, `expo-secure-store`, `expo-network`, `expo-crypto`); it cannot import `app/`, `bootstrap/` or `features/`.
- No module in `src/` may import another app or repository internals outside `apps/mobile/src/`.

## Verification Criteria

- `npm run lint` — ESLint and custom mobile import boundary enforcement pass with zero errors.
- `npm run typecheck` — Strict TypeScript (`tsc --noEmit`) passes with zero errors.
- `npm test` — Jest + `jest-expo` + React Native Testing Library smoke and unit/component suites pass.
- `npm run verify` — Runs `lint`, `typecheck` and `test` sequentially.
- Physical-device verification (Expo Go on Android/iOS) remains explicitly tracked per capability for camera/QR, haptics, SQLite durability across relaunch, keyboard avoidance and real-device light/dark appearance.
