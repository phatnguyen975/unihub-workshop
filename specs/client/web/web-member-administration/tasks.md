# Tasks: Organization Member Administration (`web-member-administration`)

> **Capability:** `web-member-administration`  
> **Platform/Mode:** Web / `INTEGRATION` (direct React + Tailwind CSS v4 with live backend API)  
> **Status:** `APPROVED`  
> **Revision:** 1  
> **Spec Reference:** [SPEC.md](SPEC.md) revision 1  
> **Contract Reference:** [organization-member-management.md](../../../../contracts/http/features/organization-member-management.md)  
> **UI Baseline:** [Web UI Design](../../../../docs/client/web/ui-design.md) revision 6 + Web Access React Acceptance Addendum  
> **Approval:** Human approved `tasks.md` revision 1 on 2026-12-21; ready for implementation (`T1`–`T8`).

## Execution Order & Dependencies

```text
T1 (Backend detail enrichment + contract update)
  └─> T2 (Web models, validation, HTTP adapter & app composition)
        ├─> T3 (Route guards, Shell navigation & EN/VI copy)
        │     ├─> T4 (Member list page, filters, search, cursor pagination & empty/error states)
        │     ├─> T5 (Member detail page with enriched org & student info)
        │     ├─> T6 (Provision member modal dialog)
        │     └─> T7 (Suspend / Restore confirmation dialog on list & detail)
        └─> T8 (Verification, responsive/theme/a11y review & delivery records)
```

- `T1` and `T2`–`T3` can be executed sequentially so wire DTOs and contract match the exact backend output before UI wiring.
- `T4`–`T7` build cohesive vertical slices directly in React + Tailwind CSS v4 using existing `src/shared/ui/` primitives (`Avatar`, `CloseButton`, `Field`, `styles.ts`).
- No mock service fake and no plain HTML prototype are included per `SPEC.md` `D-01`.

---

## Task Breakdown

### T1 — Backend Detail Enrichment & Contract Sync

