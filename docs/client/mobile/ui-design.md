# UniHub Workshop — Mobile UI Design

> **Status:** APPROVED<br>
> **Revision:** 1<br>
> **Experience Map:** [Mobile Experience Map](experience-map.md) (Revision 1, APPROVED)<br>
> **Approval:** Human approved mobile UI baseline revision 1 (including scoped exception `MOB-EX-001` omitting HTML `foundation-prototype/`) on 2026-12-25. Approval covers the platform visual, navigation, component and interaction baseline; capability bundles and implementation require their own scope.

## Scope and Design Direction

This baseline governs the React Native (Expo) mobile application in `apps/mobile/`, serving provisioned check-in `STAFF` only. It aligns visual identity, color tokens and logo proportions directly with [Web UI Design](../web/ui-design.md) (Revision 6) while optimizing layout, touch ergonomics and feedback for fast, one-handed, offline-first on-site check-in.

Design principles:

- **Brand Consistency:** Reuse the exact UniHub cobalt/lime brand palette, semantic surface/ink tokens and `U`-plus-diamond vector logo from web so staff moving between web and mobile experience one cohesive product.
- **Speed Under Pressure:** Check-in happens at crowded, sometimes dim venue entrances. Prioritize high-contrast status indicators, large thumb-friendly hit targets, continuous QR scanning without modal friction, and immediate visual + haptic confirmation.
- **Offline Honesty:** Never disguise locally recorded scans as server-confirmed attendance. Keep connectivity, offline preparation freshness and pending sync counts unmistakably visible outside the camera viewfinder.
- **Native Ergonomics:** Respect Android/iOS safe areas, system typography, hardware back / edge-swipe navigation and light/dark appearance preferences.

## Rule Registry

| Rule ID    | Criterion                                                                                                                       | Applies to                         | Verification                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------- |
| MOB-UI-001 | Use semantic theme tokens matching web light/dark palettes; pair lime accent (`#DBF76A`) exclusively with dark ink (`#162142`)  | All screens and components         | Light & dark device inspection, contrast check        |
| MOB-UI-002 | Preserve UniHub vector logo/symbol proportions, cobalt field, white `U` and lime diamond across splash, login and headers       | Access, shell, app icon            | SVG & physical-device visual inspection               |
| MOB-UI-003 | Root navigation uses 3 bottom tabs (`Workshops`, `Notifications`, `Account`); check-in workflows live inside Selected Workshop  | Root shell & workspace navigation  | Navigation flow & back-gesture inspection             |
| MOB-UI-004 | Show persistent Offline / Pending Sync status pill whenever offline or pending queue count > 0, visible outside camera view     | Authenticated workspace & tabs     | Offline & pending-queue device scenarios              |
| MOB-UI-005 | Support Light and Dark themes (defaulting to system, overridable in Account Settings) and verify both independently             | All screens                        | Independent light & dark physical-device check        |
| MOB-UI-006 | Support bilingual EN/VI with equal functional coverage; default to EN on first launch and persist user selection locally        | All copy, labels, errors, empty UI | EN/VI switch, relaunch persistence & truncation check |
| MOB-UI-007 | QR scanner uses full-screen dark viewfinder, torch toggle, haptic feedback, 1.5–2s cooldown and non-blocking result banner      | `mobile-ticket-capture`            | Physical-device camera & rapid-scan check             |
| MOB-UI-008 | Visually separate locally recorded/pending scans from server-confirmed attendance; never present pending as server-confirmed    | Capture, sync queue, attendance    | Capture, offline sync & monitoring scenarios          |
| MOB-UI-009 | Touch targets are at least 44×44 dp/pt (48 dp recommended for primary actions); respect safe-area insets and keyboard avoidance | All interactive controls & forms   | Physical Android/iOS layout & keyboard check          |
| MOB-UI-010 | Loading, empty, offline, permission-denied, error and success states always present clear next recovery actions                 | All 8 logical screens              | State matrix & error-recovery scenarios               |
| MOB-UI-011 | Destructive or data-risking actions (logout with pending queue, revoke session) require explicit confirmation and preserve data | Account settings, session handling | Confirmation dialog & queue-retention check           |
| MOB-UI-012 | Support accessible labels/roles, dynamic text scaling without clipping primary actions, and reduced-motion preferences          | All interactive UI and feedback    | Accessibility & font-scale device check               |

## Semantic Tokens and Typography

### Color Tokens (1:1 Alignment with Web)

Define these tokens in `apps/mobile/src/shared/theme/tokens.ts` and consume them through a typed theme context (never hardcode raw hex values in feature screens).

