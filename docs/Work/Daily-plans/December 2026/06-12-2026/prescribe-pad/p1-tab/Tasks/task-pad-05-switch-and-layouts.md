# Task pad-05: The switch, the tabs by mode, and the layouts

## 📋 Task Overview

The visit screen reads the doctor's mode. In Prescribe mode it offers Consult, Prescribe and AxoAid with two layouts. In SOAP mode it is as it is today. A two-way switch on the top row changes the mode, saves it to the account, and loses nothing the doctor has typed.

**Program / Phase:** prescribe-pad · Phase 1 (tab)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-1, PP-2, PP-6, PP-7, PP-8, PP-9
**Batch:** [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md) — PT-6, PT-7, PT-8, PT-9, PT-10
**Execution order:** [`EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./EXECUTION-ORDER-p1-prescribe-pad-tab.md)
**Estimated Time:** 9 hours
**Status:** ✅ **DONE** — 6 Dec 2026. Walked in the browser in `pad-06`. 4.6 (Consult survives a switch) is proven by element identity only: one real call outside the Browser pane is still owed.

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - The top row, `frontend/components/patient-profile/v3/CockpitPalette.tsx` (556 lines): the describe-the-visit box, one button per tab (S · O · A · P for the SOAP tabs), the Layouts menu with built-in and saved layouts, undo, redo, and full screen.
  - Built-in layouts, `frontend/lib/patient-profile/v3/default-layouts.ts`: Call, Notes, Write and After, with shortcuts mod+shift+1 to 4. A visit opens on Write; a voice, video or text consult opens on Call. The Layouts menu shows only when all six tabs are registered (`isFullEightPaneRegistry`).
  - The layout is kept in the browser under `patient-profile/v5-tree-layout::<storageKey>`. `PatientProfilePage.tsx` picks the key (~L263): one for a visit with a chart, one for a walk-in.
  - `PatientProfilePage.tsx` builds the full tab set for a visit with a chart and a two-tab set for a walk-in (~L478). It already reads one doctor setting once for the page (`useDoctorCockpitTemplateOverride`, ~L411 and ~L668).
  - Saved layouts live on the account (`cockpit_layout_presets`).
  - `frontend/lib/cockpit/rx-focus.ts` re-opens and activates a SOAP tab when a link asks for a field.
  - Cockpit telemetry in `frontend/lib/patient-profile/telemetry`.
  - The mode on the account, from `pad-01`. The Prescribe tab, from `pad-04`.
- ❌ **What's missing:** Anything on the screen that knows the mode. A switch. Layouts for Prescribe.
- ⚠️ **Notes:**
  - A saved SOAP layout names tabs that do not exist in Prescribe mode, and the reverse. Loading one mode's layout in the other must never happen (PP-8).
  - The Consult tab is mounted once and moved between tabs so a live call is not restarted. Switching mode during a live consult must not restart the call.

**Scope Guard:**
- Expected files touched: `PatientProfilePage.tsx`, the tab registry, `default-layouts.ts`, `CockpitPalette.tsx`, the layout hook or shell where the storage key is used, and tests
- More than five files, each a contained change. Anything beyond this list needs approval.
- Walk-in visits are not touched (PT-9)
- Where field search, the `/` command bar, and the describe box land is `pad-12`. Here they must only fail quietly (PT-10).

**Reference Documentation:**
- [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md) · [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's own mode setting only
  - [ ] **RLS verified?** Covered by `pad-01`
- [ ] **Any PHI in logs?** No — the telemetry event carries ids and the mode only
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The mode on the screen
- [x] 1.1 The visit screen reads the mode from the doctor's account once for the page
- [x] 1.2 Until the mode is known, neither mode is drawn (PT-6)
- [x] 1.3 If the mode cannot be loaded: the last mode seen in this browser, or the SOAP screen if there is none (PT-6)
- [x] 1.4 A walk-in visit ignores the mode and shows no switch (PT-9)

### 2. The tabs by mode
- [x] 2.1 Prescribe mode offers Consult, Prescribe and AxoAid, and no S · O · A · P buttons (PP-2, PP-6)
- [x] 2.2 SOAP mode offers exactly what it offers today
- [x] 2.3 The Prescribe tab and a SOAP tab are never on the screen together

### 3. The layouts by mode
- [x] 3.1 Each mode keeps its own layout in the browser. Neither can load the other's (PP-8).
- [x] 3.2 Prescribe has two built-in layouts: Consult + Prescribe, and Prescribe only (PP-9)
- [x] 3.3 First open in Prescribe: a voice, video or text consult opens on Consult + Prescribe; any other visit opens on Prescribe only
- [x] 3.4 In Prescribe mode the Layouts menu shows the two built-in layouts and no saved layouts
- [x] 3.5 The first two layout shortcuts apply the two Prescribe layouts. The other two do nothing in Prescribe mode (PT-8).
- [x] 3.6 Undo, redo, and full screen work in both modes

### 4. The switch
- [x] 4.1 A two-way switch, `Prescribe | SOAP`, on the top row, showing the current mode (PP-6)
- [x] 4.2 It can be reached and used from the keyboard and has a clear label for screen readers
- [x] 4.3 Switching saves the mode to the account
- [x] 4.4 If saving fails, the screen stays in the mode the doctor chose and tells them the choice was not saved
- [x] 4.5 Nothing typed is lost, including text in a field the doctor has not left yet (PT-7)
- [ ] 4.6 Switching during a live consult does not restart the call

### 5. Things that point at a SOAP tab
- [x] 5.1 In Prescribe mode, a link or command that asks for a SOAP tab does not break the screen and does not lose what was typed (PT-10)

### 6. Measuring use
- [x] 6.1 One telemetry event when a doctor switches mode: ids and the mode, nothing about the patient

### 7. Tests and checks
- [x] 7.1 Tests for the tab set and the layouts in each mode
- [x] 7.2 A test that each mode's layout survives a switch to the other and back
- [x] 7.3 A test for the switch: saves, and the failed-save message
- [x] 7.4 Update the existing layout and top-row tests only where the new behaviour requires it
- [x] 7.5 Frontend `tsc --noEmit`, lint, and the tests for the touched files

### 8. Browser check
- [ ] 8.1 With a test doctor and a dummy patient: switch both ways mid-visit, reload, and apply each layout
- [ ] 8.2 During a test video consult: switch both ways; the call keeps running
- [ ] 8.3 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No build-time flag. The mode comes from the doctor's account at run time.
- The switch is a control on the existing top row. No new bar, page, or settings screen.
- SOAP mode is unchanged for the doctor (PP-5).
- The screen layout stays in the browser, as today (PP-8). Only the mode goes to the account.
- No patient data in telemetry or logs.

---

## ✅ Acceptance & Verification Criteria

- [ ] A test doctor can switch both ways in the middle of a visit and lose nothing
- [ ] Each mode shows its own tabs and its own layouts, and keeps its own layout after a reload
- [ ] The mode is the same in a second browser after signing in
- [ ] A live test consult survives a switch
- [ ] SOAP mode looks and behaves as before

---

## 📝 Notes

**Done (6 Dec 2026, code only, uncommitted).**
- The mode: `lib/cockpit/useVisitWritingMode.ts`. Reads `visit_writing_mode` once through the shared settings read. `null` until known, and the page shows a skeleton instead of either mode. If the read fails: the last mode seen in this browser (`localStorage` `axolem/visit-writing-mode`, the mode only), else SOAP. Switching blurs the focused field first (PT-7), applies at once, saves with `PATCH /settings/doctor`, and on failure keeps the mode and shows "Not saved to your account" with Retry beside the switch. (The layout toast only writes to the console, so the message is inline.)
- The switch: `components/cockpit/rx/prescribe/VisitWritingModeSwitch.tsx`. A two-option radio group labelled "How to write this visit": Tab reaches the chosen option, arrows move. On the palette row before the tab buttons; on phones at the top of the safety dock (`pad-13` refines).
- Tabs: `buildPrescribeModeTabs` = Consult (the SOAP set's own `body` tab, same Consult slot) + Prescribe + AxoAid. Walk-ins and test-injected pane sets ignore the mode (PT-9).
- Layouts: `PRESCRIBE_LAYOUTS` in `default-layouts.ts` ("Consult + Prescribe" on `mod+shift+1`, "Prescribe only" on `mod+shift+2`). `builtInLayoutsForPanes` picks the set from the tabs; the switcher, hotkeys and palette follow it. Saved layouts are SOAP-only and are not fetched in Prescribe mode. First open: tele seed → Consult + Prescribe, else Prescribe only.
- Separate layouts (PP-8): Prescribe uses `<storageKey>::prescribe`. The shell is **not** keyed by mode, so the Consult host stays mounted. `useShellLayout` now handles a key change in place: it flushes a pending write to the old key, clears undo and redo, and falls back to the new default when nothing is saved under the new key. `useCockpitV3Layout` re-seeds per key and drops a Focus session on a key change.
- PT-10: in Prescribe mode, a request to show a SOAP tab (AxoAid "show pane") opens the Prescribe tab. An `rxFocus` link finds no SOAP tab, changes nothing in the layout, and still scrolls to the section if it is on the page. Search and the `/` bar are unchanged until `pad-12`.
- Telemetry: `trackVisitWritingModeSwitched({ appointmentId, mode })`, event `prescribe_pad.mode_switched`.
- Docs: COCKPIT.md "Prescribe mode" under the built-in presets.
- Checks: `prescribe-mode-layouts.test.tsx` (8), `VisitWritingModeSwitch.test.tsx` (9), `CockpitPalette.prescribeMode.test.tsx` (3) pass. The existing v3 layout, shell and palette tests pass unchanged (750 before, same after). Frontend `tsc` 137 (baseline). Lint clean on touched files. Wider run: the same 43 pre-existing failures.
- `pad-06` fix: the radios now carry `aria-label` "Prescribe" / "SOAP"; a browser had named them by their tooltips.
- Watch in the browser (`pad-06`): the Consult host portals into whichever Consult slot is mounted, as when a layout is applied today. 4.6 is verified only by the live test consult.
- Needs migration `297` applied before any browser check: the settings read selects the new columns.


---

## 🔗 Related Tasks

- [`pad-01`](./task-pad-01-mode-and-page-settings.md) — the saved mode
- [`pad-04`](./task-pad-04-prescribe-page.md) — the tab this makes reachable
- [`pad-12`](../../p3-finish/Tasks/task-pad-12-find-and-jump.md) — makes search and commands land on the page

---

**Last Updated:** 2026-12-06
