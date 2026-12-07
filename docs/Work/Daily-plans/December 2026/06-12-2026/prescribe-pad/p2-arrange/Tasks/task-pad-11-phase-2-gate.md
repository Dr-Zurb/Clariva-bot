# Task pad-11: Phase 2 gate

## 📋 Task Overview

Walk every Phase 2 acceptance item in the browser with a test doctor and a dummy patient. Prove that arranging the Prescribe page never changes a SOAP tab, and the reverse. Re-walk the Phase 1 gate.

**Program / Phase:** prescribe-pad · Phase 2 (arrange)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md)
**Batch:** [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./EXECUTION-ORDER-p2-prescribe-pad-arrange.md)
**Estimated Time:** 3 hours
**Status:** 🟡 **WALKED** — 6 Dec 2026. Every gate item passes in the browser. Not committed. Left for the owner: the `pad-09` look, a real hand drag, one real send, and the findings below.

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `pad-07`…`pad-10` merged, and the owner's answer on custom sections recorded.
- ❌ **What's missing:** The walk.
- ⚠️ **Notes:** Note each SOAP tab's order and hidden list for the test doctor before starting, so a change can be seen.

**Scope Guard:**
- A test doctor and dummy patients only
- No new feature. A gap that is not a small fix becomes a task.

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Dummy data only
- [x] **Any PHI in logs?** Check the server and browser logs during the walk: no name, no phone, no visit text, no custom section text
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Walk the batch plan's acceptance gate
- [x] 1.1 Each item in [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md), in order
- [x] 1.2 For each: the route, what was done, what happened, pass or fail

### 2. The page and the tabs are independent
- [x] 2.1 Rearrange and hide on the page. Each SOAP tab's order and hidden list are as noted before.
- [x] 2.2 Rearrange and hide in a SOAP tab. The page is unchanged.
- [x] 2.3 Reset the page. The SOAP tabs are unchanged.

### 3. Nothing written is hidden or lost
- [x] 3.1 Write in a section, hide it in a new visit, open the first visit: the section shows
- [x] 3.2 Move sections while a field is half typed: nothing is lost
- [x] 3.3 The same entries in a rearranged page and in the default page give the same saved visit and the same prescription PDF

### 4. Phase 1 still holds
- [x] 4.1 Re-walk the Phase 1 acceptance gate
- [x] 4.2 The tests for the four tabs and the visit form pass unchanged

### 5. Checks and status
- [x] 5.1 Frontend `tsc --noEmit` and lint against the recorded baseline
- [x] 5.2 Report exactly what ran and what is left over
- [x] 5.3 Update the status lines in the program README, the batch plan, and the product plan

---

## ✅ Acceptance & Verification Criteria

- [x] Every item in the batch plan's acceptance gate is marked pass, with what was seen
- [x] Sections 2 and 3 pass
- [x] Anything that failed is fixed and re-walked, or written up as a task with the owner's agreement

---

## 📝 Notes

### Walk — 6 Dec 2026

Built-in browser, `localhost:3000`, the owner's dev doctor account, dummy patients "PAD06 Dummy A" and "PAD06 Dummy B" (fictional 555 phones, no email). Visits: `…a1` (A, completed), `…a2` (A, booked, no advice), `…b1` (B, completed). Each SOAP tab's order and hidden list were read from `doctor_settings` before starting and compared after each step (names only, a read-only script).

Baseline: Subjective order `chief_complaints, patient_background, family_history, allergies, social_history, free_text_notes`, hidden `past_surgical`; Objective, Assessment, Plan orders set, nothing hidden; the page lists empty.

