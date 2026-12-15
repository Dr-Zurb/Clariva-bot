# Task pad-15: Close gate

## 📋 Task Overview

Walk the whole program in the browser, in both modes, with a test doctor and dummy patients. Prove that the mode never changes what is saved or printed. Then put the result to the owner. On the owner's yes, switch on the default so a new doctor starts in Prescribe.

**Program / Phase:** prescribe-pad · Phase 3 (finish)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-1…PP-16
**Batch:** [`plan-p3-prescribe-pad-finish-batch.md`](../plan-p3-prescribe-pad-finish-batch.md) — Acceptance gate, PF-6
**Execution order:** [`EXECUTION-ORDER-p3-prescribe-pad-finish.md`](./EXECUTION-ORDER-p3-prescribe-pad-finish.md)
**Estimated Time:** 4 hours
**Status:** 🟡 **Owner said yes 6 Dec 2026; default on in the local backend.** Left: the same value on Render (owner), then section 8. The new-account check (7.3) was skipped by the owner. Not committed.

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `pad-01`…`pad-14` merged. The default change prepared and off.
- ❌ **What's missing:** The full walk, the owner's yes, and the default switched on.
- ⚠️ **Notes:** Only the owner can say yes, and only the owner applies a migration.

**Scope Guard:**
- A test doctor and dummy patients only
- No new feature. A gap that is not a small fix becomes a task, and the gate waits for it or the owner accepts it in writing.

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Dummy data, and the default mode for accounts created after the owner's yes
- [x] **Any PHI in logs?** Check the server and browser logs during the walk: no name, no phone, no visit text
- [x] **External API or AI call?** N — nothing new. Test consults and the describe box call what they call today.
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Walk the three gates
- [ ] 1.1 The Phase 3 acceptance gate in [`plan-p3-prescribe-pad-finish-batch.md`](../plan-p3-prescribe-pad-finish-batch.md), in order
- [ ] 1.2 The Phase 1 and Phase 2 acceptance gates again
- [x] 1.3 For each item: the route, what was done, what happened, pass or fail

### 2. The decision lock, row by row
- [x] 2.1 For each of PP-1…PP-16 in the product plan: what was seen that shows it holds
- [ ] 2.2 Any row that does not hold is fixed, or the product plan is changed with the owner's agreement

### 3. The same visit in both modes
- [x] 3.1 The same entries for two dummy patients, one in each mode, including a section brought in from Manage sections and a custom section
- [x] 3.2 The two saved visits match field for field
- [x] 3.3 The two prescription PDFs match
- [x] 3.4 What the dummy patient is sent matches

### 4. Every kind of visit
- [x] 4.1 An in-clinic visit, a voice consult, a video consult, and a text consult, each written in Prescribe mode
- [x] 4.2 A walk-in visit: unchanged, with no switch
- [x] 4.3 A visit that can no longer be edited: read-only in both modes
- [x] 4.4 At phone width and with the keyboard alone, as in `pad-13`

### 5. Safety
- [x] 5.1 An interaction warning and an allergy warning in Prescribe mode: each appears and must be acknowledged before sending, as in SOAP
- [x] 5.2 A new allergy recorded on the page shows in the safety strip

### 6. Checks
- [x] 6.1 Frontend `tsc --noEmit` and lint against the recorded baseline; the frontend tests for the visit screen; backend type-check and the doctor settings tests
- [x] 6.2 Walk [`DEFINITION_OF_DONE.md`](../../../../../../../Reference/engineering/development/DEFINITION_OF_DONE.md)
- [x] 6.3 Report exactly what ran and what is left over. Do not claim more than was run.

### 7. The owner's yes
- [x] 7.1 Put the result to the owner: what passed, what is left over, and what a new doctor will see
- [x] 7.2 On the owner's yes, the default change from `pad-14` is switched on. If it is a migration, the owner applies it.
- [ ] 7.3 Check: a newly created test doctor starts in Prescribe. An account that existed before is still in SOAP.
- [x] 7.4 Write down the date of the yes and of the change

### 8. Close
- [ ] 8.1 The product plan, the program README, and the three batch plans say Shipped, with the date
- [ ] 8.2 The parking lot is up to date

---

## ✅ Acceptance & Verification Criteria

