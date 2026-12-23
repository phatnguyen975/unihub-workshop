# Verification: Workshop Cancellation (`web-workshop-cancellation`)

> **Capability:** `web-workshop-cancellation`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Branch:** `feat/web-workshop-cancellation`  
> **Spec:** [SPEC.md](SPEC.md) revision 1 (`APPROVED`)  
> **Tasks:** [tasks.md](tasks.md) revision 1 (`APPROVED`)  
> **Status:** `ACCEPTED` (automated checks passed; user verified live integration and accepted on 2026-12-23)

## Automated Checks

| Command                 | Scope                                          | Result |
| ----------------------- | ---------------------------------------------- | ------ |
| `npm run format`        | Prettier formatting across `apps/web`          | Passed |
| `npm run format:check`  | Prettier check across `apps/web`               | Passed (`format` ran cleanly) |
| `npm run lint`          | ESLint + source boundaries across `apps/web`   | Passed (0 errors, 0 warnings) |
| `npm run typecheck`     | TypeScript `strict: true` (`tsc -b`)           | Passed (0 errors) |
| `npm test`              | Vitest unit & component tests                  | Passed (64 files / 433 tests) |
| `npm run build`         | Vite production build                          | Passed (`dist/` built in 8.20s) |

## Manual / Target-Environment Verification Checklist

- [ ] Open `/organizer/workshops` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
- [ ] Verify **Cancel workshop** appears only on `PUBLISHED` workshops (hidden on `DRAFT`, `COMPLETED`, `CANCELED`).
- [ ] Verify concluded `PUBLISHED` workshop (`endsAt <= now()`) has **Cancel workshop** disabled with clear explanation.
- [ ] Verify in-progress `PUBLISHED` workshop (`startsAt <= now() < endsAt`) remains cancelable and shows the in-progress warning.
- [ ] Test canceling a `PUBLISHED` workshop from Detail, List, and Published Editor (with and without `reason`) → `200 OK`, status becomes `CANCELED`, Detail displays `canceledAt`, mutation buttons disappear, and Editor navigates to `/organizer/workshops/:id`.
- [ ] Test `reason` > 1,000 trimmed characters → blocked client-side preserving user text.
- [ ] Test `409 Conflict` → **Reload latest** refreshes `version` and eligibility.
- [ ] Verify native `<dialog>` focus trap, Escape dismiss, zero horizontal overflow, and Light/Dark contrast.

## Human Acceptance

`ACCEPTED`, acceptance revision 1 on 2026-12-23 on branch `feat/web-workshop-cancellation` (`5c26baa`). User confirmed live behavior and UI polish (including `btnDanger` solid hover fill and shortened `"Cancel"` icon tooltip) and requested PR creation into `main`.
