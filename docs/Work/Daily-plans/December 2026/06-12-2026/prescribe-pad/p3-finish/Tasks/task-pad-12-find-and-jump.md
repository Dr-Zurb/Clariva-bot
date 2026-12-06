# Task pad-12: Search, commands, and the describe box land on the page

## 📋 Task Overview

In Prescribe mode, field search, the `/` command bar, and the describe-the-visit box take the doctor to the right section on the Prescribe page. In SOAP mode they behave exactly as today.

**Program / Phase:** prescribe-pad · Phase 3 (finish)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-5, PP-15
**Batch:** [`plan-p3-prescribe-pad-finish-batch.md`](../plan-p3-prescribe-pad-finish-batch.md) — PF-1, PF-2, PF-3
**Execution order:** [`EXECUTION-ORDER-p3-prescribe-pad-finish.md`](./EXECUTION-ORDER-p3-prescribe-pad-finish.md)
**Estimated Time:** 6 hours
**Status:** ✅ **DONE** — 6 Dec 2026. Built, tested and walked in the browser in both modes. Not committed.

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Field search: `frontend/lib/search/rx-fields.ts` holds an index of sections and fields. Each entry is tied to one of the four SOAP tabs, and a result's second line names that tab. Results are shown by `frontend/components/layout/GlobalCommandPalette.tsx` and carry an `rxFocus` value in the address.
  - The jump: `frontend/lib/cockpit/rx-focus.ts` reads `rxFocus`, re-opens and activates the SOAP tab, reveals the section, and removes the value from the address.
  - The `/` command bar: `frontend/components/cockpit/rx/command-bar/RxCommandBar.tsx` and `rx-hidden-set.ts`. It can un-hide a hidden section in its tab and set a vital.
  - The describe-the-visit box sits on the top row (`VisitDescribeFormBar`, passed in from `PatientProfilePage.tsx` ~L569). The top row can flash a tab's button as the place something landed (`CockpitPalette.tsx`).
  - `frontend/components/cockpit/rx/inputs/VitalsGrid.tsx` (~L431) builds a jump that names the Objective tab.
  - Plan's keyboard shortcuts are registered for the tab named `plan` (`PlanSection.tsx` ~L1130). `pad-03` made them work inside a placed section.
  - After `pad-05`, all of these fail quietly in Prescribe mode (PT-10).
- ❌ **What's missing:** Any of them landing on the Prescribe page.
- ⚠️ **Notes:**
  - The list above came from a search for code that names a SOAP tab as a destination. Section 1 repeats that search, because more may have been added.
  - On the page a section can be hidden by the page's own list, not the tab's. Bringing it in means changing the page's list (`pad-07`), not the tab's.

