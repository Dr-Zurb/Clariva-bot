# Task pad-03: Sections can sit outside their tab — Assessment and Plan

## 📋 Task Overview

Apply the approach from `pad-02` to Assessment and Plan, so Diagnosis, Investigations, Medication, Advice and Follow-up can be placed in a list with sections from the other tabs. Sending, preview, templates, and the interaction and allergy checks keep working.

**Program / Phase:** prescribe-pad · Phase 1 (tab)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-4, PP-5, PP-14
**Batch:** [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md) — PT-1, PT-4, PT-5
**Execution order:** [`EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./EXECUTION-ORDER-p1-prescribe-pad-tab.md)
**Estimated Time:** 6 hours
**Status:** 🟡 **CODE DONE 2026-12-06** — not committed, not seen in a browser; mounting placed Plan through the visit form is `pad-04`

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `frontend/components/cockpit/rx/sections/AssessmentSection.tsx` (1,229 lines). `renderSection` at ~L1010 and one list at ~L1194. A `dxLifted` setting leaves the diagnosis editor out.
  - `frontend/components/cockpit/rx/sections/PlanSection.tsx` (2,152 lines). `renderSection` at ~L1608 and one list at ~L1792.
  - Plan takes about twenty inputs from the visit form: the medicine rows, the drug index, allergies, interactions, acknowledgements, send, preview, and templates (`PlanSectionProps`, ~L243–270).
  - Plan registers keyboard shortcuts for the tab named `plan` (~L1130) and the actions the Send dock uses.
  - Section names and defaults: `frontend/lib/cockpit/assessment-section-order.ts`, `plan-section-order.ts`, and the matching `-visibility.ts` and `-collapse.ts` files.
  - Tests: `AssessmentSection.test.tsx`, `PlanSection.test.tsx`.
- ❌ **What's missing:** The placement from `pad-02`, for these two tabs.
- ⚠️ **Notes:**
  - Plan is not mounted by a tab directly. The visit form mounts it (`PrescriptionForm` → `PrescriptionFormCompositionRoot.tsx`), because the form owns the medicine rows and the checks.
  - Medication is the section a doctor uses most. Treat any change in how it behaves as a failure.
  - Advice is hidden by default in the Plan tab and shown by default on the Prescribe page. The container decides, not the tab's hidden list.

**Scope Guard:**
- Expected files touched: the two tab files, the placement files from `pad-02`, and tests
- No change to how a medicine is added, checked, or sent
- No section body is rewritten

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — the existing interaction check is called as it is today
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Assessment
- [x] ✅ 1.1 Diagnoses, Known conditions, and Additional notes (private) can each be placed - **Completed: 2026-12-06**
- [x] ✅ 1.2 A placed Diagnoses section adds, edits, and removes a diagnosis as the tab does - **Completed: 2026-12-06** (add and remove tested; editing uses the same editor as the tab)

### 2. Plan
- [x] ✅ 2.1 Investigations / orders, Medications, Follow-up, Advice & education, Referral, and Clinical notes (private) can each be placed - **Completed: 2026-12-06**
- [x] ✅ 2.2 A medicine added in a placed Medications section is in the visit form, is checked for interactions and allergies, and counts toward sending - **Completed: 2026-12-06** (the checks and Send read the form, not the section; interaction tested, allergy not separately tested)
- [x] ✅ 2.3 Templates and preview open from a placed section as they do from the tab - **Completed: 2026-12-06** (section template buttons are inside the section; preview and the whole-visit template picker are opened by the visit form, unchanged)
- [ ] 2.4 The Plan keyboard shortcuts work when focus is inside a placed Plan section — same as the Plan tab today, which is not fully true there either (see Notes). Left open for `pad-04`.

### 3. One copy, and the tabs unchanged
- [x] ✅ 3.1 Each tab's logic runs once for the visit (PT-1) - **Completed: 2026-12-06** (by design: one mount per tab)
- [ ] 3.2 The Assessment and Plan tabs look and behave as before (PP-5) — tab-mode code path unchanged and the existing tests pass; not yet checked in a browser (`pad-04` walk)
- [x] ✅ 3.3 The existing Assessment and Plan tests pass without being edited - **Completed: 2026-12-06** (40 of 40)

### 4. Tests and checks
- [x] ✅ 4.1 A test that places Diagnoses between two sections from other tabs and edits it - **Completed: 2026-12-06**
- [x] ✅ 4.2 A test that a medicine added in a placed Medications section reaches the form and raises an interaction warning for a known pair - **Completed: 2026-12-06**
- [x] ✅ 4.3 Frontend `tsc --noEmit`, lint, and the tests for the touched files - **Completed: 2026-12-06**

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The same approach as `pad-02`. Do not add a second one.
- The visit form stays the owner of the medicine rows and the checks (PT-5).
- The safety strip above the tabs stays the place for allergy and interaction warnings (PP-14).
- Keep the change in each large tab file as small as the approach allows.

---

## ✅ Acceptance & Verification Criteria

- [x] In a test, sections from all four tabs show in one mixed list and each can be edited — Diagnoses and Medications edited here; Chief complaints and Notes in `pad-02`; Vitals is stubbed in unit tests
- [ ] Medication behaves the same placed as in the Plan tab, including warnings and sending — same component and same form; warnings tested; sending from the page is checked in `pad-04`
- [x] The existing Assessment and Plan tests pass unchanged

---

## 📝 Notes

**6 Dec 2026 — built. Not committed, not seen in a browser.**

**Built.** Same approach as `pad-02` (FRONTEND_RECIPES F8). `AssessmentSection.tsx` and `PlanSection.tsx` each take `placedSectionIds`. The section card is pulled into one function both modes use. Placed mode portals each section into its slot inside a `data-assessment-section-id` / `data-plan-section-id` wrapper. All hooks still run in placed mode, so the Send dock actions, the `/` command entry for Send, and the keyboard shortcuts are registered as in the tab. The safety strip is drawn under placed Medications only when it is not lifted, as in the tab.

**For `pad-04`.**
- **Plan has to be placed through the visit form.** `PlanSection` is mounted by `PrescriptionFormCompositionRoot`, which `PrescriptionForm` and `RxPane` mount. The page needs one pass-through prop from `RxPane` down to `PlanSection`. That was left to `pad-04` to keep this task inside its file list.
- **Keyboard shortcuts.** Send (`mod+enter`, `mod+shift+enter`) works from anywhere, placed or not. Add medicine (`mod+m`), templates and preview (`mod+shift+t`, `mod+shift+p`) only fire when focus is inside an element marked `data-cockpit-pane-id="plan"`. In cockpit v3 only `PaneHeader` sets that, and the Plan tab hides its header, so these three do not fire in the Plan tab today either. Placed sections behave the same. Whether the page should mark itself is a `pad-04` choice: the mark also makes the Consult stage shrink while typing (`CockpitV3Shell`).
- **Jump targets.** The Assessment tab's `id="rx-diagnosis"` is on the tab wrapper, so it is not on the page. Field jumps by section id still work through the wrapper attribute. `pad-12` owns jump targets.
- **Advice** is hidden by default in the Plan tab. Placed, it shows because the container asks for it (tested).

**Checks run.**
- New tests: `components/cockpit/rx/placement/__tests__/SectionPlacementAllTabs.test.tsx`, 4 passed. They cover four tabs in one mixed order with no tab chrome; adding and removing a diagnosis in placed Diagnoses between other tabs' sections; a medicine typed into placed Medications that resolves to a catalog drug, reaches the form, runs the interaction check for the known pair, and shows the warning; and the Advice templates opening from a placed section. With the `pad-02` tests, the placement folder has 10 passing.
- `components/cockpit/rx`, `components/patient-profile/panes`, `components/consultation`: 39 failed in 16 files, the rest passed. With the four tab files put back to their committed versions, the same 39 fail. None is new. They are in Subjective, Objective and Plan close-gate tests, the lock-integrity test, `DiagnosisRowsList`, `RxSectionNav`, the reducer complaint tests, and the pane tests.
- One flaky test: `SubjectiveSection.a11y` "aria-expanded tracks controlled open state" failed in 1 of 11 runs with the changed files, and passed in 5 of 5 runs with the committed file. The Subjective tab path is unchanged (`pad-02` added only an early return when `placedSectionIds` is set, after all hooks). Probably timing under load, but not proven.
- Frontend `tsc --noEmit`: 137 errors, the same as after `pad-02`; none in the changed files.
- ESLint on the changed files: 0 errors, 4 older warnings in `PlanSection.tsx` (missing `setActiveRowInstanceId` dependency, not in changed lines).

---

## 🔗 Related Tasks

- [`pad-02`](./task-pad-02-sections-outside-their-tab.md) — the approach this task follows
- [`pad-04`](./task-pad-04-prescribe-page.md) — the page that places the sections

---

**Last Updated:** 2026-12-06
