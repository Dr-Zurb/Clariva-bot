# Task pad-09: Manage sections for the page

## 📋 Task Overview

The Prescribe page gets one Manage sections menu. From it a doctor can hide a section, bring back any section from any of the four groups, and reset the page to the default. This is how everything outside the eleven default sections is reached.

**Program / Phase:** prescribe-pad · Phase 2 (arrange)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-3, PP-10, PP-11, PP-13
**Batch:** [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md) — PA-2, PA-3, PA-5, PA-6, PA-7
**Execution order:** [`EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./EXECUTION-ORDER-p2-prescribe-pad-arrange.md)
**Estimated Time:** 6 hours
**Status:** 🟡 **BUILT** — 6 Dec 2026. Not committed. Waiting for the owner's look in the browser before merge.

**Change Type:**
- [x] **New feature** — a new menu on the Prescribe page; the per-tab menus do not change

**Current State:**
- ✅ **What exists:**
  - Four menus, one per SOAP tab, under `frontend/components/cockpit/rx/`: `subjective/SectionManagerMenu.tsx`, `objective/ManageObjectiveSectionsMenu.tsx`, `assessment/ManageAssessmentSectionsMenu.tsx`, and `plan/ManagePlanSectionsMenu.tsx`.
  - Each tab's menu sits with the tab's other actions at the top of the tab (`SoapTabChromeActions.tsx`).
  - Section titles per tab, in the four `-section-order.ts` files under `frontend/lib/cockpit/`.
  - The page's hidden list, read and saved, from `pad-07`.
- ❌ **What's missing:** A menu for the page. After Phase 1 the sections outside the default list cannot be reached in Prescribe mode unless they already hold something for the visit.
- ⚠️ **Notes:**
  - The per-tab menus are left out of the page (PT-4). Do not bring them back; the page has one menu.
  - Two sections are both called notes of some kind in different tabs ("Notes" in Objective, "Additional Notes" in Subjective), and two are private notes ("Additional notes (private)" in Assessment, "Clinical notes (private)" in Plan). Listed side by side by title, a doctor must be able to tell them apart.

**Scope Guard:**
- Expected files touched: one new menu component with its tests, and the Prescribe page
- No change to any per-tab menu
- Custom sections in the menu are `pad-10`
- No new section titles. If two titles cannot be told apart, say so and ask; do not rename.

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the doctor's own page settings only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — hiding a section deletes nothing

---

## ✅ Task Breakdown

### 1. The menu
- [x] 1.1 A Manage sections control at the top of the Prescribe tab, where the SOAP tabs put theirs
- [x] 1.2 It lists every section from all four groups by title: the ones on the page first, in page order, then the rest (PA-5)
- [x] 1.3 Each row shows whether the section is on the page, and one action turns it on or off
- [x] 1.4 It opens, moves, and closes from the keyboard

### 2. Show and hide
- [x] 2.1 Hiding a section removes it from the page and saves the change
- [x] 2.2 Bringing a section in adds it at the bottom of the page, scrolls to it, and saves the change
- [x] 2.3 A section that holds something for this visit cannot be hidden from view for this visit. The menu says why (PA-3).
- [x] 2.4 If saving fails, the page keeps the change for this visit and says it was not saved

### 3. Reset
- [x] 3.1 Reset to default asks the doctor to confirm, then restores the PP-3 order and hidden list (PA-6)
- [x] 3.2 Reset changes nothing in any SOAP tab and nothing written in a visit

### 4. States
- [x] 4.1 A visit that can no longer be edited: the menu is not offered
- [x] 4.2 A visit with no chart: Patient background and Allergies are not listed, and Past surgical history is
- [x] 4.3 Every section hidden: the page says so and points at the menu

### 5. Tests and checks
- [x] 5.1 Tests for hide, bring back, reset, the content rule, and the no-chart list
- [x] 5.2 A test that a per-tab hidden list is unchanged after each action (PA-7)
- [x] 5.3 Frontend `tsc --noEmit`, lint, and the tests for the touched files

### 6. Browser check
- [x] 6.1 With a test doctor and a dummy patient: hide two sections, bring in Family history and Referral, reload, then reset
- [x] 6.2 At a narrow width as well
- [x] 6.3 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The menu looks and behaves like the per-tab menus, so a doctor who uses both modes learns it once.
- The doctor is never asked which SOAP tab a section belongs to (PA-5).
- Hiding never deletes. The wording must not suggest it does.
- The page and the tabs are independent (PA-7).

---

## ✅ Acceptance & Verification Criteria

- [x] Every section in the product can be brought onto the page from the menu, and every section can be hidden unless it has content (custom sections: `pad-10`)
- [x] Reset restores the Phase 1 page
- [x] No per-tab setting changes as a result of anything done in the menu
- [ ] The owner has looked at the menu in the browser

---

## 📝 Notes

**6 Dec 2026.**

Built:
- **The menu:** `components/cockpit/rx/prescribe/PrescribeSectionsMenu.tsx`. It looks like `ManagePlanSectionsMenu`.
  - The settings icon with a count of sections not on the page.
  - Rows: grip glyph, up/down, the title, and an eye toggle.
  - The page's sections come first in page order, then "Not on the page" in the Manage order.
  - Titles only, with no SOAP group named (PA-5).
  - The header says "Hiding a section deletes nothing."
  - Reset to default asks inline first ("Nothing written in this visit changes, and the SOAP tabs are not affected.") (PA-6).
- **Placement:** in a chrome row at the top of the page (`prescribe-page-chrome`), where a SOAP tab's chrome sits. It is not offered while loading or when the visit cannot be edited (4.1).
- **Rules** in `prescribe-page-order.ts`, through `usePrescribePageArrange`:
  - `hidePrescribeSection` keeps the section's place.
  - `showPrescribeSection` adds a section at the bottom. A section already on the page for its content keeps its place.
  - `resetPrescribePage` restores the PP-3 page (empty lists).
  - Each action is announced in the live region and saved like a move. A failed save shows the same message with Retry (2.4).
- **Content rule (2.3):** hiding a section that has something written for this visit marks it hidden, but it stays on this visit's page. Its row says: "Hidden. Stays on this visit's page because it has something written."
- **Bringing a section in (2.2):** the page stays still while the menu is open. Otherwise the menu, anchored to its button, scrolled off-screen with the page, which was seen in the browser and fixed. When the menu closes, the page scrolls to the last section brought in and focuses its grip.
- **Narrow screens:** the menu is capped at the height Radix reports free (`--radix-popover-content-available-height`), and only the list scrolls. At 375 px, Reset was first found below the screen; fixed, and seen on screen.
- **Every section hidden (4.3):** "Every section is hidden. Open Manage sections to bring them back.", with a button that opens the menu.
- **No chart (4.2):** Past surgical history is listed, and Patient background and Allergies are not (from the visit's available set). Past surgical history can be brought back on its own when both of its places are hidden.

Tests:
- 7 page tests:
  - the list order and titles;
  - hide two, bring in two from other groups, with a PATCH body of only the Prescribe keys (5.2);
  - the content rule;
  - reset after the confirm;
  - the no-chart list;
  - every section hidden;
  - locked.
- 5 rule tests.
- Prescribe and placement suites: 80 of 80 pass.
- `tsc` 137 (baseline); lint clean.

Browser (dummy visit A, test doctor, `/dashboard/appointments/…a1`, Prescribe mode):
- Hid Examination and Reports. Brought in Family history and Referral at the bottom.
- After a reload the page was the same. Escape closed the menu onto Referral, with its grip focused.
- At 375 × 812: the menu fits, with no sideways scroll. Reset, then the confirm, gave the PP-3 page plus Clinical notes, which has text on this visit (PA-3).
- The account row then held empty lists. The four SOAP orders were unchanged.

For the owner:
- "Notes" (Objective), "Additional Notes" (Subjective), "Additional notes (private)" (Assessment) and "Clinical notes (private)" (Plan) are listed by title only, as the task says. The text tells them apart, but "Notes" and "Additional Notes" are easy to mix up. Not renamed (scope guard): the owner to decide on the look.
- Seen in passing, not changed (out of scope): the per-tab menus use a fixed `max-h-80` list under their button, so on a short screen their bottom row may fall off-screen the same way.

---

## 🔗 Related Tasks

- [`pad-07`](./task-pad-07-page-order-and-hidden-list.md) — the hidden list this menu changes
- [`pad-10`](./task-pad-10-custom-sections.md) — adds custom sections to the menu
- [`pad-12`](../../p3-finish/Tasks/task-pad-12-find-and-jump.md) — lets the `/` command bar bring a section in

---

**Last Updated:** 2026-12-06
