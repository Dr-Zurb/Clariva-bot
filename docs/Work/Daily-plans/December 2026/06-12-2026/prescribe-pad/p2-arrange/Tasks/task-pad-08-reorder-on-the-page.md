# Task pad-08: Move a section on the page

## 📋 Task Overview

A doctor can move any section on the Prescribe page to any place, by dragging it or from the keyboard. The new order is saved to their account as they make it.

**Program / Phase:** prescribe-pad · Phase 2 (arrange)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-10, PP-11
**Batch:** [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md) — PA-4, PA-7
**Execution order:** [`EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./EXECUTION-ORDER-p2-prescribe-pad-arrange.md)
**Estimated Time:** 6 hours
**Status:** ✅ **DONE** — 6 Dec 2026. Not committed. A real hand drag is on the owner's look list (the browser tool cannot do one).

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Each SOAP tab lets the doctor move a section by a drag handle and by move-up and move-down: `subjective/SortableSectionShell.tsx`, `objective/ObjectiveSortableSectionShell.tsx`, `assessment/AssessmentSortableSectionShell.tsx`, and `plan/PlanSortableSectionShell.tsx`, all under `frontend/components/cockpit/rx/`.
  - Shared helpers for where a dragged section drops: `frontend/lib/cockpit/section-drag.ts`.
  - Tests: `SubjectiveSection.reorder.test.tsx`, `ObjectiveSection.reorder-collapse.test.tsx`.
  - The page's order, read and saved, from `pad-07`.
- ❌ **What's missing:** Any way to move a section on the Prescribe page. The per-tab handle is left out there (PT-4).
- ⚠️ **Notes:**
  - The four shells are close copies of each other, each with its own drag data type. Reuse what can be reused rather than adding a fifth copy.
  - A section's header sticks while the page scrolls. A drag must still work on a long page.

**Scope Guard:**
- Expected files touched: the Prescribe page, at most one shared shell or helper, and tests
- No change to how a SOAP tab reorders
- The Manage sections menu is `pad-09`

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the doctor's own page order only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Moving
- [x] 1.1 Each section on the page has a handle to drag it, in the same place the SOAP tabs put theirs
- [x] 1.2 While dragging, the page shows where the section will land
- [x] 1.3 A section from any group can land between sections of any other group
- [x] 1.4 Move up and move down work from the keyboard, and a screen reader hears the section's title and its new place
- [x] 1.5 Dragging near the top or bottom of a long page scrolls it

### 2. Saving
- [x] 2.1 The new order is saved to the account as the doctor makes it (PA-4)
- [x] 2.2 If saving fails, the page keeps the new order for this visit and says it was not saved
- [x] 2.3 A move never changes a SOAP tab's order (PA-7)

### 3. States
- [x] 3.1 A visit that can no longer be edited shows no handles
- [x] 3.2 A section shown only because it has content (PA-3) can be moved like any other
- [x] 3.3 Moving a section does not lose what is typed in it, or in any other section

### 4. Tests and checks
- [x] 4.1 Tests for drag, keyboard move, the saved order, and the failed save
- [x] 4.2 A test that a per-tab order is unchanged after a move on the page
- [x] 4.3 Frontend `tsc --noEmit`, lint, and the tests for the touched files

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The handle looks and behaves like the SOAP tabs' handles, so a doctor who uses both modes learns it once.
- Keyboard and screen reader use follow the frontend standards.
- No new dependency for dragging.

---

## ✅ Acceptance & Verification Criteria

- [x] A test doctor moves three sections across groups by drag and by keyboard, reloads, and sees the same order (drag by in-page drag events; see Notes)
- [x] The order is the same in a second browser (read from the account row)
- [x] Nothing typed is lost by a move

---

## 📝 Notes

**6 Dec 2026.**

Built:
- **The grip:** each placed section shows the same six-dot grip as the SOAP tabs, in the same header place (1.1).
  - `SectionPlacementProvider` takes an optional `reorder` lookup.
  - Subjective sections read the grip from their existing reorder context, which `PlacedSection` now provides.
  - Objective, Assessment and Plan pass `<WithPlacedSectionGrip>` as the header's leading action. It is a render-prop, so with no grip the header keeps its usual layout.
  - Without `reorder` nothing changes (PT-4). `SectionDragHandle` gained an optional `testId`.
  - Scope note: this touched the placed path of the four tab components (a few lines each). Their SOAP behaviour is unchanged.
- **The hook:** `components/cockpit/rx/prescribe/usePrescribePageArrange.ts`.
  - Holds the page's lists: the visit shell's, or its own when there is no shell.
  - Moves a section by drag or by step, and announces "<Title> moved to place n of m." in a polite live region (1.4).
  - Saves 400 ms after the last move, and saves at once if the doctor leaves with a move waiting.
  - On failure it keeps the order and shows "The section order is kept for this visit but was not saved to your account." with Retry (2.2). `apply` is ready for `pad-09`.
- **Drops:** read with native listeners on the page's scroll container, because React events from portaled content bubble through the tab's tree, not the page's slots.
  - A line shows where the section will land (1.2).
  - Within 56 px of the top or bottom edge the page scrolls (1.5).
  - After a keyboard move the grip keeps focus.
- **Move rules** (`movePrescribeSection`, `stepPrescribeSection` in `prescribe-page-order.ts`):
  - Hidden sections keep their places.
  - A section shown only for its content joins the order but stays hidden (3.2, PA-2).
  - Without a chart, Past surgical history stands in for the first of Patient background / Allergies. A move there is saved as a move of that section, so the order reads the same on a chart visit. This replaces the `pad-07` approach of inserting Past surgical history into the saved order.
- A visit that cannot be edited, or that is still loading, shows no grips (3.1).

Tests (all pass):
- The page: keyboard move with announcement, focus and a PATCH body holding only the two Prescribe keys (4.2); a drop across groups; a failed save with Retry; moving a section shown for its content, with the typed text intact (3.3); no grips when locked.
- All-tabs placement: one grip per placed section, in all four tabs.
- Move rules in `prescribe-page-order.test.ts`.
- Prescribe and placement suites: 63 + lib.
- Frontend `tsc` 137 (baseline). Lint: no errors; 5 old warnings in lines not touched.
- The SOAP tab section suites show the known pre-existing failures ("No QueryClient set" and the Objective / Subjective menu and custom-section tests), none in code this task changed.

Browser (dummy visit A, test doctor):
- Every section, Plan included, has one grip labelled "Reorder <title>. Use arrow keys to move."
- Three up-arrow presses moved Vitals from place 10 to 7, announced "Vitals moved to place 7 of 11.", and kept focus on its grip.
- A drop of Diagnoses below Reports showed the line and moved it. This used in-page `DragEvent`s: the browser tool's mouse drag fires `dragstart` and one `dragover`, then no `drop`.
- After a reload: the same order. The account row holds it. The four SOAP orders are unchanged.

Left for the owner's look: one real mouse drag on a long page, including the edge scroll.

---

## 🔗 Related Tasks

- [`pad-07`](./task-pad-07-page-order-and-hidden-list.md) — the order this task changes
- [`pad-09`](./task-pad-09-manage-sections.md) — hide, bring back, and reset

---

**Last Updated:** 2026-12-06