- **Goal:** Enrich `GET /api/v1/admin/organizations/users/{userId}` with nullable `organizationName`, `studentNumber`, and `studentFaculty` (`@JsonInclude(NON_NULL)`), scoped strictly to the caller's organization, and update the HTTP contract.
- **Depends on:** None
- **File Scope:**
  - `apps/backend/src/main/java/com/unihub/workshop/iam/application/ports/in/GetOrganizationMemberUseCase.java` (or a small `OrganizationMemberDetail` result record in `ports/in/`)
  - `apps/backend/src/main/java/com/unihub/workshop/iam/application/usecases/GetOrganizationMemberUseCaseImpl.java`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/application/ports/out/UserRepository.java` & `apps/backend/src/main/java/com/unihub/workshop/iam/infrastructure/persistence/UserRepositoryAdapter.java` (add `findOrganizationNameById(UUID organizationId)` using existing JDBC/JPA access)
  - Reuse existing `StudentDirectoryRepository.findAllByIds(...)` to load `studentNumber` and `faculty` when `user.studentRecordId() != null` and matching `organizationId`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/presentation/dto/MemberDetailResponse.java`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/presentation/mapper/OrganizationPresentationMapper.java`
  - `apps/backend/src/main/java/com/unihub/workshop/iam/presentation/controllers/OrganizationController.java`
  - `apps/backend/src/test/java/com/unihub/workshop/iam/application/usecases/GetOrganizationMemberUseCaseImplTest.java`
  - `apps/backend/src/test/java/com/unihub/workshop/iam/presentation/controllers/OrganizationControllerDetailTest.java`
  - `contracts/http/features/organization-member-management.md` (document new optional fields in §3.2)
- **Acceptance (`SPEC.md`):** `FR-005`, `BR-006`, `BR-008`, `AC-004`
- **Verification:** Run backend targeted unit tests (`./mvnw test -Dtest=GetOrganizationMemberUseCaseImplTest,OrganizationControllerDetailTest` in `apps/backend/`).

### T2 — Web Client Models, Validation, HTTP Adapter & Composition

- **Goal:** Add strict TypeScript client models, Zod validation schemas, `MemberAdminService` interface, HTTP adapter mapping `/api/v1/admin/organizations/users*` (including RFC 7807 error mapping for `409`, `422 student-provisioning-forbidden`, `403 self-status-modification-forbidden`, `429`, `503 Retry-After`, `401`), and wire through shared `AuthorizedApi` in `composition.ts`.
- **Depends on:** `T1`
- **File Scope:**
  - `apps/web/src/features/identity/model/members.ts` (+ `members.test.ts`)
  - `apps/web/src/features/identity/services/memberAdminService.ts`
  - `apps/web/src/features/identity/data/http/memberAdminService.ts` (+ `memberAdminService.test.ts`)
  - `apps/web/src/features/identity/data/http/index.ts` (expose `memberAdmin`)
  - `apps/web/src/features/identity/index.ts` (export public types/components)
  - `apps/web/src/app/services/composition.ts` & `apps/web/src/app/review/scenarioWiring.ts`
- **Acceptance (`SPEC.md`):** `FR-006`, `FR-007`, `FR-008`, `FR-010`, `FR-011`, `BR-002`–`BR-007`, `AC-005`–`AC-008`
- **Verification:** Unit tests covering query building, cursor/item parsing (including optional enriched fields), `provisionMember` validation & `409`/`422` mapping, `updateMemberStatus` `403`/`503` + `Retry-After` mapping, `401` handling, and invalid UUID rejection.

### T3 — Route Guards, Organizer Shell Navigation & Bilingual Copy

- **Goal:** Protect `/organizer/members` and `/organizer/members/:userId` for `ORGANIZER` with valid organization, enable organizer workspace sidebar on member routes with both **Workshops** and **Members** links (desktop inset card + mobile modal menu), and add EN/VI copy keys.
- **Depends on:** `T2`
- **File Scope:**
  - `apps/web/src/features/identity/model/access.ts` (+ `access.test.ts`)
  - `apps/web/src/app/layouts/Shell.tsx` (+ `Shell.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx`
  - `apps/web/src/shared/ui/en.json`
  - `apps/web/src/shared/ui/vi.json`
- **Acceptance (`SPEC.md`):** `FR-001`, `FR-011`, `FR-012`, `BR-001`, `MA-01`, `MA-12`, `MA-13`, `AC-001`, `AC-008`, `AC-009`
- **Verification:** Unit/component tests verifying `requiredRole`, `safeDestination` (including valid query params `role`, `isActive`, `q`, `cursor`), sidebar active indicator for both routes, and anonymous / `STUDENT` / `STAFF` access denial.

### T4 — Member List Page (Table, Filters, Search, Pagination & States)

- **Goal:** Build the mobile-first member directory page at `/organizer/members` using Tailwind v4 utilities, named scrollable table container (`role="region"`, `aria-label`, `tabIndex={0}`), `Avatar` + name/email cell, role/status badges, phone, last login, URL-synced filters (`role`, `isActive`, `q` max 200 chars), **Clear filters**, cursor **Load more** (deduplicated, error keeps rows + inline retry), empty states, caller-omission helper note, loading/error/rate-limit/offline states, and stale-response guarding.
- **Depends on:** `T3`
- **File Scope:**
  - `apps/web/src/features/identity/ui/members/MemberListPage.tsx` (+ `MemberListPage.test.tsx`)
  - `apps/web/src/features/identity/ui/members/MemberBadges.tsx` (reusable role & active-status badges following `statusTone`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (wire `/organizer/members`)
- **Acceptance (`SPEC.md`):** `FR-001`–`FR-004`, `FR-009`–`FR-012`, `MA-01`–`MA-04`, `MA-11`, `MA-13`, `AC-001`–`AC-003`, `AC-008`, `AC-009`
- **Verification:** Component tests covering initial render, filter/search URL updates & cursor reset, empty org vs. filtered empty state, **Load more** append & continuation failure retry, stale response ignored, caller helper note, and EN/VI formatting.

### T5 — Member Detail Page

- **Goal:** Build the dedicated member detail page at `/organizer/members/:userId` showing `Avatar`, full name, email, role/status badges, temporary password indicator, phone, enriched `organizationName` (with `organizationDisplayName` fallback), student section (`studentNumber`, `studentFaculty` when present), `lastLoginAt`, `createdAt`, `updatedAt`, **Suspend** / **Restore** button (hidden for self), consistent not-found panel for malformed/unknown/cross-org IDs, and **Back to Members** preserving list state when feasible.
- **Depends on:** `T3`, `T4`
- **File Scope:**
  - `apps/web/src/features/identity/ui/members/MemberDetailPage.tsx` (+ `MemberDetailPage.test.tsx`)
  - `apps/web/src/app/routes/AppRoutes.tsx` (wire `/organizer/members/:userId`)
- **Acceptance (`SPEC.md`):** `FR-005`, `FR-008`–`FR-012`, `BR-003`, `BR-006`, `BR-008`, `MA-05`, `MA-10`, `AC-004`, `AC-007`, `AC-008`
- **Verification:** Component tests covering enriched org & student fields, non-student omission, temporary password badge, invalid UUID / `404` uniform not-found state, self-status button hidden, and error/retry.

### T6 — Provision Member Modal Dialog

- **Goal:** Build the **Add member** native `<dialog>` modal triggered from `/organizer/members` (header and empty state), using React Hook Form + Zod with labeled inputs (`email`, `fullName`, optional E.164 `phoneNumber`, `role` restricted to `STAFF` / `ORGANIZER`), pending submit guard, `201` close + success toast + list refetch, and inline `409` / `422` / transient error handling preserving entered values.
- **Depends on:** `T4`
- **File Scope:**
  - `apps/web/src/features/identity/ui/members/ProvisionMemberDialog.tsx` (+ `ProvisionMemberDialog.test.tsx`)
  - Integrate trigger & refetch callback into `MemberListPage.tsx`
- **Acceptance (`SPEC.md`):** `FR-006`, `FR-007`, `BR-002`, `BR-005`, `BR-007`, `MA-06`, `MA-07`, `AC-005`
- **Verification:** Component tests covering inline validation, `STUDENT` role absent, double-submit prevention, `201` close + refetch, `409` email conflict inside modal, and `422` field error mapping.

### T7 — Suspend / Restore Confirmation Dialog

- **Goal:** Build the reusable native `<dialog>` confirmation modal for **Suspend** (`isActive: false`) and **Restore** (`isActive: true`) wired to both `MemberListPage` and `MemberDetailPage`. Explain immediate session revocation when suspending, cancel with no API call, confirm updates state strictly from canonical `200` response, and handle `503` (status unchanged + **Retry**) and `403 self-status-modification-forbidden`.
- **Depends on:** `T4`, `T5`
- **File Scope:**
  - `apps/web/src/features/identity/ui/members/MemberStatusDialog.tsx` (+ `MemberStatusDialog.test.tsx`)
  - Wire into `MemberListPage.tsx` and `MemberDetailPage.tsx`
- **Acceptance (`SPEC.md`):** `FR-008`, `BR-003`, `BR-004`, `MA-08`, `MA-09`, `AC-006`
- **Verification:** Component tests covering suspend/restore copy, cancel no-op, `200` canonical update, `503` keeps prior status + retry, and `403` self-modification handling.

### T8 — Verification, Quality Gates & Delivery Records

- **Goal:** Run formatting, lint, typecheck, unit/component tests, production build, and backend tests; review responsive/theme/a11y rules (`WEB-UI-001`–`007`, `010`, `012`–`014`); record verification results and update `docs/client/web/feature-delivery.md` (without claiming human acceptance until user confirms).
- **Depends on:** `T1`–`T7`
- **Commands:**
  - Backend: `./mvnw test -Dtest=GetOrganizationMemberUseCaseImplTest,OrganizationControllerDetailTest`
  - Web: `npm run format`, `npm run format:check`, `npm run verify` (lint + typecheck + vitest + build)
- **Manual / Target-Environment Checklist (after build):**
  - Open `/organizer/members` as an `ORGANIZER` against local backend (320/390/768/1440 px, EN/VI, Light/Dark).
  - Verify filter/search/load-more, detail view showing `organizationName` and student `studentNumber`/`studentFaculty`, provision `STAFF` & `409` duplicate email, suspend & restore (and verify suspended member cannot keep session).
- **File Scope:**
  - `specs/client/web/web-member-administration/verification.md`
  - `docs/client/web/feature-delivery.md`

---

## Verification Matrix

| Check Type                           | Scope                                                                                                                                                                                                        | Status                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Backend unit tests                   | `GetOrganizationMemberUseCaseImplTest`, `OrganizationControllerDetailTest`                                                                                                                                   | Planned (`T1`)                            |
| Web unit/component tests             | `members.test.ts`, `memberAdminService.test.ts`, `access.test.ts`, `Shell.test.tsx`, `MemberListPage.test.tsx`, `MemberDetailPage.test.tsx`, `ProvisionMemberDialog.test.tsx`, `MemberStatusDialog.test.tsx` | Planned (`T2`–`T7`)                       |
| Format / Lint / Typecheck / Build    | `npm run format:check` + `npm run verify` in `apps/web/`                                                                                                                                                     | Planned (`T8`)                            |
| Target-environment & visual check    | Live API + EN/VI + Light/Dark + 320/390/768/1440 px                                                                                                                                                          | Pending human/runtime verification (`T8`) |
| Real 200% zoom & screen-reader check | Keyboard focus, native dialogs, table region                                                                                                                                                                 | Human check                               |
