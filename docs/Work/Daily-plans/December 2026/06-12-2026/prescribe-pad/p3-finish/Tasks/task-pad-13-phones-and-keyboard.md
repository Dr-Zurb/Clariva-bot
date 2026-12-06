# Task pad-13: Phones, narrow screens, and the keyboard

## 📋 Task Overview

The Prescribe page reads well and works on a phone and in a narrow window, and a doctor can write a whole visit on it with the keyboard alone. Look at the page the way a busy doctor would, and fix what gets in the way.

**Program / Phase:** prescribe-pad · Phase 3 (finish)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-6, PP-14
**Batch:** [`plan-p3-prescribe-pad-finish-batch.md`](../plan-p3-prescribe-pad-finish-batch.md) — PF-4, PF-5
**Execution order:** [`EXECUTION-ORDER-p3-prescribe-pad-finish.md`](./EXECUTION-ORDER-p3-prescribe-pad-finish.md)
**Estimated Time:** 5 hours
**Status:** 🔄 **BUILT, WAITING FOR THE OWNER'S LOOK ON A PHONE** — built, tested and walked 6 Dec 2026, not committed

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Below the large screen size the visit screen shows the visible tabs as a flat stacked or pill view, with no splitting: `frontend/components/patient-profile/v3/CockpitMobileFallback.tsx`. The safety strip and Send stay reachable (`COCKPIT.md`, Mobile).
  - Phase 1 only required that the Prescribe tab opens and works on a phone (PT-9).
  - An accessibility test for one tab: `SubjectiveSection.a11y.test.tsx`.
  - Move up and move down from the keyboard, from `pad-08`.
- ❌ **What's missing:** Nobody has looked at the Prescribe page on a phone, or walked it with the keyboard alone.
- ⚠️ **Notes:**
  - Whether the switch on the top row is reachable below the large screen size was not checked while planning.
  - On the page, sections from four tabs sit in one list. The order the Tab key follows must be the order on the page, not the order the tabs were built in.