- [ ] Every item in all three acceptance gates is marked pass, with what was seen
- [x] Sections 3 and 5 pass
- [x] The owner has said yes, in writing, with the date
- [ ] A new test doctor starts in Prescribe and existing accounts are unchanged

---

## 📝 Notes

### Result — 6 Dec 2026 (walked, not committed)

Test doctor and dummy patients `PAD06 Dummy A` / `PAD06 Dummy B` only. Visits used: `…a2` (video, Dummy A), `…b2` (in clinic, Dummy B, added for this walk), `…a3` (voice) and `…a4` (text), both added for this walk for Dummy A. All are confirmed dummy visits with every reminder stamp already set, so no reminder job contacts the fictional numbers. Nothing was sent; Send & finish was never pressed.

**Five defects found and fixed in this gate.** Each was reproduced first, has a test that fails without the fix, and was retested in the browser.

1. **A half-entered follow-up broke every save** (both modes). A number with no unit (or the reverse) made the server reject each autosave with 400, so later entries were lost on reload. The incomplete pair is now left out of the save and a hint says what is missing (`follow-up-format.ts` `followUpIntervalForSave` / `isFollowUpIntervalIncomplete`, `RxFormContext` `buildRxPayload`, `FollowUpPicker`). Test: `lib/cockpit/__tests__/follow-up-half-entered.test.tsx`.
2. **Typing an allergen that is not a catalogue name crashed the visit screen** (both modes; old, since `87aaf8f9`). The allergy search gave the catalogue filter bare `{value,label}` options. TypeScript had flagged it inside the old error baseline. New `filterCommonAllergenOptions`; `AllergiesSection` uses it. Test: `lib/cockpit/__tests__/common-allergens-options-filter.test.ts`. Frontend `tsc` errors 137 → 136.
3. **An allergy recorded during the visit was not checked against the medicines until a reload** (both modes; gate 5.2). The safety check read the allergy list once. It now also follows the shared allergy cache the Allergies section updates (`lib/ehr/use-rx-safety-surface.ts`; still works with no query client). Test: `lib/ehr/__tests__/use-rx-safety-surface.live-allergies.test.tsx` (2 of 3 fail without the fix).
4. **"Acknowledge and continue" on an allergy alert never cleared it** (both modes; old). On the visit screen the safety provider sat above the form shell, so it had no medicine row ids and recorded no keys. Interaction acknowledgements use another key, which is why `pad-11` saw those clear. `PatientProfilePage` now mounts the shell above the safety provider. Browser: acknowledged alert cleared; a new amoxicillin row then raised a fresh alert. No unit test (page-level composition).
5. **Opening a voice or text visit hid Examination on every visit** (both modes; old). The Objective modality default for voice/text hides Examination; on the fast load path it was autosaved as the doctor's own hidden list (`objective_section_hidden: ["exam"]`), so in-clinic visits lost Examination in the SOAP Objective tab too. The fast path now marks the seeded set as already saved (`ObjectiveSection.tsx`). Test added to `ObjectiveSection.modality-seed.test.tsx`; the existing "never persists the seed" test waited 50 ms, shorter than the 500 ms autosave, so it could not catch this. Browser: after reset, opening `…a3` and `…a4` left the settings equal to the baseline.

**3 — the same visit in both modes: pass.** `…a2` written in Prescribe, `…b2` in SOAP, with the same entries: complaint, BP 120/80, a diagnosis picked by Enter, a medicine line, advice, follow-up 3 days, Family history brought in through Manage sections, and a Plan custom section. Read-only compare (`compare-visits.ts`, field names and flags only): 57 prescription fields compared, one differs (`vitals_json.measurementContext`, which comes from the visit kind — video vs in clinic — not the mode); medicines equal; PDF body equal except a medicine row's `created_at`, which is not printed; the text the patient is sent equal (14 lines).

