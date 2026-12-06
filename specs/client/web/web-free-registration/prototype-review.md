# Prototype Review: Free Workshop Registration

> **Capability:** `web-free-registration`  
> **Platform/Mode:** Web / `MOCK`  
> **Prototype Revision:** 1  
> **Compatible Spec:** `SPEC.md` revision 1  
> **UI Baseline:** `docs/client/web/ui-design.md` revision 6  
> **Status:** `APPROVED` (human approved as part of the coherent `web-free-registration` Web / `MOCK` bundle on 2026-12-07)

## Preview Command and Reset

Serve the repository root (or `specs/client/web/web-free-registration/prototype/`) over local HTTP:

```powershell
npx serve specs/client/web/web-free-registration/prototype -l 4180
```

Open `http://127.0.0.1:4180/`. Use the top **Prototype** bar (outside product UI) to switch Workshop, Role, Scenario, Locale (`EN`/`VI`), Theme (`Light`/`Dark`), or **Reset** to restore initial state.

## Covered Scenarios

- `S01`–`S05`: Visitor (`Sign in to continue`), Student eligible (`Register for free`), Student already registered (`View ticket`), Paid workshop notice, Full workshop (`0 seats`).
- `S06`–`S08`: Confirmation `<dialog>`, submitting/loading state with duplicate-click guard, and confirmed success view with `View ticket` transition.
- `S09`–`S12`: Recoverable error states (`capacity-full`, `already-registered`, `schedule-overlap`, `rate-limited`, `unavailable`, `offline`, `session-expired`) with `Idempotency-Key` reuse on retry.
