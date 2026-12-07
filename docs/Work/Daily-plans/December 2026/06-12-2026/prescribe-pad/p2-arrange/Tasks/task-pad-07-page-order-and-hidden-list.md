# Task pad-07: The page's own order and hidden list

## 📋 Task Overview

The Prescribe page stops using a fixed list. It reads the doctor's own order and hidden list from their account, works out what to show for this visit, and can save a change. Nothing on the page lets the doctor change them yet; `pad-08` and `pad-09` add that.

**Program / Phase:** prescribe-pad · Phase 2 (arrange)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-3, PP-10, PP-13
**Batch:** [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md) — PA-1, PA-2, PA-3, PA-7
**Execution order:** [`EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./EXECUTION-ORDER-p2-prescribe-pad-arrange.md)
**Estimated Time:** 5 hours
**Status:** ✅ **DONE** — 6 Dec 2026. Not committed.

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - The per-tab pattern to follow: `frontend/lib/cockpit/subjective-section-order.ts`, `objective-section-order.ts`, `assessment-section-order.ts`, and `plan-section-order.ts` work out a tab's order from a saved list and the sections available. The matching `-section-visibility.ts` files work out what is hidden.
  - `frontend/components/cockpit/rx/useRxFormProviderSetup.ts` loads every per-tab section setting once for the visit page and hands them down (`PrescriptionFormShellContext.tsx`).
  - Each tab saves a change through `patchDoctorSettings` and shows whether the save worked.
  - The account settings for the page's order and hidden list, from `pad-01`.
  - The Prescribe page with a fixed list, from `pad-04`.
- ❌ **What's missing:** Anything that reads or writes the page's order and hidden list.
- ⚠️ **Notes:**
  - In a SOAP tab a hidden section stays hidden even when it has content (`resolveVisibleSections`). The page differs (PP-13).
  - In a SOAP tab a section new to the product is inserted at its default place. The page differs (PA-2).
  - Custom section names have the same form in all four tabs. A name in the page's list must point at one section only.

**Scope Guard:**
- Expected files touched: one new library file for the page's order and visibility with its tests, the settings loader, and the Prescribe page
- No control for the doctor in this task
- No per-tab order or visibility file changes its behaviour

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the doctor's own page settings only
  - [x] **RLS verified?** Covered by `pad-01`
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Working out the page
- [x] 1.1 With nothing saved, the page is the PP-3 list (PA-1)
- [x] 1.2 A saved order is used as it is. A name that no longer exists is ignored (PA-2).
- [x] 1.3 A section the saved order does not mention is hidden and listed for Manage sections (PA-2)
- [x] 1.4 Patient background and Allergies are left out for a visit with no chart, and Past surgical history takes their place, wherever the doctor put them
- [x] 1.5 A hidden section that holds something for this visit shows, at its place in the order or below the last section (PA-3)

### 2. Reading and saving
- [x] 2.1 The page's settings are read in the same single load as the per-tab settings. No extra request.
- [x] 2.2 Until they arrive, the page shows its loading placeholder. Sections do not rearrange after they appear.
- [x] 2.3 A change can be saved to the account, and a failed save can be reported to the caller
- [x] 2.4 Saving the page's settings never writes a per-tab setting (PA-7)

### 3. Tests and checks
- [x] 3.1 Tests for each rule in section 1, including a visit with no chart
- [x] 3.2 A test that a custom section name from one tab is not mistaken for another tab's
- [x] 3.3 A test that the page still shows the PP-3 list for a doctor with nothing saved
- [x] 3.4 Frontend `tsc --noEmit`, lint, and the tests for the touched files

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the per-tab pattern where the rules are the same. Where the page's rules differ (PA-2, PA-3), say so in a comment at the rule.
- The page and the tabs are independent (PA-7).
- No patient data in the settings (PP-16).

---

## ✅ Acceptance & Verification Criteria

- [x] A test doctor with nothing saved sees the Phase 1 page, unchanged
- [x] A test doctor with an order and a hidden list saved by hand through the settings update sees that page after a reload
- [x] The Phase 1 tests pass

---

## 📝 Notes

**6 Dec 2026.**

- `lib/cockpit/prescribe-page-order.ts` (new):
  - `resolvePrescribePageNames` works on tab-qualified names only, so a custom section is matched by its full name (3.2). `pad-10` feeds custom names into `available`.
  - `resolvePrescribePage` maps the built-in sections and returns `sections` (shown, in order) and `offPage` (for Manage sections, `pad-09`).
  - `savePrescribePageSettings` PATCHes only `prescribe_section_order` / `prescribe_section_hidden` and throws on failure.
- Rules as built:
  - Empty saved order → PP-3 (PA-1). Duplicates and unknown names are dropped (PA-2).
  - Not in the order → off the page (PA-2). Hidden → off the page.
  - With content → shown anyway: at its place if in the order, else below the last section, in the Manage sections order (PA-3).
  - No chart: Past surgical history goes in at the first place of Patient background / Allergies (unless the order already places it), and is hidden only if every one of those places is hidden.
- `prescribe-page.ts`:
  - `prescribeSectionHasVisitContent` now covers the eleven, not only the extras.
  - Patient background, Allergies and Known conditions are chart data and are never forced in.
  - The Phase 1 `resolvePrescribePageSections` is replaced by `resolvePrescribePage`, and its test now goes through it with nothing saved.
- `useRxFormProviderSetup.ts`: the page's lists come in the same settings read as the per-tab ones (`prescribePageSettings`, `null` until read). The fields are optional on the shell type so older test shells still build.
- `PrescribePane.tsx`:
  - The placeholder holds until the visit and the lists are in (2.2).
  - The content set is sticky for the visit, as in Phase 1, now across all sections.
- Browser (dummy visits, test doctor):
  - With nothing saved, PP-3 is unchanged.
  - Then the order (Complaints first, Diagnoses above Reports, Vitals last) and hidden list (Investigations, Advice) were set by hand with a service-role script. After a reload: that order. Investigations is gone. Advice stays on visit B, which holds advice (PA-3), and is gone on the empty video visit.
- Checks:
  - Prescribe tests 47 of 47 pass.
  - Frontend `tsc` 137 (baseline). The one hit in `useRxFormProviderSetup.ts` is the existing modality error, only moved.
  - Lint clean on the touched files.

---

## 🔗 Related Tasks

- [`pad-01`](../../p1-tab/Tasks/task-pad-01-mode-and-page-settings.md) — the settings
- [`pad-08`](./task-pad-08-reorder-on-the-page.md) · [`pad-09`](./task-pad-09-manage-sections.md) — the controls that change them

---

**Last Updated:** 2026-12-06
