# Task pad-10: Custom sections on the page

## 📋 Task Overview

A custom section a doctor already has can be shown on the Prescribe page, moved, and hidden like any other. A doctor can also make a new custom section from the page. Where a new one is stored is the owner's decision, made inside this task after an audit.

**Program / Phase:** prescribe-pad · Phase 2 (arrange)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-4, PP-12
**Batch:** [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md) — PA-8
**Execution order:** [`EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./EXECUTION-ORDER-p2-prescribe-pad-arrange.md)
**Estimated Time:** 7 hours, not counting the wait for the owner's answer
**Status:** ✅ **DONE** 2026-12-06, with residuals (see Notes, Browser check 6.2). 4.3 is left as an owner question

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Four kinds of custom section, one per SOAP tab, each kept with the visit form: `customSubsections`, `objectiveCustomSections`, `assessmentCustomSections`, and `planCustomSections` in `frontend/components/cockpit/rx/RxFormContext.tsx` (~L289 and ~L380–395).
  - Their libraries under `frontend/lib/cockpit/`: `custom-subsections.ts`, `custom-objective-sections.ts`, `custom-assessment-sections.ts`, `custom-plan-sections.ts`, and `custom-section-linked-templates.ts`.
  - Each tab lists its custom sections in its own order, under names of the form `custom_block:` and an id.
  - Subjective has an "add a custom section" control and a delete dialog that warns about templates linked to the section.
  - Sections placed outside their tab (`pad-02`, `pad-03`), and the page's menu (`pad-09`).
- ❌ **What's missing:** Custom sections on the Prescribe page.
- ⚠️ **Notes — not checked while planning. Section 1 checks them:**
  - How a doctor's custom section carries from one visit to the next.
  - Where each of the four kinds prints on the prescription, and whether a patient sees it.
  - What else reads them: templates, last-visit strips, AxoAid, the describe-the-visit box.
  - Custom sections are left out of field search on purpose (an existing rule).

**Scope Guard:**
- Expected files touched: the Prescribe page and its menu, the placement files, and tests
- No new kind of custom section
- No change to how a custom section is saved or printed, beyond what the owner decides in section 2
- No patient-facing text changes

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (read first: custom sections hold free text about a patient)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — custom sections hold what the doctor writes about the patient. This task changes where one is shown, and for a new one, which existing list it is saved in.
  - [ ] **RLS verified?** No new table or column. Confirm in section 1 that nothing new is needed.
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — nothing new
- [ ] **Retention / deletion impact?** N — a custom section is kept and deleted with the visit, as today

---

## ✅ Task Breakdown

### 1. Audit
- [x] 1.1 For each of the four kinds: where it is stored, and how it appears in the doctor's next visit
- [x] 1.2 For each kind: where it prints, and whether the patient sees it
- [x] 1.3 For each kind: what else reads it
- [x] 1.4 Write the result in this file's Notes

### 2. The owner's decision
- [x] 2.1 Put the audit to the owner with a recommendation: where a custom section made on the Prescribe page is stored
- [x] 2.2 Write the answer and its date in Notes and in the product plan's Owner decisions
- [x] 2.3 Do not start section 4 before the answer

### 3. Existing custom sections on the page
- [x] 3.1 Every custom section the doctor has, of any kind, is listed in Manage sections by its title
- [x] 3.2 One brought onto the page shows with its fields, can be edited, moved, and hidden
- [x] 3.3 One that holds something for this visit always shows (PA-3)
- [x] 3.4 Two custom sections of different kinds with the same title can be told apart in the menu

### 4. A new custom section from the page
- [x] 4.1 A control on the page makes a new custom section and puts the cursor in its title
- [x] 4.2 It is stored where the owner decided, and shows in that SOAP tab too
- [ ] 4.3 Removing one asks first, with the same warning about linked templates as today
- [x] 4.4 The doctor is never asked to pick a SOAP tab, unless the owner decided they should be

### 5. Tests and checks
- [x] 5.1 Tests for showing, editing, moving, and hiding an existing custom section of each kind
- [x] 5.2 Tests for making and removing one from the page
- [x] 5.3 A test that the custom section also shows in its SOAP tab, with the same content
- [x] 5.4 Frontend `tsc --noEmit`, lint, and the tests for the touched files

### 6. Browser check
- [x] 6.1 With a test doctor and a dummy patient: make a custom section in a SOAP tab, switch to Prescribe, bring it in, edit it, switch back
- [x] 6.2 Make one from the page, send the visit, and check the printed prescription against the owner's decision (checked without sending: send preview, and the server's PDF template rendered locally from the saved row)
- [x] 6.3 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Custom sections are placed, not copied (PP-4).
- No new place to store a custom section. A new one goes into one of the four lists that exist. (Owner decision 8 added one column, `objective_custom_sections`, so Objective's list is stored like the other three.)
- No free text about a patient goes into the doctor's settings. The settings hold section names only (PP-16).
- No patient data in logs.

---

## ✅ Acceptance & Verification Criteria

- [x] An existing custom section of each kind can be shown on the page and edited, and the SOAP tab shows the same content
- [x] A new one made from the page is saved, shows where the owner decided, and prints as the owner expects
- [x] The audit and the owner's answer are written down

---

## 📝 Notes

### Audit (1.1–1.3), 2026-12-06

Read from the code only. Paths are under `frontend/` unless marked `backend/`.

| | Subjective `customSubsections` | Objective `objectiveCustomSections` | Assessment `assessmentCustomSections` | Plan `planCustomSections` |
|---|---|---|---|---|
| Stored with the visit | `prescriptions.custom_subsections` (migration 144) | **No column.** Its text is added to the end of the exam text (`examination_findings`) | `prescriptions.assessment_custom_sections` (177) | `prescriptions.plan_custom_sections` (177) |
| Reopening a saved draft | Comes back | **Comes back empty.** The text is inside the exam text | Comes back | Comes back |
| Next visit | Titles from the doctor's default (`subjective_custom_subsections`), empty bodies | Same (`objective_custom_sections`) | Same (`assessment_custom_sections`) | Same (`plan_custom_sections`) |
| Last-visit strip (bring bodies forward) | Yes | No | Yes | Yes |
| Prints on the PDF | Own titled blocks after Social history | Inside the "Examination" block, as plain text | Own titled blocks after Provisional diagnosis | Own titled blocks after Referral |
| Email text | "Additional notes:" | Not included | "Assessment notes:" | "Plan notes:" |
| Patient sees it | Yes (PDF) | Yes (PDF, under Examination) | Yes (PDF) | Yes (PDF) |
| Templates | `custom_block`, `subjective_full` | `objective_custom_block`, `objective_full` | None | None |
| Removing asks first | Yes, with the linked-template warning | No | No | No |
| Sub-sections | Yes | No | Yes | Yes |

Other readers:
- The public `/r/[id]` page shows none of the four. WhatsApp sends only the PDF or a link.
- Clinical AI sees no custom section while the visit is being written. The describe-the-visit box has no custom targets. Field search leaves them out on purpose (RFE1-D3).
- An amend copies all three columns and the exam text.
- RLS: nothing new is needed. All four stay in the existing `prescriptions` columns and `doctor_settings`. The page's lists hold names only (`tab:custom_block:<uuid>`), never text (PP-16).

Found while building section 3:
- The Subjective and Objective tabs save a renamed title to the doctor's default from their add panel, and that panel is not on the page. Their save now runs as a hook (`useCustomSubsectionsDefaultAutosave`, `useObjectiveCustomSectionsDefaultAutosave`) that the page also mounts. Assessment and Plan already saved from the section itself.
- The tabs only treat `custom_block:<uuid>` as custom, so the page lists only sections with UUID ids. Every id the app makes is a UUID.

### The owner's answer (2.2), 2026-12-06

Asked with a recommendation to store new sections under Plan without asking. The owner chose instead:
- **The doctor picks the group** when making a custom section on the Prescribe page. The picker reads "Subjective (History)", "Objective (Examination)", "Assessment (Diagnosis)", "Plan (Treatment)": the full SOAP name first, its meaning in brackets. It opens on the doctor's last choice (Plan the first time), so one click creates it. The SOAP tabs do not change (PP-5); there the tab is the group.
- **Objective custom sections get their own storage**, like the other three, so they come back when a draft is reopened and print as their own titled blocks. This replaces adding their text to the end of the exam text. It needs a migration, which the owner applies.

Also recorded in the product plan's Owner decisions (7, 8). 4.4 is answered: the doctor is asked, by the owner's decision.

### Section 3, 2026-12-06

- Manage sections lists every custom section of all four kinds, after the built-in sections, by title ("Untitled section" when it has none), with a "Custom" mark. When two kinds share a title (case ignored), both show the SOAP tab ("Custom · Plan"), and the buttons' spoken names carry it too.
- A custom section is off the page until the doctor brings it in, like the other extras (PA-2). One with a body shows anyway, below the last section (PA-3). A title alone, or a sub-section title alone, is not content: titles come from the doctor's defaults, and clearing a tab keeps them too.
- On the page it has its fields, its tab's own header actions (templates, remove), and the page's grip.
- Removing it on the page works as in its tab: Subjective asks first with the linked-template warning; the other three remove at once. That is today's behaviour, unchanged.

Tests: `lib/cockpit/__tests__/prescribe-page.test.ts` (4 new); `placement/__tests__/SectionPlacementAllTabs.test.tsx` (3 new: one custom section of each kind placed in a mixed order, grips, and an edit on the page that the SOAP tabs show); `prescribe/__tests__/PrescribePane.test.tsx` (4 new). Frontend `tsc --noEmit`: 137 errors, the same as before. Across `components/cockpit/rx` and `lib/cockpit`, 33 tests fail, the same 33 as on the last commit (`a154b83b`).

### Browser check 6.1, 2026-12-06

Route `/dashboard/appointments/e0d00602-0000-4000-8000-0000000000a1` (dummy patient PAD06 Dummy A, test doctor).
1. In SOAP, the Objective tab: added a custom section "PAD10 Dummy gait" with a dummy note.
2. Switched to Prescribe: it showed below the last section with its title and note (PA-3), marked "Custom" in Manage sections.
3. Added text on the page and moved it up one place from the keyboard. The page said "PAD10 Dummy gait moved to place 12 of 13." and the grip kept focus.
4. Switched to SOAP: the Objective tab showed the note as edited on the page.
5. Renamed it on the page: the doctor's default (`objective_custom_sections`) showed the new title. The page order saved the custom name, and the backend accepted it.
6. Cleaned up: removed the dummy section (the default emptied with it) and reset the page from the menu. The account's page lists are empty again.

Residuals:
- After a move, a section shown only because it has content is saved as hidden (pad-08's rule), so its menu row reads "Hidden. Stays on this visit's page…" though the doctor never hid it. The rule is right; the wording may surprise. Left for the owner's look.
- Objective custom sections come back empty when a saved draft is reopened. ~~Not changed here.~~ Fixed by owner decision 8 (migration 299); see below.


### Objective storage (owner decision 8), 2026-12-06

- Migration `299_prescriptions_objective_custom_sections.sql` adds `prescriptions.objective_custom_sections` (JSONB array, default `[]`), like 177. No RLS change; no existing row is rewritten. **The owner applies it.**
- Why it was needed: before, the text was added to the end of `examination_findings` and the sections came back empty when a draft was reopened. On a visit with a structured exam, the exam text is rebuilt from the structured rows on the next save, so the custom text was **lost**, not only hidden.
- Backend: saved on create and update (`prescription-service.ts`), copied on amend (`prescription-revision-service.ts`), printed as its own titled blocks right after Examination (`prescription-pdf-composer.ts`, `PrescriptionDocument.tsx`). The email text is unchanged: it never included the exam.
- Frontend: `buildRxPayload` sends `objectiveCustomSections` and no longer adds them to `examinationFindings`; `rxFormFieldsFromPrescription` restores them; the send preview prints them after Examination (`useRxCommitActions.ts`, `LetterheadPagePreview.tsx`).
- Replaces obj-13's rule OBJ-D2 ("no new column"). Rows saved before 299 keep their text inside the exam text, as before; nothing is backfilled.
- Not done: the last-visit strip still has no Objective scope (it never had one). The EHR prescription view shows none of the four kinds of custom section (unchanged).

### Section 4, 2026-12-06

- "+ Custom section" in the page's top row, beside Manage sections, when the visit can be edited (`PrescribeNewCustomSection.tsx`). It opens "New custom section goes under" with Subjective (History), Objective (Examination), Assessment (Diagnosis), Plan (Treatment). It opens on the last choice, kept in this browser (Plan the first time). A group that already has 20 custom sections shows "Full".
- Create adds it to that group's own list, so its SOAP tab shows it too. It joins the page at the bottom, the page says "New … section added at the bottom of the page.", and the cursor goes to its title.
- Removing it works as in its SOAP tab (4.3): Subjective asks first with the linked-template warning; Objective, Assessment and Plan remove at once, as they do today. Whether those three should also ask first is a question for the owner; it would change the SOAP tabs too (PP-5).

Tests: `PrescribePane.test.tsx` (6 new: the four groups and the default, creating with the cursor in the title for three groups, the last choice remembered, removing, locked visit); `CustomObjectiveSectionsField.test.tsx` (the storage rules, rewritten from OBJ-D2); two Objective parity tests updated; backend `prescription-pdf-document.test.ts` (1 new) and `299-…-migration.test.ts` (new).
Checks: frontend `tsc` 137 errors (unchanged); backend `tsc` clean. Frontend `components/cockpit/rx` + `lib/cockpit`: the same failures as the last commit. `components/settings`, `components/consultation` and `components/ehr`: the same 10 as the last commit. Two tests failed once in the full run and pass alone (timing). Backend jest: 60 failing tests, as before; nothing mentions the new column. Lint: no errors in changed code (2 older errors in `validation.ts`, untouched lines).

### Browser check 6.2, 2026-12-06 (after migration 299)

Route `/dashboard/appointments/e0d00602-0000-4000-8000-0000000000a1` (dummy patient PAD06 Dummy A, test doctor). The backend was restarted first: the running one was older than the change and refused `objectiveCustomSections` with a 400.
1. On Prescribe, "+ Custom section" opened with Plan (Treatment) chosen. Chose Objective (Examination), pressed Create. The cursor went to the new title and the page announced it.
2. Typed "PAD10 Dummy ROM" and a dummy note. The saved row held it in `objective_custom_sections`; `examination_findings` did not contain it.
3. Reloaded the page: the section came back, on the page and in the SOAP Objective tab.
4. Send preview (closed without sending): a "PAD10 Dummy ROM" block where Examination goes, between History of present illness and Provisional diagnosis. This visit has no exam text.
5. The PDF: not sent or downloaded. Instead the server's own template (`PrescriptionDocument`) was rendered in memory from the saved row through `mapPrescriptionToPdfBody`, and its text read back. Order: Chief complaint, History of present illness, **PAD10 DUMMY ROM / the note**, Provisional diagnosis, Rx, Advice, Follow-up. Matches owner decision 8.
6. Cleaned up: removed the section (the doctor's Objective default emptied with it) and reset the page from the menu. The row's `objective_custom_sections` is `[]`, and the account's page lists are empty again.

Residuals:
- The new section joins the page above any section shown only for its content (here Clinical notes, PA-3), so "added at the bottom of the page" is not exactly true then.
- 4.3: Objective, Assessment and Plan custom sections are removed without asking, as in their SOAP tabs today. Asking first would change the SOAP tabs too (PP-5). Owner question.
- Not checked: a real send to a patient and the downloaded PDF file (not done on purpose).

---

## 🔗 Related Tasks

- [`pad-09`](./task-pad-09-manage-sections.md) — the menu custom sections are listed in
- [`pad-11`](./task-pad-11-phase-2-gate.md) — the gate

---

**Last Updated:** 2026-12-06
