# Task pad-06: Phase 1 gate

## 📋 Task Overview

Walk every Phase 1 acceptance item in the browser with a test doctor and a dummy patient. Prove that the same visit written in either mode is saved and printed the same. Confirm SOAP mode is untouched.

**Program / Phase:** prescribe-pad · Phase 1 (tab)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md)
**Batch:** [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./EXECUTION-ORDER-p1-prescribe-pad-tab.md)
**Estimated Time:** 3 hours
**Status:** 🟡 **WALKED** — 6 Dec 2026. All flows pass. The owner's own look (and one real video call outside the Browser pane) is what is left.

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `pad-01`…`pad-05` merged, and the migration applied by the owner.
- ❌ **What's missing:** The walk and the comparison between the two modes.
- ⚠️ **Notes:** Two dummy patients are needed so the same entries can be written once in each mode.

**Scope Guard:**
- A test doctor and dummy patients only
- No new feature. A gap that is not a small fix becomes a task.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Dummy data only
- [ ] **Any PHI in logs?** Check the server and browser logs during the walk: no name, no phone, no visit text
- [ ] **External API or AI call?** N — nothing new. The test consult in 2.4 uses the call provider as today.
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Walk the batch plan's acceptance gate
- [ ] 1.1 Each item in [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md), in order
- [x] 1.2 For each: the route, what was done, what happened, pass or fail

### 2. The flows that matter
- [x] 2.1 A visit written from empty to sent, entirely on the Prescribe page
- [x] 2.2 A visit started in SOAP, continued in Prescribe, and finished in SOAP
- [x] 2.3 Reload in the middle of a visit in Prescribe mode: the draft is there
- [x] 2.4 A test voice or video consult with the page beside it: switch mode, the call keeps running
- [x] 2.5 Back to the appointment list and into the visit again: the mode and the layout are kept
- [x] 2.6 A narrow window: the page opens and a visit can be written (PT-9)

### 3. The same visit in both modes
- [x] 3.1 Write the same entries for two dummy patients, one in each mode
- [x] 3.2 The two saved visits match field for field
- [x] 3.3 The two prescription PDFs match

### 4. SOAP is untouched
- [x] 4.1 In SOAP mode, walk one visit and compare with how it behaved before this phase
- [x] 4.2 The tests for the four tabs, the visit form, the layouts, and the top row pass; none was edited except where `pad-05` 7.4 says so

### 5. Checks and status
- [x] 5.1 Frontend `tsc --noEmit` and lint against the recorded baseline; backend doctor settings tests
- [x] 5.2 Report exactly what ran and what is left over
- [x] 5.3 Update the status lines in the program README, the batch plan, and the product plan

---

## ✅ Acceptance & Verification Criteria

- [ ] Every item in the batch plan's acceptance gate is marked pass, with what was seen
- [ ] The two saved visits and the two PDFs in section 3 match
- [ ] Anything that failed is fixed and re-walked, or written up as a task with the owner's agreement

---

## 📝 Notes