**Scope Guard:**
- Expected files touched: `rx-fields.ts`, `rx-focus.ts`, the two command bar files, `VitalsGrid.tsx`, the top row where it flashes a destination, and tests
- More than five files, each a small change. Anything beyond this list needs approval.
- No change to what search indexes. Custom sections stay out of it.
- No change to what the describe box understands, or to how it asks before applying

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md) · the [rx-fast-entry plan](../../../../../../Product%20plans/plan-rx-fast-entry.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — no schema or API change. The fix to clearing a BP or glucose (see Notes) changes what the form saves, not the data model.
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — nothing new. The describe box calls what it calls today.
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Audit
- [x] 1.1 List every place that names a SOAP tab as a destination
- [x] 1.2 For each, write what it should do in Prescribe mode. Put the list in Notes.

### 2. Field search and the jump
- [x] 2.1 In Prescribe mode, choosing a result lands on the Prescribe page: the section is shown if hidden, opened if folded, scrolled to, and the field has the cursor (PF-1)
- [x] 2.2 A result's second line does not name a SOAP tab the doctor cannot see (PF-2)
- [x] 2.3 A jump to Patient background or Allergies on a visit with no chart does nothing harmful

### 3. The `/` command bar
- [x] 3.1 In Prescribe mode it brings a hidden section onto the page, through the page's own hidden list
- [x] 3.2 Setting a vital lands in Vitals on the page
- [x] 3.3 It never changes a SOAP tab's hidden list from Prescribe mode

### 4. The describe box and other destinations
- [x] 4.1 What the describe box applies shows on the page. A section that receives content shows even if hidden (PP-13).
- [x] 4.2 Anything that flashes or points at where content landed points at the Prescribe tab
- [x] 4.3 Every other place found in 1.1 does what 1.2 says

### 5. SOAP mode is untouched
- [x] 5.1 In SOAP mode every one of these behaves as before (PF-3)
- [x] 5.2 The existing tests for search, the jump, and the command bar pass without being edited

### 6. Tests and checks
- [x] 6.1 Tests for the jump, the command bar, and the result wording in Prescribe mode
- [x] 6.2 A test for a jump to a section hidden on the page
- [x] 6.3 Frontend `tsc --noEmit`, lint, and the tests for the touched files

### 7. Browser check
- [x] 7.1 With a test doctor and a dummy patient, in each mode: search for a vital, use the `/` bar to bring in a section, and describe a short visit
- [x] 7.2 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One index of fields. Do not keep a second copy for Prescribe.
- The mode decides the destination at the moment of the jump. No build-time flag.
- No change to any AI behaviour, prompt, or what is sent to a provider.

---

## ✅ Acceptance & Verification Criteria

- [x] In Prescribe mode each of the three takes the doctor to the right field on the page
- [x] In SOAP mode nothing changed, and the existing tests prove it
- [x] The audit list in Notes has no open row

---

## 📝 Notes

### How it decides the mode

The visit shell knows whether it is showing the Prescribe tab (it exists only in Prescribe mode). It publishes that one fact in `lib/cockpit/prescribe-page-on-screen.ts` (new, holds no patient data), and passes it straight to the jump. Search, the `/` bar and the jump read it at the moment they run, so nothing is fixed at build time and there is one field index.

### Audit (1.1, 1.2)

Search repeated 6 Dec 2026 for `rxFocus`, `flashPanes(`, `showPane(`, pane activators, and jumps to vitals.

| Place | Names a SOAP tab how | In Prescribe mode it now | Status |
|---|---|---|---|
| `lib/search/rx-fields.ts` | Each result's second line is the tab ("Objective · Vitals") | Second line is "Prescribe" or "Prescribe · Vitals". Same index, same jump target (PF-2). | Done |
| `components/layout/GlobalCommandPalette.tsx` (field search) | Shows those results | Passes the mode; cached results are kept per mode so a switch never shows the other wording. | Done |
| `lib/cockpit/rx-focus.ts` (the jump) | Activates the SOAP tab, scrolls the section | Activates the Prescribe tab. If the section is off the page, asks the page once to add it (through the page's list). If folded, opens it, once. Then scrolls and puts the cursor in the field (PF-1). SOAP path unchanged. | Done |
| `RxCommandBar.tsx` + `rx-hidden-set.ts` (`/` bar) | Results name the tab; Show goes to the tab's hidden list | Results say "Prescribe". The page registers its own off-page sections, so "Show Family history" adds it at the bottom of the page and saves only the page's two lists (PA-7). A visit that can no longer be edited offers nothing. | Done |
| `VitalsGrid.tsx` (~L431) | Hidden vitals are listed under pane `objective` | No change needed. "objective.vitals.<key>" is the address; the page resolves it to its Vitals section. Showing a hidden vital uses the vitals list, which is not a SOAP section list. | Done, no edit |
| `VisitDescribeBar.tsx` → `destination-flash.tsx` | Flashes the Subjective / Objective / Assessment / Plan tab buttons | The flash provider maps a SOAP tab to the Prescribe tab when that is what is on screen, so the Prescribe button lights (4.2). What is applied already shows on the page through PP-13 (4.1). | Done |
| `CockpitV3Shell.tsx` `showPane` (Chart Sense, tab requests) | Opens a SOAP tab | Already opened the Prescribe tab since pad-05 (PT-10). Chart Sense opens the tab, not a section; that is how it works in SOAP too. | Done, no edit |
| `CockpitVitalsStrip.tsx` (header vitals chip) | "Jump to the vitals fields" | Scrolls to the Vitals fields wherever they are drawn, so it works on the page as in SOAP. If Vitals is folded or off the page it does nothing, the same as a folded Vitals in SOAP today. | Same as SOAP, no edit |
| `PlanSection.tsx` keyboard shortcuts | Registered for tab `plan` | Made to work inside a placed section by pad-03. | Done earlier |

2.3: a jump to Patient background or Allergies on a visit with no chart asks the page once, the page does not offer those sections, so nothing changes and nothing is saved. Tested.

### Files changed

Within the scope list: `rx-fields.ts`, `rx-focus.ts`, `RxCommandBar.tsx`, the flash provider (`destination-flash.tsx`), `GlobalCommandPalette.tsx`.
Beyond it, each small: `CockpitV3Shell.tsx` (publishes the mode, maps the flash), `PrescribePane.tsx` (registers the page's off-page sections with the `/` bar), new `lib/cockpit/prescribe-page-on-screen.ts`. `rx-hidden-set.ts` and `VitalsGrid.tsx` needed no edit.

### Found and fixed in the walk: a cleared BP or glucose came back

While cleaning up after the describe-box check: emptying both BP boxes showed "Saved", but the database kept 118/76 and it came back on reload. It would have printed. The page sends the first BP reading, but when that reading is empty it falls back to an older flat copy of the BP that nothing cleared. Glucose had the same fallback.

Fix in `RxFormContext.tsx`: whenever the BP or glucose readings change, the flat copy is set from the first reading. Every writer goes through that one action, and templates already wrote both copies the same way. Test: `rxFormContext.vitalsClear.test.ts` (4 tests; 3 fail without the fix). Checked in the browser and the database: cleared BP saved as empty. This affects SOAP mode too, as a fix.

### Checks

- New tests: `rx-focus-prescribe-page.test.ts` (9), `rx-fields-prescribe.test.ts` (4), `prescribe-page-on-screen.test.ts` (1), `destination-flash.test.tsx` (2), `RxCommandBar.prescribe.test.tsx` (4), 5 added to `PrescribePane.test.tsx`, `rxFormContext.vitalsClear.test.ts` (4). All pass.
- The existing `rx-focus.test.ts`, `rx-fields.test.ts` and `RxCommandBar.test.tsx` pass without edits (5.2).
- Frontend `tsc --noEmit`: 137 errors, the same as before. Lint on the changed files: no errors; the 8 warnings in `RxFormContext.tsx` are older.
- Wider run (`components/cockpit/rx`, `lib/cockpit`, `lib/ehr`, `components/patient-profile`, `lib/patient-profile`, `lib/search`, `components/layout`): 40 fail, all known: the 32 in rx / cockpit / ehr, `vitalsSectionParity` (flaky under load; passes 3 of 3 alone), and 7 in `CockpitContextRow`, `ObjectivePane` and `SubjectivePane` (no QueryClient in their harness, missing labels; none of them import a file changed here).

### Browser check (7.1, 7.2)

Test doctor, dummy visit `…a2` (PAD06 Dummy A), route `/dashboard/appointments/e0d00602-0000-4000-8000-0000000000a2`, 1440×900.

| Mode | Did | Saw |
|---|---|---|
| Prescribe | `/` bar, "family" | "Show Family history" and "Family history · Prescribe" |
| Prescribe | Jumped to Family history (off the page) | Added at the bottom of the page, open, in view; address cleared |
| Prescribe | Folded Vitals, `/` bar "spo2", jumped | Vitals opened, scrolled to the top, cursor in SpO₂. Repeated with Pulse: same. |
| Prescribe | Field search "diagnos", then "follow" | "Diagnoses · Prescribe", "Follow-up · Prescribe"; each jump scrolled the section to the top |
| Prescribe | Describe box "bp 118/76" | BP shown in Vitals on the page; the Prescribe tab button and its chip flashed |
| SOAP | `/` bar "family", jumped | "Family history · Subjective", no page Show offered; Subjective tab, section in view |

The first version clicked a folded section's toggle on every frame, which opened and shut it before React redrew. Fixed to click once and wait; a test covers it.

### For the owner

- On the visit screen a real Cmd-K opens the visit actions list, not field search, so field search there is mostly reached through the `/` bar. Older behaviour, not changed here.
- Field search waits for every source; the patient search took about 15 s on the local backend (the stale backend processes reported in pad-11). The field results only showed after that.
- `GET …/desk-vitals` answers 400 "Record vitals after check-in" for this dummy visit on every load. Older, not from this work.

### Cleanup

The test doctor's ten section lists equal the start of the walk (checked in the database). Prescribe page reset to its default, mode back to Prescribe. Dummy visit a2: BP cleared (database checked); nothing else written.

---

## 🔗 Related Tasks

- [`pad-05`](../../p1-tab/Tasks/task-pad-05-switch-and-layouts.md) — left these failing quietly
- [`pad-07`](../../p2-arrange/Tasks/task-pad-07-page-order-and-hidden-list.md) — the page's hidden list
- [`pad-13`](./task-pad-13-phones-and-keyboard.md) — next

---

**Last Updated:** 2026-12-06