| Token             | Light                 | Dark                  | Role                                                       |
| ----------------- | --------------------- | --------------------- | ---------------------------------------------------------- |
| `brand`           | `#234BEB`             | `#9CADFF`             | Primary actions, active tab, links, focus borders          |
| `brandHover`      | `#1838BB`             | `#B9C5FF`             | Pressed state for primary controls                         |
| `onBrand`         | `#FFFFFF`             | `#162142`             | Foreground text/icon placed on `brand` fill                |
| `accent`          | `#DBF76A`             | `#DBF76A`             | Brand highlight, QR frame corners, high-visibility accents |
| `onAccent`        | `#162142`             | `#162142`             | Foreground text/icon placed on `accent` fill               |
| `ink`             | `#162142`             | `#EDF1FF`             | Primary text and headings                                  |
| `muted`           | `#55617B`             | `#B2BDD6`             | Secondary labels, timestamps, metadata                     |
| `surface`         | `#FFFFFF`             | `#111A2E`             | Cards, sheets, tab bar, input fills                        |
| `surfaceElevated` | `#FFFFFF`             | `#18243E`             | Modals, floating banners, elevated overlays                |
| `canvas`          | `#F6F8FC`             | `#0B1222`             | Screen background                                          |
| `line`            | `#DCE2EF`             | `#33415B`             | Card dividers, hairline borders                            |
| `fieldLine`       | `#7A859C`             | `#7F8DA8`             | Text input and control borders                             |
| `tint`            | `#EDF1FF`             | `#27365A`             | Selected chips, active pills, subtle brand surfaces        |
| `success`         | `#166345`             | `#8EE0B3`             | Confirmed / locally recorded success foreground            |
| `successSurface`  | `#E8F7F0`             | `#123326`             | Success chip / banner background                           |
| `warning`         | `#9A5B00`             | `#FFD17A`             | Offline, stale cache, pending sync, duplicate scan text    |
| `warningSurface`  | `#FFF6E5`             | `#38280E`             | Warning banner / chip background                           |
| `danger`          | `#B42335`             | `#FFABBA`             | Invalid ticket, failed sync, destructive action foreground |
| `dangerSurface`   | `#FDECEE`             | `#3D161E`             | Error banner / chip background                             |
| `cameraScrim`     | `rgba(11,18,34,0.72)` | `rgba(11,18,34,0.78)` | Dark translucent overlay around QR scan window             |

Rules:

- Dark mode primary buttons use `brand` (`#9CADFF`) fill with `onBrand` (`#162142`) text for WCAG AA contrast.
- Status badges always pair an icon + concise text label + semantic surface/foreground (never color alone).

### Brand Identity and Logo

Render the UniHub vector identity via `react-native-svg` in `src/shared/ui/BrandLogo.tsx`, matching `docs/client/web/foundation-prototype/assets/unihub-symbol.svg` and `unihub-logo.svg` exactly:

- **Symbol (`64×64` viewBox):** Rounded square (`rx="18"`) filled `#234BEB`, white `U` glyph (`#FFFFFF`), top-right rotated diamond filled `#DBF76A`. Never recolor the symbol in dark mode.
- **Full Wordmark:** Symbol + `UniHub` bold wordmark in `ink` (`#162142` in light mode, `#EDF1FF` in dark mode), paired with a subtle `STAFF` pill badge on the login screen to reinforce role scope.
- **App Icon & Splash:** Generate native app icon and adaptive Android icon from the exact `unihub-symbol` cobalt/white/lime geometry.

### Typography, Spacing and Radii

Use the platform native sans-serif stack (San Francisco on iOS, Roboto on Android) for crisp Vietnamese diacritic rendering and zero custom-font load delay.

| Style          | Size (sp/pt) | Line Height | Weight | Usage                                       |
| -------------- | ------------ | ----------- | ------ | ------------------------------------------- |
| `display`      | 28           | 34          | 700    | Login heading, large attendance counters    |
| `title`        | 22           | 28          | 700    | Screen titles, workshop detail title        |
| `sectionTitle` | 18           | 24          | 600    | Card headers, bottom-sheet titles           |
| `body`         | 16           | 24          | 400    | Primary body text, input text               |
| `bodyStrong`   | 16           | 24          | 600    | Button labels, primary list rows            |
| `meta`         | 14           | 20          | 400    | Date/time, location, secondary descriptions |
| `caption`      | 12           | 16          | 500    | Status badges, tab labels, timestamps       |