**Scope Guard:**
- Expected files touched: the Prescribe page, the mobile view, the top row if the switch is not reachable on a phone, and tests
- Fix what blocks or slows writing a visit. No redesign, no new section layouts.
- No change to how the SOAP tabs look on a phone

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md) · [`CODEX_PRODUCT_ENGINEERING_LOOP.md`](../../../../../../process/CODEX_PRODUCT_ENGINEERING_LOOP.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N (dummy visit only; test note and test order removed)
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Look first
- [x] 1.1 With a test doctor and a dummy patient, write a whole visit on the Prescribe page at phone width, at tablet width, and in a narrow desktop window
- [x] 1.2 Write the same visit with the keyboard alone on a computer
- [x] 1.3 List what blocked or slowed the visit, with the route and the steps. Put the list in Notes before changing code.

### 2. Phones and narrow screens
- [x] 2.1 Prescribe is one of the tabs in the flat list, and the page is one column (PF-4)
- [x] 2.2 Nothing scrolls sideways. No control is cut off or sits under another.
- [x] 2.3 The safety strip and Send stay reachable while typing, including with the on-screen keyboard open (on-screen keyboard: owner's phone look)
- [x] 2.4 The switch is reachable on a phone (PF-4)
- [x] 2.5 Manage sections, moving a section, and a custom section all work by touch

### 3. The keyboard
- [x] 3.1 The Tab key moves through the sections in the order they are on the page (PF-5)
- [x] 3.2 The focused field is always visible. A header that sticks while scrolling never covers it.
- [x] 3.3 Every control on the page and the switch can be reached and used from the keyboard
- [x] 3.4 A screen reader hears each section's title and each control's purpose

### 4. States
- [x] 4.1 Loading, a failed load of the visit, a visit that can no longer be edited, and an empty visit each read clearly at phone width
- [x] 4.2 Leaving the visit and coming back, and a reload, keep the mode and what was typed

### 5. Tests and checks
- [x] 5.1 An accessibility test for the Prescribe page, on the pattern of the existing one
- [x] 5.2 A test for the Tab order across sections from different tabs
- [x] 5.3 Frontend `tsc --noEmit`, lint, and the tests for the touched files
- [x] 5.4 Re-walk 1.1 and 1.2 after the fixes and record what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Fix one coherent problem at a time. See it in the browser before changing code, and check it in the browser after.
- Spacing, contrast, focus, and touch sizes follow the frontend standards.
- No new dependency.

---

## ✅ Acceptance & Verification Criteria

- [x] A whole visit can be written on the Prescribe page at phone width. Sending: Done stays on screen; the real send is left to the owner (agents never press Send & finish)
- [x] A whole visit can be written with the keyboard alone. Sending: as above
- [x] Every item in the Notes list is fixed, or listed under "For the owner" below
- [ ] The owner has looked at the page on a phone

---

## 📝 Notes

**Done 6 Dec 2026** on the dummy visit `…a2` (and `…a1` for a finished visit), at 375×812 (phone), 768×1024 (tablet), 1024×768 (narrow desktop) and 1440×900. Not committed.

### 1.3 What blocked or slowed the visit, and what was done

| # | Width | What was seen | Fix |
|---|---|---|---|
| 1 | Phone | The patient ribbon under the top row was cut off at 267px: Messages and the rest could not be reached. | The row and the ribbon wrap instead of clipping (`CockpitContextRow.tsx`, `PatientRibbon.tsx`). |
| 2 | Phone | The page lost about 24px of width to side padding inside an already padded stack. | Smaller side padding below the small screen size (`PrescribePane.tsx`). |
| 3 | All | Manage sections closed after every Move up / Move down, so moving a section three places took three trips into the menu. Seen on desktop too. | A move from the menu keeps the menu open and focus on the arrow (`usePrescribePageArrange.ts` `step(…, { keepFocus })`, `PrescribePane.tsx`). Moving with a grip still moves focus to the grip. |
| 4 | Phone | Manage sections buttons were 32px, small for a thumb. | About 40px on touch screens only (`PrescribeSectionsMenu.tsx`). Mouse size unchanged. |
| 5 | All | The investigations search list stayed open after Tab left the box, and sat over the quick-add test chips and Manage below it. | The list closes when focus moves to another control; the typed text stays; picking a row by click or tap still works (`ChartCatalogCombobox.tsx`). This shared box is also used by the chart (allergies, conditions), Reports, the desk history form and the booking form, which get the same fix. |
| 6 | Screen reader | A section's title was only heard from its fold button ("Toggle allergies"), and moving into a section did not say which one, with four tabs' sections on one page. | Each section on the page is a group named by its title (`PrescribePane.tsx`). The SOAP tabs are unchanged. |

### What was checked and works

- **PF-4:** at phone width the page is one column inside the stacked view; the Prescribe / SOAP switch is reachable at 375, 768 and 1024.
- Nothing scrolls sideways at 375, 768 or 1024; no section is wider than the screen.
- **3.2:** every control Tab can reach was focused in turn and tested for anything on top of it: 197 of 197 at 375, 197 at 768, 213 at 1024 and 213 at 1440, none covered after fix 5. (An earlier count of 26 included controls inside folded sections, which are `inert` and not reachable, and the open list from item 5.)
- **PF-5 / 3.1:** Tab follows the page order across Objective, Subjective and Assessment sections, and follows a section after it is moved. No positive `tabindex`.
- **3.3 / 3.4:** every button and field on the page has a name; each of the 11 sections is announced by its title.
- **2.3:** the safety strip and the switch sit above the scrolling page and stay on screen; the Done bar stays at the bottom while scrolling.
- **2.5:** the new custom section picker fits a phone, every choice is about 36px tall, focus starts on the first choice, nothing covers it. One tap on Cancel once did not close it; a second tap did, and it could not be made to happen again.
- **4.1:** loading shows "Loading sections"; a visit that does not exist shows "Appointment not found." with Back to OPD. A finished visit whose prescription was not sent stays editable by design (`resolveRxLoadDecision`); no dummy visit has a sent prescription, so the locked page was checked by its unit test only.
- **4.2:** leaving for OPD Today and coming back, and a reload, kept Prescribe mode and a typed dummy note. The note was then cleared and the database checked.

### Checks

- New: `components/ehr/chart/__tests__/ChartCatalogCombobox.blur.test.tsx` (3; the first fails without fix 5). `PrescribePane.test.tsx` "phones and the keyboard (pad-13)" (3): section names and control names, Tab order across tabs and after a move, Manage sections stays open with focus on the arrow after a move.
- Frontend `tsc --noEmit`: 137 errors, the known count; none in touched files. ESLint on touched files: clean.
- Wider run (`components/cockpit/rx`, `lib/cockpit`, `lib/ehr`, `components/patient-profile`, `lib/patient-profile`, `lib/search`, `components/layout`): 40 fail, the same known 40 as `pad-12`. `components/ehr/__tests__/PatientChartPanel.test.tsx` has 6 failures that also happen without this change (that folder was not in the earlier run).

### For the owner

1. **Look at the page on your phone** (acceptance). In particular: typing with the on-screen keyboard open, which the browser pane cannot show.
2. **One real send** at phone width — agents never press Send & finish.
3. **Decision:** on a phone the stacked view puts the Consult card above the Prescribe page, so the page starts below the first screen. Leave it, or put Prescribe first on phones? Not changed, because it is the existing stacked view for every tab.
4. Seen, not part of this task: visit `…a2` asks for desk vitals again and again and gets 400 each time, filling the console.

### Clean-up

The test order (CBC) and the test note were removed from `…a2`; the database shows no advice text. The page order was reset; the doctor's layout settings equal the saved baseline.

---

## 🔗 Related Tasks

- [`pad-12`](./task-pad-12-find-and-jump.md) — before this
- [`pad-14`](./task-pad-14-default-guide-and-docs.md) — next

---

**Last Updated:** 2026-12-06