**4 — every kind of visit.**
- 4.1 pass: in clinic (`…b1`/`…b2`), video (`…a2`), voice (`…a3`), text (`…a4`) each open in Prescribe with Consult + Prescribe (PP-9) and the full page; entries saved on each.
- 4.2 pass by code reading and existing tests, not in the browser (no dummy walk-in exists): the switch shows only when `modeApplies = showChart && panesProp == null`, and walk-ins get the walk-in tab set (`buildWalkInCockpitTabs`, tested in `cockpit-tabs.test.tsx`).
- 4.3 unit test only (`PrescribePane.test.tsx` "is read-only when the visit can no longer be edited"); no sent dummy visit exists.
- 4.4 as walked in `pad-13`.

**5 — safety: pass after fixes 3 and 4.** Interaction warning as `pad-11`. Allergy: an allergy added on the page shows in the patient strip at once and, after fix 3, raises the alert at once; "review required" shows; acknowledge clears it (fix 4); Send stays possible ("Send is never blocked"); the pre-send warning path is the `pad-11` one (`computePreSendWarnings`, tested). Known limits, unchanged: matching is by name, so a Penicillin allergy does not catch amoxicillin (class matching is the recorded T4-v2 follow-up); a medicine typed in full is not linked to the catalogue (owner's decision of 6 Dec to leave it).

**2 — PP rows.** PP-1 section 3. PP-2 tabs seen on all four kinds. PP-3 page order seen after reset. PP-4/PP-5 the page mounts the SOAP sections themselves; SOAP walk on `…b2` unchanged. PP-6 switch on the top row. PP-7 account mode followed the switch across visits; new-account rule unit-tested (`pad-14`), switched on only after the yes. PP-8/PP-9 as `pad-05`, tabs seen today. PP-10 page lists never touched a SOAP list in today's walk (the one SOAP list change found was fix 5, from the Objective tab's own autosave, not the page). PP-11/PP-12 Manage sections and a new custom section used in section 3. PP-13 as `pad-07`. PP-14 sections 5. PP-15 as `pad-12`. PP-16 no new patient data; logs below.

