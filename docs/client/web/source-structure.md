# Web Source Structure

## Scope

React and TypeScript run through Vite in `apps/web/`. This guide defines the target architecture; the application may contain only its minimal starter until the owning setup/feature work creates the modules below. Router, styling, form, validation, state and test packages are selected separately.

## Directory Layout

```text
apps/web/
├── AGENTS.md
├── index.html
├── public/                         # Static files served by URL when needed
├── src/
│   ├── main.tsx                    # Vite/React mount and global stylesheet
│   ├── app/                        # App composition, not feature business logic
│   │   ├── App.tsx                 # App root and top-level fallback
│   │   ├── routes/                 # Route definitions and cross-feature pages
│   │   ├── layouts/                # Role-aware navigation and app shell
│   │   ├── providers/              # App-wide provider composition
│   │   ├── services/               # Select/create feature service adapters
│   │   ├── config/                 # Validated public runtime configuration
│   │   └── styles/                 # Global CSS and approved web UI tokens
│   ├── features/
│   │   └── <feature>/
│   │       ├── index.ts            # Explicit public view/type/service exports
│   │       ├── pages/              # Feature-owned page views
│   │       ├── ui/                 # Feature components and forms
│   │       ├── model/              # Client types, schemas and pure transitions
│   │       ├── services/           # Operation contracts and behavior hooks
│   │       ├── data/
│   │       │   ├── mock/           # Deterministic service fake
│   │       │   └── http/           # Approved wire mappings/adapters at integration
│   │       └── testing/            # Feature test builders/helpers
│   ├── shared/
│   │   ├── ui/                     # Reusable web controls
│   │   ├── lib/                    # Small reusable pure helpers
│   │   ├── transport/              # Generic HTTP/SSE infrastructure
│   │   ├── platform/               # Browser capability adapters
│   │   └── testing/                # Reusable render/reset helpers
│   └── assets/                     # Bundled fonts/images when needed
└── tests/
    ├── journeys/                   # Cross-feature browser journeys
    └── fixtures/                   # Coordinated platform scenarios
```

Root Vite, TypeScript, lint and package configuration stays at app root. Use `src/main.tsx` as the single mount entry; do not add `app/entry/` duplicating it. `public/` is for URL-addressed static resources, `src/assets/` for imported bundled resources. Tailwind or another chosen styling integration connects through app-level styles; shared component appearance follows the approved web baseline.

## Route and Role Composition

`app/routes/` owns URL parsing, route configuration, lazy boundaries and cross-feature page composition. `features/<feature>/pages/` owns cohesive feature views. `app/layouts/` supplies shells and role/access navigation; do not duplicate a feature solely because two roles use it. Keep route state, query parameters and deep links deliberate and validated. Loading, not-found and access/error fallbacks belong to their relevant boundary.

```mermaid
flowchart TD
  Mount[main.tsx] --> App[app composition]
  App --> Feature[Feature public surface]
  App --> Adapter[Selected service adapter]
  Feature --> Shared[Shared primitives]
  Adapter --> Shared
```

## Source Boundaries

Follow [Client Source Boundaries](../source-boundaries.md) for feature ownership, dependency direction, mock/API seams, state/live updates and testing. Capability plans map approved work to cohesive modules; a spec ID does not require a matching source folder. Platform-specific composition and lifecycle rules below complement those shared boundaries.

## Shared Foundations and Placement Conventions

These are the stable foundations new web work builds on; extend them instead of creating feature-local copies.

- `shared/lib/` holds small pure helpers with no React or feature imports: `format.ts` (locale tags, currency and date formatting for every feature), `initials.ts` (avatar initials) and `typeGuards.ts` (`isRecord`, `readString` for wire/session parsing). Feature code imports these; do not reimplement them per feature.
- `shared/ui/` holds reusable controls and compositions: `Avatar` (image or initials fallback), `Field`, `AuthLayout`, `CloseButton`, locale provider/copy (`en.json`/`vi.json`), toast notifications and `styles.ts` (shared Tailwind class compositions such as `btn`, `btnDanger`, `fieldInput`, `statusTone`). New shared appearance goes into `styles.ts` compositions or a new `shared/ui/` component, never into a CSS file.
- `shared/transport/` owns the generic HTTP transport; feature HTTP adapters under `features/<feature>/data/http/` own wire DTOs/mapping only and must not import `app/` or other features.
- Feature screen components live in `features/<feature>/ui/` (forms, panels, dialogs); multi-section screens split into a `ui/<area>/` subfolder of tab/section components orchestrated by the feature panel (e.g. `features/identity/ui/settings/`). `app/routes/` composes feature public surfaces (`features/<feature>/index.ts`) and owns guards/fallbacks (`StatusPage`); do not add routing or cross-feature wiring inside features.
- `app/review/` is DEV-only review tooling: `ReviewTools` controls and `scenarioWiring.ts` (singleton mock services plus scenario listeners). Nothing there may affect production behavior beyond selecting mock scenarios in `DEV`.
- `app/layouts/` owns the shell and role navigation; small shell-only display helpers (e.g. organization display name) live beside the shell component.
- Unit/component tests are colocated with the code they cover (`*.test.ts(x)` next to the source file); browser journeys live in `tests/journeys/` and run against the Vite `test` mode server configured in `playwright.config.ts`.
- Styling is Tailwind utilities in `className` compositions. The only stylesheet, `src/app/styles/global.css`, contains configuration and base rules only: Tailwind import, theme tokens, semantic CSS variables for light/dark, element resets, focus visibility, reduced-motion handling and shared keyframes. Semantic marker classes (e.g. `btn`, `field`, `sidebar`) may remain as test/accessibility hooks but must not carry CSS rules. Inline `style` is reserved for library-required dynamic values (e.g. react-hot-toast visibility/opacity), not static presentation.

## UniHub Web Verification Focus

Exercise discovery/filtering and pagination, login/expiry, free/paid registration, duplicate submissions, payment pending/failure/reconciliation, ticket/cancellation and authorized organizer/staff journeys when in approved scope. Treat displayed seat counts as advisory; provider responses determine reservations. Event-driven counts must reconcile with canonical queries. Test tenant/account transitions and keyboard/responsive flows, not only individual happy-path pages.

## References

- [Product Features](../../product-features.md)
- [Client Decisions](../adrs/README.md)
- [Public Contracts](../../../contracts/http/README.md)
- [Client Workflow](../../../.agents/workflows/client.md)
- [React State Structure](https://react.dev/learn/choosing-the-state-structure)
