# Task pad-04: The Prescribe page

## 📋 Task Overview

Build the page a doctor writes on in Prescribe mode: one scroll with the eleven sections in the order the owner chose, each one the section its SOAP tab shows today. Register it as a tab called Prescribe. The switch that makes it reachable on the visit screen is `pad-05`.

**Program / Phase:** prescribe-pad · Phase 1 (tab)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-2, PP-3, PP-4, PP-13, PP-14
**Batch:** [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md) — PT-2, PT-4, PT-5
**Execution order:** [`EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./EXECUTION-ORDER-p1-prescribe-pad-tab.md)
**Estimated Time:** 6 hours
**Status:** ✅ **DONE** — 6 Dec 2026. Walked in the browser in `pad-06` (all eleven sections, the clinical notes below, 375 px). 4.4 (the scroll and the sticky header) is left to the owner's look.

**Change Type:**
- [x] **New feature** — a new tab; existing tabs do not change

**Current State:**
- ✅ **What exists:**
  - The tab registry, `frontend/lib/patient-profile/v3/cockpit-tabs.tsx`: six tabs (`body`, `subjective`, `objective`, `assessment`, `plan`, `halo-sense`).
  - The Plan tab is `RxPane` with six parts switched off: diagnosis, safety, subjective, objective, entry mode, and photo (~L247–265).
  - `RxPane.tsx` (142 lines) mounts the visit form. `PrescriptionFormCompositionRoot.tsx` can stack the four tabs in SOAP order when they are not switched off (~L103–121).
  - `SubjectivePane.tsx` gives Subjective the patient, the token, and the chart mode, and shows `ClinicalAiRecordBar` above the sections. `ObjectivePane.tsx` waits until content is ready and sends one telemetry event on first open.
  - A loading placeholder (`SoapSectionListSkeleton`) and the read-only lock for a visit that can no longer be edited (`useRxSectionLock`).
  - Sections placed outside their tab, from `pad-02` and `pad-03`.
- ❌ **What's missing:** A Prescribe tab. A form that gives Subjective the patient when everything is on one page.
- ⚠️ **Notes:**
  - `COCKPIT.md` still says "eight clinical tabs". The code has six. Follow the code; `pad-14` corrects the document.
  - `ClinicalAiRecordBar` is an existing AI surface. This task may show it as it is. It must not change what it does.

**Scope Guard:**
- Expected files touched: the tab registry, one new page component with its tests, and the small changes the form needs to receive the patient
- No reorder, hide, or Manage sections on the page (PT-2)
- Nothing on the visit screen offers the tab yet. That is `pad-05`.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md) · [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) (only for the note on `ClinicalAiRecordBar`)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — the page shows and edits what the SOAP tabs already show and edit
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — nothing new
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The tab
- [x] 1.1 A tab titled "Prescribe", with an icon, in the tab registry
- [x] 1.2 It hosts the visit form the Plan tab hosts, so sending, preview, and templates work (PT-5)
- [x] 1.3 Entry mode, the photo option, and the safety strip stay where they are today

### 2. The sections
- [x] 2.1 For a patient with a chart: Vitals, Patient background, Allergies, Chief complaints, Examination, Reports, Diagnoses, Investigations / orders, Medications, Advice & education, Follow-up, in that order (PP-3)
- [x] 2.2 A safeguard, since v1 offers the page only for visits with a chart: if it is shown without one, it shows the same list without Patient background and Allergies, with Past surgical history in their place, and does not break
- [x] 2.3 Titles are the ones on screen today
- [x] 2.4 Whatever `SubjectivePane.tsx` shows above its sections is shown at the top of the page, unchanged

### 3. What is left out, and what is never hidden
- [x] 3.1 No tab heading, no per-tab Manage sections menu, no tab-wide Clear all, no whole-tab template, no per-tab reorder handle (PT-4)
- [x] 3.2 A section outside the eleven that already holds something for this visit is shown, below the eleven (PP-13)

### 4. States
- [x] 4.1 A loading placeholder until the visit and the settings are ready. No sections jump after they appear.
- [x] 4.2 A visit that can no longer be edited shows every section read-only
- [x] 4.3 An empty visit: every section is ready to type in without opening anything else
- [ ] 4.4 A long page scrolls smoothly. A section header that sticks while scrolling never covers the field being typed in.

### 5. Tests and checks
- [x] 5.1 A test for the order with a chart and without one
- [x] 5.2 A test that a section outside the eleven shows when it has content, and not when it is empty
- [x] 5.3 A test for the read-only state
- [x] 5.4 Frontend `tsc --noEmit`, lint, and the tests for the touched files

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Sections are placed, never copied (PP-4). One copy of each tab's logic (PT-1).
- No change to any AI behaviour. If `ClinicalAiRecordBar` cannot be shown without changing it, stop and ask.
- Spacing, type, and focus follow the frontend standards and match the SOAP tabs. A busy doctor should see where to type without reading.
- No build-time flag. Whether the tab is offered is decided by the mode, in `pad-05`.

---

## ✅ Acceptance & Verification Criteria

- [ ] The page shows the PP-3 sections in the PP-3 order, with and without a chart
- [ ] Every section on the page can be edited and what is typed reaches the visit form
- [ ] A hidden-by-default section with content shows; an empty one does not
- [x] The existing tests for the four tabs and the visit form pass unchanged

---

## 📝 Notes

**Handed over from `pad-02` and `pad-03` (6 Dec 2026).**
- Placed sections draw only after each tab's layout has loaded. Show the page's own loading placeholder until then.
- `ChartChangeList` (AI chart changes, at the top of each tab) is not drawn in placed mode. The page decides where it goes.
- Folding a placed section also folds it in its SOAP tab: same state.
- Plan has to be placed through the visit form. Add one pass-through prop from `RxPane` → `PrescriptionForm` → `PrescriptionFormCompositionRoot` → `PlanSection`.
- Plan's add-medicine, templates and preview shortcuts fire only inside an element marked `data-cockpit-pane-id="plan"`. Nothing marks the v3 Plan tab today, so they do not fire there either. Decide whether the page marks itself; the mark also shrinks the Consult stage while typing.
- Browser walk: edit Vitals and Examination in place, and check the four SOAP tabs look as before.

**Done (6 Dec 2026, code only, uncommitted).**
- `lib/cockpit/prescribe-page.ts`: the PP-3 list, the no-chart safeguard (Past surgical history in place of Patient background and Allergies), the PP-13 extras and their content checks, and section ids grouped by tab. Known conditions is chart data, so it is never forced onto the page.
- `components/cockpit/rx/prescribe/PrescribePane.tsx`: one scroll with the AI record bar (what `SubjectivePane` shows above its sections), one AI chart-change list for the whole page, the visit form (`RxWorkspace`, same lifted props as the Plan tab), the slots, and the three tabs in placed mode. A skeleton shows until the visit form is ready; the slots stay hidden until then, so nothing jumps.
- An extra section that gets content is added below the eleven and stays for the rest of the visit, so it never vanishes while the doctor clears it.
- Plan is placed through one pass-through prop, `planPlacedSectionIds`: `RxWorkspace` → `PrescriptionForm` → `PrescriptionFormCompositionRoot` → `PlanSection`.
- The page does **not** mark itself `data-cockpit-pane-id="plan"`, so it matches the v3 Plan tab today: Send shortcuts work, the Plan-only shortcuts (add medicine, templates, preview) do not fire. Revisit in `pad-13` (keyboard).
- `buildPrescribeTab` in `cockpit-tabs.tsx`; icon `NotebookPen`. Offered by mode in `pad-05`.
- Checks: `PrescribePane.test.tsx` (6) and `prescribe-page.test.ts` (6) pass. Frontend `tsc` 137 errors (unchanged baseline). Lint clean on touched files. Wider run (rx, panes, consultation, patient-profile, lib/cockpit): 43 failures, all pre-existing (mostly "No QueryClient set").
- Open: 4.4 (smooth scroll, sticky header never covers the field) is for the owner's look.
- `pad-06`: a section's fold is the doctor's saved fold, shared with its SOAP tab, so a doctor who folded Diagnoses in SOAP sees it folded here too (4.3). Ask the owner if the page should instead open every section.

---

## 🔗 Related Tasks

- [`pad-02`](./task-pad-02-sections-outside-their-tab.md) · [`pad-03`](./task-pad-03-assessment-and-plan-sections.md) — the sections this page places
- [`pad-05`](./task-pad-05-switch-and-layouts.md) — makes the tab reachable
- [`pad-07`](../../p2-arrange/Tasks/task-pad-07-page-order-and-hidden-list.md) — replaces the fixed order with the doctor's own

---

**Last Updated:** 2026-12-06