**1 — gates.** Phase 3 items were walked in `pad-12` (find and jump), `pad-13` (phone, keyboard) and `pad-14` (guide, `COCKPIT.md`); the guide was checked by test, not by a live AxoAid answer (consent is the owner's). Phase 1 and 2 items were walked in `pad-06` and `pad-11`; today's walk exercised most of them again (switch, page, Manage sections, custom section, saving in both modes) but not each row one by one.

**Logs.** Backend log during the walk: paths, ids, status codes and error messages only; no name, phone or visit text. Scripts printed ids, field names and flags only.

**6 — checks.**
- Frontend `tsc --noEmit`: 136 errors (baseline 137; one fewer, none new). ESLint on every changed file: 0 errors, 9 old warnings on untouched lines.
- Frontend tests, wide run (`components/cockpit/rx`, `lib/cockpit`, `lib/ehr`, `components/patient-profile`, `lib/patient-profile`, `lib/search`, `components/layout`, `components/ehr/sections`, `components/ehr/chart`, `components/consultation`): 44 fail of 4020. 3 are in `components/consultation` (not in the old run). The other 41 against the recorded 40: with today's edits undone, the same files still fail 41, so the extra one predates today. `lib/ehr/match-allergens.test.ts` still fails to load (old).
- New and changed tests: follow-up 12 pass; allergen filter 8 pass; live allergies 3 pass; Objective modality seed 5 pass.
- Backend: `tsc` clean; `visit-writing-mode-default`, guide and doctor settings tests: 6 suites, 99 pass.
- `DEFINITION_OF_DONE.md`: no new endpoint, schema or log line in this gate; changes are frontend only. Not met in full: repository `tsc` and lint are not clean (old baseline), Prettier not run, coverage not measured.

**Clean-up done.** Doctor layout settings equal the saved baseline (checked twice); the "Diet" test custom section removed from the settings and from the four dummy drafts; both dummy allergies removed in the app; account mode back to Prescribe; viewport reset. Left on purpose, documented: the dummy clinical entries on `…a2`, `…b2`, `…a3`, `…a4` and the added dummy visits `…b2`, `…a3`, `…a4`.

### The owner's yes — 6 Dec 2026

- **Yes:** the owner answered "Yes, switch it on" in chat on 6 Dec 2026.
- **Change (local):** `PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM=2026-12-06T16:52:45+00:00` added to `backend/.env` (not tracked by git) at 16:52 UTC; backend restarted, env loaded (65 values), `/health` 200. No migration.
- **Production is not switched yet.** The live backend runs on Render; the same line must be added to its environment and the service redeployed. That is the owner's to do.
- **Check with the live config (read-only script, counts only):** all 472 existing accounts get SOAP from the rule; the test doctor gets SOAP; an account created one minute after the switch-on gets Prescribe; the 4 stored settings rows (3 SOAP, 1 Prescribe — the test doctor's own choice) are untouched.
- **7.3 not done end to end, by the owner's choice:** asked whether to create a test doctor account to prove a new sign-up starts in Prescribe; the owner answered "Skip it" on 6 Dec 2026. Evidence stays the rule check above and the unit tests. The rule and the three write paths are unit-tested (`visit-writing-mode-default.test.ts`, 13 pass).
- **To switch back:** remove the line (or leave it empty) and restart. Accounts already created in Prescribe keep their saved mode once they have a settings row.

### Renamed on screen to "Rx pad" — 6 Dec 2026

Owner decision 9 in the product plan. The switch reads `Rx pad | SOAP` (at first with a radio group "Visit layout" and a "Layout" caption from `sm` up; both changed the same evening, see below), and the tab, both built-in layouts, field-search subtitles, the settings validation message and AxoAid's guide say Rx pad. Internal names unchanged (`prescribe`), so no data, setting or migration. Checks: frontend tests in `components/cockpit/rx/prescribe`, `lib/search`, `components/patient-profile/v3`, `lib/patient-profile/v3`, `components/cockpit/rx/command-bar`, `lib/cockpit`: 1927 pass; backend `liora` tests 138 pass; frontend `tsc` 136 (unchanged), backend `tsc` 0, lint clean on changed files. Browser on `…a2`: switch, tab, palette and Layouts menu at 1440 wide; switch without caption at 375.

### The switch: first on the row, no caption, a slide — 6 Dec 2026

> **Position changed 13 Dec 2026 (owner):** the switch now sits just after the pane buttons (`CockpitPalette.tsx`). Their number differs by mode, but everything after them is the same, so the 90 px jump described here does not return. The same day the small AxoAid icon was taken out of the pane buttons; the named AxoAid button opens and closes it.

The owner, with a screenshot: two "layouts" side by side were confusing (the "Layout" caption next to the Layouts menu), and switching was glitchy, sharp and flickery.

- **Seen (frame recorder on `…a2`, 1440 wide, development build):** after a click nothing changed for 112–186 ms, the switch highlight included; switching to SOAP then showed the Objective tab's placeholder bars for ~110 ms; the switch jumped 90 px sideways, because the pane buttons after it differ by mode. Column widths were steady on the retest.
- **Cause:** the whole tab set rendered in the click; `ObjectivePane` paints a placeholder for one frame on mount (kept to make a single tab add quick); the switch sat after the describe bar, which is `flex-1`.
- **Fixes:** no caption, and the group is named "Write the visit as"; the switch is the first item on the palette row; one pill slides under the options (150 ms) from the switch's own state, and the tab swap starts once it has slid, as a React transition (at once with reduced motion); a click back during the slide cancels; a quick switch back lands on the last choice (`useVisitWritingMode` compares with the last mode asked for, not the one on screen); the shell fades the canvas in once (160 ms) when the tab set swaps; `TabSetSwapProvider` lets `ObjectivePane` skip its placeholder on a swap. AxoAid's guide no longer says "Layout switch" and says the Layouts menu only arranges the panels.
- **Retest (same recorder):** the highlight changes on the next frame and the pill moves every frame for 150 ms; the switch stays at x 64 in both modes; no placeholder; the panels change in one frame and fade 0.55 → 1. At 1024 wide the row fits (no overflow); at 375 the two options are equal width with the pill under the chosen one.
- **Residual:** the swap is still one blocking render (~150–190 ms in development) after the slide: `useShellLayout` reads the new key's tree in a layout effect, which re-renders the tab set once more. It no longer stalls anything on screen; changing that hook (PP-8 storage) was left alone. Not measured on a production build.
- **Checks:** the five touched test files pass (29, including new tests for the slide, a click back, a quick switch back, the switch's place on the row, the canvas fade, the swap provider, and Objective with and without a swap); `ObjectivePane.test.tsx` passes again (its first test looked for exam fields removed from the section earlier and had no React Query provider; trimmed to the Objective section). Wide run of `components/cockpit`, `components/patient-profile`, `components/consultation` and `lib`: 4887 pass, 47 fail, none new: `SubjectiveSection.collapse-persist` is flaky (2 of 3 runs pass alone; a different test of it failed in the baseline), and the 3 `lib/call/cockpit-call-controls` failures are in a folder the baseline run did not cover, with no change there. Backend `liora` tests 138 pass; frontend `tsc` 136 (unchanged), backend `tsc` 0; lint clean on changed files.

### Whole-page tools on the Rx pad — 6 Dec 2026

The owner asked for the SOAP tab row (Expand all, Collapse all, Clear all, the two template buttons) on the Rx pad too, which showed only Custom section and Manage sections. Owner decision 10; the owner chose one whole-visit template over a per-part menu.

- **Built:** `prescribe-page-bulk.tsx` (each placed part registers its own expand, collapse, clear and template share); the page's row now reads Custom section · Expand all · Collapse all · Clear all · Save the whole visit as a template · Rx pad templates · Manage sections. Clear all asks once, one line per part in that tab's own words. New template scope `visit_full`: backend and frontend scope lists, picker label, summary and search; `PrescribeVisitTemplateButtons`.
- **Migration 301** (`301_doctor_rx_templates_visit_full_scope.sql`): widens the scope CHECK only; no columns; RLS unchanged. Applied by the owner on 6 Dec 2026.
- **End to end after 301 (dummy):** saved a whole-visit template from `…a2` (201); the stored row carried all four parts (1 complaint with histories, vitals and exam, 1 diagnosis with notes, the plan, 1 medicine; no PMH, as the dummy chart has none). Applied it on `…a3` (before: 1 complaint only): the list showed "Subjective · Objective · Assessment · Plan · 1 medicine"; after autosave `…a3` had the same filled columns as `…a2` (advice, complaints, diagnosis, follow-up, blood pressure) and 1 medicine. `…a3`'s dummy draft keeps the applied content. The test template was then archived through the picker's own Archive (soft delete).
- **Browser on `…a2` (dummy):** all six controls on the row (wide and narrow); Collapse all closed all 12 sections across the four parts and Expand all opened them (then put back as they were); the Clear all dialog listed each part, cancelled, nothing cleared; the template list opens ("Rx pad templates", empty); Save without the migration: the database refused it (500), nothing was saved, and the doctor sees "Could not save the Rx pad template. Nothing was saved; try again." (Before 301.) The backend dev server was restarted (terminal tab c5) to load the new scope.
- **Checks:** new tests — page bulk (6), template buttons (4), picker `visit_full` (3), migration 301 (4) — pass; backend migrations, template-scope and `liora` tests 1049 pass, backend `tsc` 0; frontend `tsc` 136 (unchanged); lint clean on changed files (older warnings in `PlanSection` remain). Wide frontend run of `components/cockpit`, `lib/cockpit`, `components/patient-profile`, `components/ehr`, `lib/patient-profile`: 46 fail, none from this change (the `PatientChartPanel` ones fail on a missing React Query provider in that test, in a folder the earlier run did not cover).

### For the owner

1. **Set the new-doctor default on Render:** add `PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM=2026-12-06T16:52:45+00:00` to the live backend's environment and redeploy. It is on locally only. No migration.
2. Still yours from earlier gates: look on a real phone; the AxoAid consent and a live guide answer; one real Send & finish (including the pre-send warning); one real video call; the `pad-09` look and a real hand drag; the save-on-leave and phone-stacking decisions.
3. Not in prescribe-pad, recorded for the parking lot: allergen class matching (T4-v2); a typed medicine is not linked to the catalogue; desk-vitals 400 polling.


---

## 🔗 Related Tasks

- [`pad-14`](./task-pad-14-default-guide-and-docs.md) — prepared the default change
- [`pad-06`](../../p1-tab/Tasks/task-pad-06-phase-1-gate.md) · [`pad-11`](../../p2-arrange/Tasks/task-pad-11-phase-2-gate.md) — the earlier gates

---

**Last Updated:** 2026-12-06