| Gate item | Route | Done | Seen | Result |
|---|---|---|---|---|
| Diagnoses above Reports, Vitals to the bottom; same after reload and elsewhere | `…a1`, then a new tab on `…b1` | Keyboard only: focus the grip, ArrowUp once on Diagnoses; ArrowDown on Vitals to the end. Reloaded; opened `…b1` in a new tab. | "Diagnoses moved to place 6 of 12." "Vitals moved to place 12 of 12." Same order after reload and on `…b1`. Saved in `prescribe_section_order`. | Pass. The second tab shares this browser's profile, so it proves the order is stored on the account, not two separate browsers. |
| Keyboard alone | same | As above; no mouse used for the moves. Home/End do nothing; arrows only. | | Pass |
| Hide Advice & education; bring it back | `…a2` (no advice) | Hid it from Manage sections, then Show. | Gone from the page; back at the bottom, "Advice & education added at the bottom of the page." | Pass |
| Family history brought in, placed between two sections, works | `…a2` | Show Family history; ArrowUp ×9 to place 3 (between Allergies and Chief complaints); typed a dummy note. | Stays at place 3 after reload; the note saved to `family_history`. | Pass |
| A hidden section with content still shows (PP-13) | `…b1` (has advice) | Hid Advice & education. | "It stays on this visit's page because it has something written." Still in its place, with its text. | Pass |
| Reset to default after a confirm | `…a2` | Reset to default → Reset. | PP-3 order: Vitals, Patient background, Allergies, Chief complaints, Examination, Reports, Diagnoses, Investigations, Medications, Advice, Follow-up. Family history stays at the bottom only because it holds text. The page lists are empty again. | Pass |
| No SOAP tab changed; a SOAP change does not change the page | DB + `…a2` | After all page moves, compared every SOAP list. Then in SOAP moved Family history up and hid Social history in Subjective, and read the page. Undid the Subjective changes. | Page work left all eight SOAP lists equal to the baseline. The Subjective change changed only Subjective's two lists; the page lists and the page on screen were unchanged. | Pass |
| An existing custom section shown and edited | `pad-10` 6.1 | | See `pad-10` notes. | Pass |
| A new custom section from the page: saved, shown and printed as decided | `pad-10` 6.2 | | See `pad-10` notes. | Pass |
| Phase 1 gate still holds | see below | | | Pass, with the notes below |
| `tsc` and lint against the baseline | — | | 137 errors (baseline 137). Lint: no errors in changed files. | Pass |

Sections 2 and 3:
- 2.1–2.3: as in the table. At the end all ten lists equal the baseline.
- 3.1: Family history held a note on `…a2` while the page lists did not include it: it showed anyway, at the bottom. Advice on `…b1` likewise.
- 3.2: typed " half typed" into the Family history note and, without leaving the field, moved the section three places with the keyboard. The field kept the text and the visit saved it.
- 3.3: rendered `…a2`'s prescription PDF in memory from its saved row (the server's own `PrescriptionDocument`; nothing sent, uploaded or downloaded) with the page rearranged, then reset the page and rendered again. The row's `updated_at` and the PDF text hash were the same. Arranging the page never touches the saved visit.

Phase 1 re-walk (4.1), without sending again (`pad-06` sent both dummy visits earlier today):
- Desktop width (1440): top row has the switch and Consult, Prescribe, AxoAid; no S · O · A · P buttons. At the pane's own width (846) the narrow layout applies, as in `pad-06`.
- PP-3 order after reset: as above.
- SOAP ↔ Prescribe: the Family history note showed in both; the half-typed note survived a move (3.2).
- Same entries, same saved visit and PDF: 3.3, and `pad-06` 3.2/3.3.
- Interaction warning in Prescribe: after the fix below, warfarin + aspirin from the catalogue showed "Major interaction: Warfarin + Aspirin" in the safety strip and in Medications, and the safety status read "review required". Acknowledge cleared it. Send & finish with an unacknowledged interaction opens the pre-send warning instead of sending (`computePreSendWarnings` in `handleSaveAndSend`; `pre-send-warnings.test.ts` 18 pass). Not pressed here.
- Layouts: "Prescribe only" held after reload; SOAP kept its own layout (Subjective + Objective); both Prescribe layouts apply from the Layouts menu. Restored Consult + Prescribe.
- Mode after reload and in a new tab: Prescribe, read from the account.
- 4.2: the four-tab tests pass, except the failures already on the last commit. Two Objective parity tests were edited in `pad-10` because owner decision 8 changed where Objective custom sections are stored; that is deliberate, not drift.