**Browser walk — 6 Dec 2026** (built-in browser, `localhost:3000`, the owner's dev doctor account, which already holds earlier demo seeds).

Setup:
- Dummy patients "PAD06 Dummy A" and "PAD06 Dummy B" (fictional 555 phones, no email) and three visits today: A in clinic, B in clinic, A video. They were seeded with a throwaway script in the pattern of `backend/scripts/apply-plus5-dummy-2026-08-13.ts`. WhatsApp sending is off in dev.
- Migration `297` confirmed applied. The running backend was stale: nodemon had stopped reloading since 17:05, so the first mode save came back 400 "Unrecognized key". The backend was restarted (`npm run dev` in a Terminal tab) and Retry then saved.

| Flow | Route | Done | Seen | Result |
|---|---|---|---|---|
| 2.2 SOAP → Prescribe → SOAP | `/dashboard/appointments/…a1` | SOAP: added Fever and paracetamol 500 mg TDS 3 days, typed a clinical note and switched to Prescribe **without leaving the field**. Prescribe: added a diagnosis, Plenty of fluids, follow-up 3 days. Switched to SOAP and sent. | Everything carried both ways. The unfinished note arrived. Clinical notes showed on the page below the eleven (PP-13). The preview and send were complete. | Pass |
| 2.1 Empty → sent on the page | `…b1` | Switched to Prescribe on an empty visit. Same entries, all on the page. Done → Send & finish. | Completed. | Pass |
| 2.3 Reload mid-visit | `…a1` | Reloaded in Prescribe mode. | Opened in Prescribe (read from the account), on the same layout, with the draft intact. | Pass |
| 2.4 Switch during a video consult | `…a2` | Started the video consult, tagged the Consult elements, switched SOAP → Prescribe → SOAP. | The same elements were kept both ways (not rebuilt), moved into the new layout's Consult slot. **The Browser pane blocks camera and mic, so the call itself showed "Permission denied"**: audio and video continuity is not proven here. | Pass by element identity; one real call outside the pane is left for the owner |
| 2.5 Back to the list and in again | `…a1` → `…b1` → `…a2` | Moved between visits. | The mode followed the account, and each mode kept its own layout across visits. | Pass |
| 2.6 Narrow window | 375 × 812 | Switched to Prescribe. | The switch sits at the top of the safety dock. The page drew with all 11 sections filled and no sideways scroll. | Pass |
| 3.2 Saved visits match | DB | Compared A's and B's `prescriptions` rows (49 fields) and medicine rows. | Different only in generated row ids inside `complaints` and `diagnoses_json`, plus the private clinical note, which only A has. The medicine rows are identical. | Pass |
| 3.3 PDFs match | Send preview | Compared the two previews. | The same lines in the same order; only the name and phone differ. | Pass |

Layouts and the switch:
- Prescribe first open: Prescribe only.
- The Layouts menu showed only "Consult + Prescribe ⌘⇧1" and "Prescribe only ⌘⇧2", with no saved layouts.
- ⌘⇧3 did nothing in Prescribe. ⌘⇧2 applied Notes in SOAP, as before.
- SOAP kept Subjective + Plan, and Prescribe kept Consult + Prescribe, across switches and visits.
- The failed-save message and Retry worked (seen for real while the backend was stale).

Fixed during the walk:
- The browser named the two radios by their tooltips ("Write the visit on one page"). They now carry `aria-label` "Prescribe" / "SOAP". Tests re-run: 26 of 26 pass.

Observed, not changed:
- A section's fold is the doctor's own saved fold, shared with its SOAP tab. This doctor had saved Vitals, Examination, Diagnoses, Advice and Follow-up as folded, so they open folded on the page too. A doctor with no saved folds gets the defaults. Revisit with the owner if the page should open every section regardless (pad-04 4.3).
- A completed visit stays editable in both modes. That is existing behaviour, the same in SOAP.

Found outside this program (not fixed):
- **Doctor "Add patient" (`/dashboard/patients-v2`) cannot create a patient.** The backend now requires gender, guardian name and guardian relation (`createFrontDeskPatientBodySchema`), but the dialog sends none of the guardian fields and labels Gender "optional". It shows raw validation messages.
- The backend nodemon in the owner's terminal had stopped reloading. The backend now runs from the Claude Terminal tab "backend dev".

Checks (5.1):
- Frontend `tsc` 137 (baseline); lint clean on the touched files.
- Backend doctor settings tests 43 of 43 pass.
- The wider frontend run had the same 43 pre-existing failures.

Left: the owner's look in the browser, and one real video call outside the Browser pane (2.4 audio and video).

---

## 🔗 Related Tasks

- [`pad-11`](../../p2-arrange/Tasks/task-pad-11-phase-2-gate.md) — the next gate

---

**Last Updated:** 2026-12-06
