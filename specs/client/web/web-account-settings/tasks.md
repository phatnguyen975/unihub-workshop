# Implementation Plan: Profile and Account Security (`web-account-settings`)

> **Capability:** `web-account-settings` · **Platform / Mode:** Web / `MOCK`  
> **Status:** `DRAFT` · **Revision:** 1  
> **Spec:** [SPEC.md](./SPEC.md) · **Prototype:** HTML prototype (retired after React acceptance)

## Architecture and Constraints

- Follow `docs/client/web/source-structure.md`: `identity` owns account settings state, validation, and service interfaces/fakes; `shared` provides reusable presentation; `app` owns routing (`/account/settings` or `/settings`) and adapter wiring.
- Reuse `Shell.tsx` and `global.css` tokens/styles directly. Keep the authenticated header (with avatar dropdown) and footer intact, and use the left-sidebar + right-content-panel layout established in the prototype.
- Keep all verification (`npm run verify` and `npm run verify:all` / Playwright screenshot comparison across desktop & mobile, EN/VI, light/dark) green before completion.

## Tasks

- [x] **T-001 — Account Settings Domain Models and Mock Service (`identity`)**
  - Define client models for profile (`email`, `role`, `fullName`, `phoneNumber`, `avatarUrl`), password change, and paginated active sessions (`id`, `deviceInfo`, `ipAddress`, `createdAt`, `isCurrentSession`).
  - Implement mock service methods (`getProfile`, `updateProfile`, `uploadAvatar`, `changePassword`, `listSessions`, `revokeSession`, `revokeAllOtherSessions`) sharing synthetic account/session state with `web-access` so password changes and session revocations take effect across login/session checks.
  - Support deterministic error scenarios (`wrong-current-password`, `invalid-avatar`, `503` unavailable, `401` session expired).
  - **Verify:** Unit tests for service state transitions, validation rules (`BR-001`–`BR-007`), and session revocation.

- [x] **T-002 — Account Settings UI, Sidebar Tabs, and Header Avatar Dropdown (`identity` + `app`)**
  - Build `AccountSettingsPage` using `global.css` styles with a left sidebar containing separate tabs (`Profile & Avatar`, `Password & Security`, `Active Sessions`, plus role-aware workspace links) and a right content panel.
  - Implement Profile & Avatar tab (immutable `email`/`role`, editable `fullName`/`phoneNumber`, avatar file validation + preview), Password & Security tab (visibility toggles, policy validation, draft clearing), and Active Sessions tab (pagination, current-session badge, confirmation dialog for single/current/bulk revocation).
  - Update `Shell.tsx` header when authenticated: replace Login button with the user's avatar (or default initials), opening a styled dropdown with: top (name & email), middle (navigation links such as Discover workshops & Account settings), and bottom (Logout), with clear hover/focus effects and colors.
  - **Verify:** Component tests covering `WAS-01`–`WAS-06` and `AC-001`–`AC-006`.

- [x] **T-003 — Copy Keys and Visual Verification**
  - Add `web-account-settings` keys to existing `apps/web/src/shared/ui/{en,vi}.json` and verify `aria-live` status announcements.
  - Run `npm run verify` (lint, typecheck, unit/component tests, build) and Playwright screenshot checks at `390x844` and `1440x900` in EN/VI and light/dark themes to compare layout and visual quality against `global.css`.
  - **Verify:** `npm run verify` and browser screenshot inspection pass with zero horizontal overflow and no console/page errors.