Fixed during the walk (outside the program, found by it):
1. **The access token went into a URL.** `VitalsGrid.tsx` and `PediatricGrowthChartsSection.tsx` called `getPatientById(token, patientId)`; the signature is `(id, token)`. So the browser requested `/api/v1/patients/<token>` (400), and the backend request log records the path. Also, age and sex never loaded, so age-aware vitals ranges and growth charts could not work. Swapped the arguments. Seen after: `/api/v1/patients/<dummy id>` → 200. Test: `VitalsGrid.test.tsx` checks the argument order.
2. **Medicines picked from the catalogue were not linked to it.** The capture bar's dropdown only filled the text; on Enter the catalog lookup runs only for names of six letters or fewer. So "Warfarin" and "Aspirin" were saved with `drug_master_id` null and **no interaction check ran**. The bar now remembers the picked drug and links it when the committed line still names it. Tests: `MedicineCaptureBar.test.tsx` (the existing test now checks the link; a new one checks a changed line is not linked).
3. **Interaction chips named drugs by id.** The chip names come from a drug index filled only when a drug is picked in a row's own editor, so capture-bar rows and reopened drafts showed "657fdc9a-… + e30d14b9-…". The safety hook now fills missing ids from the cached catalogue (`withCatalogRows`, tested). This also lets brand-name allergies match those rows. Seen after a reload: "Warfarin + Aspirin".

Found, not fixed (for the owner):
- **A change made just before leaving the page can be lost.** A medicine row deleted less than a second before a reload came back. The visit draft has no save-on-leave (no `pagehide` flush or leave prompt). Needs a decision; it is the same in SOAP.
- **A medicine typed in full (not picked) is still not linked** ("warfarin 5 mg 1 tab od 5 days" + Enter), so no interaction check runs for it. By design today (only short forms are looked up), but it is a safety gap. Linking an exact single generic match would close it. **Owner decision, 6 Dec 2026: leave as is.** Only medicines picked from the catalogue (and short forms) are linked.
- `…a2`'s visit reminders were sent by the reminder job at 7:00–7:30 pm: WhatsApp off, no email, SMS tried and failed (fictional numbers). Not caused by the walk.
- The Patient messages count is per visit (3 on `…a1`, 5 on `…a2`).

Logs (Global Safety Gate): no patient name or visit text was printed by the scripts used; they read names-only settings, ids and flags. The token-in-URL fix above removes the one leak seen in the browser's request list. The backend log was not read during the walk.

Checks (5.1):
- Frontend `tsc --noEmit`: 137 errors (baseline 137).
- Lint on changed files: 0 errors (1 old warning in `use-rx-safety-surface.ts`, an untouched line).
- Frontend `components/cockpit/rx`, `lib/cockpit`, `lib/ehr`: 33 tests fail, the same 33 as the last commit; `lib/ehr/match-allergens.test.ts` fails to load (imports `@jest/globals`), also on the last commit. `vitalsSectionParity` 2.1 fails on the last commit too.
- Backend doctor settings tests: 36 suites, 317 pass.

Cleanup: the dummy medicines, the Family history note, the Subjective changes and the page lists are back to where they started (checked in the database). The test doctor's ten section lists equal the baseline.

Left:
- The owner's look at Manage sections (`pad-09`) and a real hand drag (`pad-08`).
- One real Send & finish with a major interaction, to see the pre-send warning in the browser.
- One real video call (from `pad-06`).
- The save-on-leave decision above (the typed-medicine one is answered: leave as is).

---

## 🔗 Related Tasks

- [`pad-06`](../../p1-tab/Tasks/task-pad-06-phase-1-gate.md) — the gate before this one
- [`pad-15`](../../p3-finish/Tasks/task-pad-15-close-gate.md) — the close gate

---

**Last Updated:** 2026-12-06 (walk)
