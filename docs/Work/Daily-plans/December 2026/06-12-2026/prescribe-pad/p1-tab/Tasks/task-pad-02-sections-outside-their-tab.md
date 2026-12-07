# Task pad-02: Sections can sit outside their tab — Objective and Subjective

## 📋 Task Overview

Make it possible to show a tab's sections outside the tab, in a place and an order that another container chooses, while the tab's own logic keeps running once. Prove it with Objective and Subjective: Vitals above Chief complaints above Examination, in one list, all working. The SOAP tabs themselves do not change.

This is the task the rest of the program stands on.

**Program / Phase:** prescribe-pad · Phase 1 (tab)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-4, PP-5
**Batch:** [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md) — PT-1, PT-4
**Execution order:** [`EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./EXECUTION-ORDER-p1-prescribe-pad-tab.md)
**Estimated Time:** 10 hours
**Status:** 🟡 **CODE DONE 2026-12-06** — not committed; browser check and editing Vitals and Examination in place are left for `pad-04`

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `frontend/components/cockpit/rx/sections/SubjectiveSection.tsx` (1,218 lines). It builds its sections as a set keyed by section name (`staticSectionRegistry`, ~L826), then draws them in its own order (~L926 and ~L1100–1185), each inside a drag-to-reorder shell.
  - `frontend/components/cockpit/rx/sections/ObjectiveSection.tsx` (1,082 lines). One `renderSection` (~L835) and one list (~L1055).
  - Each file owns its tab's order, hidden list, open and closed sections, save status, custom blocks, and tab-wide dialogs.
  - Section names and defaults: `frontend/lib/cockpit/subjective-section-order.ts`, `objective-section-order.ts`, and the matching `-visibility.ts` and `-collapse.ts` files.
  - Tests in `sections/__tests__/`: six for Subjective, four for Objective, and five parity tests.
  - A precedent for showing one thing in a place chosen elsewhere: the Consult surface is mounted once and shown in whichever tab holds its slot (`ConsultSurfaceHost`, `ConsultSurfaceSlot`).
- ❌ **What's missing:** Any way for something outside a tab to ask for one of its sections, or to say which sections show and where.
- ⚠️ **Notes:**
  - A section's body reads state that lives in its tab file: open or closed, drag state, focus after adding a block. A stand-alone copy of a section would duplicate that state. PT-1 rules it out.
  - Patient background and Allergies exist only when Subjective is given the patient. Without one it shows Past surgical history instead.
  - `SubjectivePane.tsx` and `ObjectivePane.tsx` are the thin wrappers the SOAP tabs use. They are not changed here.

**Scope Guard:**
- Expected files touched: the two tab files, a small number of new files for the placement, and tests
- No section body is rewritten. No field, picker, or label changes.
- The Prescribe page itself is `pad-04`. Assessment and Plan are `pad-03`.
- If this cannot be done within PT-1 and PP-5, stop and bring the choice back to the owner.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Audit
- [x] ✅ 1.1 For each Subjective and Objective section, list the state and handlers it takes from its tab file - **Completed: 2026-12-06**
- [x] ✅ 1.2 List what belongs to the tab as a whole and must not appear when a section is placed outside (PT-4) - **Completed: 2026-12-06**
- [x] ✅ 1.3 Choose the approach and write two or three lines on why in this file's Notes, before changing code - **Completed: 2026-12-06**

### 2. Placement
- [x] ✅ 2.1 A container can ask for named sections from Objective and from Subjective and place each one where it wants - **Completed: 2026-12-06**
- [x] ✅ 2.2 The container decides which sections show. The tab's own hidden list is not consulted. - **Completed: 2026-12-06**
- [x] ✅ 2.3 The container decides the order across both tabs - **Completed: 2026-12-06**
- [x] ✅ 2.4 A placed section keeps its header, folding, the template button inside it, and its last-visit strip - **Completed: 2026-12-06** (same component as in the tab; not yet seen in a browser)
- [x] ✅ 2.5 A placed section shows no tab heading, no tab-wide menu, and no handle for the tab's own reorder - **Completed: 2026-12-06**

### 3. One copy
- [x] ✅ 3.1 Each tab's logic runs once for the visit, however many of its sections are placed (PT-1) - **Completed: 2026-12-06** (by design: one mount per tab; no test counts renders)
- [x] ✅ 3.2 Doctor settings are not fetched a second time - **Completed: 2026-12-06** (placed mode uses the same loading as the tab; no new request)
- [x] ✅ 3.3 A section that is not asked for is not mounted - **Completed: 2026-12-06**

### 4. The SOAP tabs are unchanged
- [ ] 4.1 The Subjective and Objective tabs look and behave as before (PP-5) — tab-mode code path unchanged and its tests give the same result as before; not yet checked in a browser (do it in `pad-04`'s browser walk)
- [ ] 4.2 Every existing test for the two tabs passes without being edited — no test was edited, and no new failure, but 10 tests in the two tab and pane folders already failed before this change (see Notes)

### 5. Tests and checks
- [ ] 5.1 A test that places Vitals, then Chief complaints, then Examination in one list and edits each — order covered; editing is covered on Notes and Additional Notes, because Vitals and Examination are stubbed in unit tests (they need data queries). Real edits of each go in `pad-04`'s browser walk.
- [x] ✅ 5.2 A test that what is typed in a placed section reaches the visit form - **Completed: 2026-12-06**
- [x] ✅ 5.3 A test with no patient: Past surgical history can be placed, Patient background and Allergies cannot - **Completed: 2026-12-06**
- [x] ✅ 5.4 Frontend `tsc --noEmit`, lint, and the tests for the touched files - **Completed: 2026-12-06**
- [x] ✅ 5.5 If this adds a pattern others will reuse, add it to `FRONTEND_RECIPES.md` in the same change - **Completed: 2026-12-06** (F8)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One copy of each tab's logic per visit (PT-1). No second form, no second settings fetch.
- The SOAP tabs do not change for the doctor (PP-5). Existing tests are the proof and are not edited to fit.
- Sections are placed, not copied or rebuilt (PP-4).
- No new dependency. Follow the frontend standards and existing recipes before adding a pattern.
- Keep the change in each large tab file as small as the approach allows.

---

## ✅ Acceptance & Verification Criteria

- [ ] In a test, three sections from two tabs show in a mixed order in one container and each can be edited — order yes; editing see 5.1
- [x] Edits reach the visit form and survive the section being folded and opened
- [ ] The existing Subjective and Objective tests pass unchanged — unchanged result, but 10 were already failing (see Notes)
- [x] The approach and its reason are written in Notes

---

## 📝 Notes

**6 Dec 2026 — built. Not committed, not seen in a browser.**

**Audit (1.1, 1.2).** A section body reads from its tab file: open or closed state and its handler, the template button for its scope, focus refs for new blocks, and (Subjective) the PMH bridge and the patient props. The reorder grip comes from a context the tab's sortable shell provides; without the shell the grip renders nothing. Tab-wide pieces: the heading, the chrome portal (save status, expand, collapse, clear all, whole-tab templates, Manage sections), the all-hidden empty state, the skeleton, the custom-section chrome, the AI change list at the top (`ChartChangeList`), and the dialogs.

**Approach (1.3).** Portals, the same pattern as the Consult surface (`ConsultSurfaceContext`). A container renders empty `SectionSlot`s in its own order; a tab mounted once with `placedSectionIds` renders only those sections and portals each into its slot. Chosen because each section stays inside its own tab's React tree, so every piece of state and context is the tab's own (PT-1, PP-4), the tab-mode code path is untouched (PP-5), and it works for Plan, which the visit form mounts rather than the page. A render-prop design would have nested four tabs inside each other and could not reach Plan.

**Built.**
- `frontend/components/cockpit/rx/placement/SectionPlacement.tsx`: provider, slot, placed section.
- `SubjectiveSection.tsx` (+35 lines) and `ObjectiveSection.tsx` (the section container is pulled into one function both modes use): a `placedSectionIds` prop and a placed-mode return. Placed sections keep their `data-<tab>-section-id` wrapper so field jumps can still find them.
- Custom sections are not placeable yet (`pad-10`).
- `FRONTEND_RECIPES.md` F8.

**For `pad-04`.**
- Placed sections draw only after the tab's layout has loaded. The page must show its own loading placeholder until then.
- `ChartChangeList` (AI chart changes, at the top of each tab) is not shown in placed mode. The page decides where it goes.
- Folding a placed section also folds it in its SOAP tab: same state, as the product plan accepts.

**Checks run.**
- New tests: `components/cockpit/rx/placement/__tests__/SectionPlacement.test.tsx`, 6 passed.
- `components/cockpit/rx/sections` and `components/patient-profile/panes`: 10 failed, 212 passed. The same 10 fail with the two tab files put back to their committed versions (206 passed there; the extra 6 are the new tests), so none is new. They are in the Subjective order, order-persist, visibility-persist and a11y tests, `vitalsSectionParity`, and the Subjective and Objective pane tests; the runs show a missing data-query provider in several of them.
- Frontend `tsc --noEmit`: 137 errors, at or under the recorded baseline of about 138; none in the new or changed lines. The past-surgical error in `SubjectiveSection.tsx` is in committed code.
- ESLint on the changed files: 0 errors, 1 older warning (`SubjectiveSection.tsx`, missing effect dependency, not in changed lines).

---

## 🔗 Related Tasks

- [`pad-03`](./task-pad-03-assessment-and-plan-sections.md) — the same for Assessment and Plan
- [`pad-04`](./task-pad-04-prescribe-page.md) — the page that places the sections

---

**Last Updated:** 2026-12-06