- **Spacing scale (4 pt rhythm):** `4`, `8`, `12`, `16`, `20`, `24`, `32`. Standard horizontal screen padding is `16`.
- **Corner radii:** Inputs & buttons `12`, status pills `999` (full pill), cards `16`, bottom sheets / dialogs `20–24`.
- **Tabular numerals:** Use `fontVariant: ["tabular-nums"]` for attendance totals, queue counts and timestamps so live updates do not jitter.

## Layout and Navigation

### Information Architecture

```text
Unauthenticated Stack
├── Login (MS-01)
└── Temporary Password Change (MS-01, forced gate when required)

Authenticated Shell (Bottom Tab Bar — 3 Tabs)
├── Tab 1: Workshops (MS-03 Assigned Workshops List)
│   └── [Push] Workshop Check-in Workspace (Selected Workshop Context)
│       ├── Persistent Header: Workshop title, offline/pending status pill
│       ├── Segmented Sub-Navigation:
│       │   ├── Overview & Prep (MS-04 Offline Readiness & Key Freshness)
│       │   ├── Queue (MS-06 Attendance Queue & Reconciliation)
│       │   └── Status (MS-07 Assigned Workshop Attendance Status)
│       └── Primary Floating / Sticky CTA: "Scan QR"
│           └── [Full-Screen Modal] QR Scanner (MS-05)
├── Tab 2: Notifications (MS-08 Staff Notification Inbox)
│   └── Tap permitted workshop notification → navigates to Workshop Check-in Workspace
└── Tab 3: Account (MS-02 Profile, Theme, Language, Password, Active Sessions, Logout)
```

### Navigation Rules

- **Bottom Tab Bar:** 3 tabs with `lucide-react-native` outline icons (`CalendarCheck`, `Bell`, `User`) + short labels. Active tab uses `brand` color + subtle top indicator or tinted pill. Unread notification count displays as a compact badge on `Notifications`.
- **Persistent Offline / Pending Banner:** Whenever the device is offline OR `pendingSyncCount > 0`, show a slim, tappable status strip below the screen header (`Offline — X scans waiting to sync` or `X scans pending sync — Tap to sync`). Never block the screen content; tapping jumps directly to the Sync Queue.
- **Safe Areas & Keyboard:** Wrap all screens in `SafeAreaView` (via `react-native-safe-area-context`) and use `KeyboardAvoidingView` + scrollable forms (`keyboardShouldPersistTaps="handled"`) on Login, Password Change and Profile Edit screens.
- **Orientation:** Portrait-locked (`app.json` `"orientation": "portrait"`) for predictable one-handed check-in ergonomics.

## Screen-by-Screen Visual Blueprint

### MS-01: Staff Access and Session (`mobile-access`)

- **Login Screen:** Clean `canvas` background, centered UniHub logo + `STAFF` badge at top, single elevated `surface` card with Email & Password inputs (with show/hide toggle), full-width `brand` Sign In button (48 pt height), and a secondary text link `Forgot password?` that navigates to the in-app OTP Password Reset screen (`POST /api/v1/auth/otp/resend` → `POST /api/v1/auth/password/reset`).
- **Wrong-Role Feedback:** If a `STUDENT` or `ORGANIZER` signs in, show a clear inline `warning`/`danger` callout explaining that the mobile app is for Check-in Staff only and directing them to UniHub Web.
- **Temporary Password Change:** Dedicated blocking screen with password requirements checklist, new/confirm password inputs, and clear submit state.
- **Session Expiry:** Non-destructive modal/redirect explaining session expiration while preserving any local unsent SQLite queue intact for the same account.

### MS-03: Assigned Workshop Selection (`mobile-assigned-workshops`)

- **Header:** Greeting or `Assigned Workshops` title + search bar + compact filter pills (`Upcoming`, `Today`, `All` / `Published`, `Completed`).
- **Workshop Card:** Left 4 pt status stripe or compact status badge (`Ready Offline` in `success`, `Needs Prep` in `warning`, `Completed` in `muted`), workshop title (max 2 lines), date/time with timezone, location, organization name, and a compact pending-sync badge if that workshop has unsent scans.
- **States:** Pull-to-refresh, skeleton cards while loading, clear empty state if no workshops are assigned, and offline cached-list indicator with last-updated timestamp.

### MS-04: Offline Readiness and Preparation (`mobile-offline-preparation`)

- **Readiness Hero Card:** Top of the Workshop Check-in Workspace Overview tab. Shows one unmistakable readiness state:
  - **Ready for Offline Check-in (`success`):** Public key fingerprint (shortened), key fetched timestamp, workshop snapshot cached timestamp, and primary `Start QR Check-in` button.
  - **Preparation Required / Stale (`warning`):** Explains what is missing (e.g., public key not downloaded or workshop cache stale) with primary `Prepare for Offline` CTA.
  - **Preparation Failed (`danger`):** Actionable error reason (network/auth/server) + `Retry Preparation` button; retains previous valid cache if one exists and states its timestamp.

### MS-05: Offline QR Attendance Capture (`mobile-ticket-capture`)

- **Full-Screen Dark Viewfinder:** Edge-to-edge live camera preview (`expo-camera`), translucent `cameraScrim` mask around a centered square scan window with `#DBF76A` (lime) / `#234BEB` (cobalt) corner brackets.
- **Top Overlay Bar:** Close button (left), selected workshop title + offline/online dot (center), Torch/Flashlight toggle button (right).
- **Bottom Floating Area:**
  - Compact live counter pill (`Locally Recorded: N` | `Pending Sync: M`) — tappable to jump to Queue.
  - **Continuous Scan Result Banner:** Slides up on scan with haptic feedback and auto-dismisses after a 1.5–2s cooldown (same QR ignored during cooldown to prevent accidental double-reads):
    - **Valid (`success`):** Check icon, attendee/registration identifier, subtitle **`Recorded locally — Pending sync`** (never "Server confirmed").
    - **Duplicate (`warning`):** Alert icon, **`Already scanned on this device`** with original scan timestamp.
    - **Invalid / Wrong Workshop (`danger`):** X icon, concise reason (`Wrong workshop ticket`, `Invalid signature`, or `Unrecognized QR`).
- **Camera Permission Denied:** Clean fallback screen inside the modal explaining why camera access is needed, with `Grant Permission` / `Open Device Settings` CTA and a `Back to Workspace` button.

### MS-06: Attendance Queue and Reconciliation (`mobile-attendance-sync`)

- **Summary Header:** Segmented counts (`Pending`, `Synced`, `Issues`) + prominent `Sync Now` button (disabled with helper text while offline, shows progress spinner when syncing).
- **Queue List:** Filterable rows showing registration ID/label, scan time (`tabular-nums`), and clear status chip:
  - `PENDING` (`warning` — waiting to upload)
  - `SUCCESS` (`success` — confirmed by server)
  - `ALREADY_USED` (`warning` — already checked in elsewhere/earlier)
  - `INVALID_TICKET` (`danger` — rejected by server)
  - `FAILED` (`danger` — transient failure, eligible for safe replay with same `sync_id`)
- **Intermittent Network Safety:** Partial sync results update per-row immediately; failed rows remain retryable without duplicating or losing records across app kill/relaunch.

### MS-07: Assigned Workshop Attendance Status (`mobile-attendance-monitoring`)

- **Dual KPI Cards (Side-by-Side):**
  - **Server Confirmed:** Provider-confirmed check-in total (plus capacity/registered ratio when available) with last-synced timestamp.
  - **Local Pending:** Unsent scans currently in this device's SQLite queue (explicitly labelled _not yet included in server total_ to prevent double-counting confusion).
- **Connection & Freshness:** Shows live/reconnecting status badge (SSE when online) or `Offline — Showing last synced data` banner with manual `Refresh` button.

### MS-02: Staff Profile and Security (`mobile-account-settings`)

- **Profile Header:** Circular avatar (tap to update via `expo-image-picker`, fallback to cobalt initials circle), full name, email, `STAFF` role pill and organization name.
- **Preferences Section:**
  - **Appearance:** Segmented control (`System` / `Light` / `Dark`).
  - **Language:** Segmented control (`English` / `Tiếng Việt`).
- **Security Section:** Change Password screen, Active Sessions list (highlights current device, allows revoking other sessions with confirmation), and `Sign Out` button.
- **Unsent Queue Guard on Sign Out:** If `pendingSyncCount > 0`, show a blocking confirmation sheet warning about unsent local scans and requiring explicit policy-compliant confirmation (never silently wiping another or current staff member's pending queue).

### MS-08: Staff Notification Inbox (`mobile-notifications`)

- **Inbox List:** Unread items distinguished by `tint` background + small `brand` dot (not color-only); `Mark all read` action in header.
- **Safe Navigation:** Tapping an assigned-workshop notification opens that workshop's workspace; if the workshop is no longer assigned or the device is offline without cached data, show an informative inline state instead of crashing.

## Components, Variants, States and Interaction

- **Buttons:**
  - `Primary`: `brand` fill, `onBrand` label, 48 pt min height, `12` radius, opacity/darken press feedback, inline `ActivityIndicator` when loading (preserves button width).
  - `Secondary`: `surface` fill, `line` border, `ink` label.
  - `Ghost / Text`: transparent fill, `brand` label, 44 pt min touch area.
  - `Danger`: `danger` fill or `dangerSurface` + `danger` border/label for destructive confirmations.
- **Inputs:** Label above field, 48 pt min height, `fieldLine` border (`brand` 2 pt on focus, `danger` on error), inline helper/error message directly below.
- **Cards:** `surface` background, 1 pt `line` border, `16` radius, `16` internal padding; avoid heavy drop shadows (prefer crisp borders that read cleanly in both light and dark mode).
- **Toast / Feedback:** Short non-blocking status banners at top/bottom for transient confirmations (e.g., "Profile updated", "3 scans synced"); actionable errors remain persistent in-screen with a retry CTA.
- **Haptics (`expo-haptics`):** Light impact on tab/filter switch, `NotificationFeedbackType.Success` on valid QR capture, `Warning` on duplicate scan, `Error` on invalid QR or failed sync.

## Content and Feedback

- **Languages:** Full parity between English (default on first launch, matching Web) and Vietnamese, stored in typed local dictionaries (`src/shared/i18n/`). User-selected language persists locally across relaunches.
- **Vietnamese Copy Tone:** Direct, operational and familiar — matching Web terminology: _“Workshop được phân công”_, _“Chuẩn bị ngoại tuyến”_, _“Quét mã QR”_, _“Hàng đợi đồng bộ”_, _“Đã lưu trên máy (chờ đồng bộ)”_, _“Đã xác nhận trên hệ thống”_, _“Tài khoản”_, _“Thông báo”_.
- **Formatting:** Format dates, times and numbers with `Intl` (displaying local timezone clearly for workshop schedules). Keep implementation jargon (SQLite, JWT, HTTP 503, JTI) out of user-facing copy.

## Accessibility and Motion

- Target WCAG 2.2 AA contrast ratios (`≥ 4.5:1` for normal text, `≥ 3:1` for large text and UI components) in both Light and Dark themes.
- Set `accessibilityRole`, `accessibilityLabel` and `accessibilityState` on all custom pressables, tabs, toggles and status badges.
- Respect `AccessibilityInfo.isReduceMotionEnabled()` — disable spring/slide animations and use simple opacity fades when reduced motion is active.
- Ensure screens remain usable with OS dynamic font scaling up to 130–150% without clipping primary CTA labels.

## Platform Differences

- **Android:** Respect system navigation bar inset (`bottom` safe area), handle hardware Back button cleanly (close QR scanner modal before popping workspace; confirm exit only when appropriate), and support edge-to-edge `StatusBar` style per theme.
- **iOS:** Support native edge-swipe back gesture on pushed screens (disabled while actively scanning if needed to avoid accidental dismissal), use native Keychain via `expo-secure-store`, and adapt status bar style dynamically (`dark` in light mode, `light` in dark mode and camera viewfinder).
- **Native Verification:** Component tests (`@testing-library/react-native`) verify rendering, state transitions and accessibility props, but do **not** certify camera/QR scanning, haptic feedback, SQLite relaunch durability, keyboard avoidance or real-device light/dark contrast. Those require physical-device verification under [Mobile Rules](../../../.agents/rules/mobile.md).

## Verification Criteria and Human Review

Because mobile omits a separate HTML `foundation-prototype/`, human design review is performed directly against:

1. This `ui-design.md` baseline (tokens, logo, navigation, screen blueprints, rules `MOB-UI-001`–`MOB-UI-012`).
2. Physical-device Expo Go inspection during capability implementation (verifying light/dark themes, EN/VI localization, safe areas, QR scanner ergonomics, and offline/sync honesty).

## Approved Scoped Exceptions and Dependent Artifacts

| Exception ID | Rule                      | Reason                                                                                                                                                                                                                                                    | Owner                | Approval                           | Affected Capabilities     |
| ------------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------- | ------------------------- |
| MOB-EX-001   | Foundation HTML Prototype | Human explicitly directed omitting `docs/client/mobile/foundation-prototype/` and capturing the complete mobile UI design directly in `docs/client/mobile/ui-design.md` to accelerate delivery while maintaining 1:1 color and logo consistency with Web. | User (Product Owner) | Confirmed in session on 2026-12-25 | All 8 mobile capabilities |
