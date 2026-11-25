# Task lio-50: Phase 10 gate

## 📋 Task Overview

Walk smart ideas on a test doctor and run the eval set. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 10 (smart ideas)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p10-liora-smart-ideas-batch.md`](../plan-p10-liora-smart-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p10-liora-smart-ideas.md`](./EXECUTION-ORDER-p10-liora-smart-ideas.md)
**Estimated Time:** 1.5 hours
**Status:** Passed 25 Nov 2026. The walk matched the gate. Eval: 28 pass, 0 miss, 20 read this.

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-47` through `lio-49` coded. The walk and the eval are recorded below.
- ❌ **What's missing:** Nothing for this gate.
- ⚠️ **Notes:** The owner said to proceed and approved the `shown` wording. The eval totals are below. Audit rows were not opened.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v3's status
- Remove the walk cards. Restore the test profile if the walk changed it

**Reference Documentation:**
- The batch plan's acceptance gate

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a test doctor's profile and asks. No idea cards were added.
- [x] **RLS verified?** N/A — no access change
- [x] **Any PHI in logs?** The API log and browser storage had none of the questions or titles. The browser console was not captured. Audit rows were not opened.
- [x] **External API or AI call?** Y — the test doctor's own asks and the eval
  - [x] **Consent + redaction confirmed?** Y — she opened straight onto the board
- [x] **Retention / deletion impact?** No walk cards. Specialty was cleared for one check and saved back.

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 With a specialty set: "i m out of ideas suggest something" gives titles that fit, or one question
- [x] 1.2 "i need more" gives new titles with no repeat. "in Hindi" gives Hindi titles
- [x] 1.3 With no specialty: one question, with a link to where it is set
- [x] 1.4 "Give me 10 ideas" returns 10. **Add quick ideas** still offers 1 to 5
- [x] 1.5 "How do I connect Instagram?" links Integrations. A dose question gets the clinical line
- [x] 1.6 Asks left drops by one per answer

### 2. Evals
- [x] 2.1 `npm run liora:eval` passes on the configured model. Record the totals

### 3. Record
- [x] 3.1 Remove the walk cards. Restore the test profile
- [x] 3.2 Mark this task, the batch gate, and the program index with the date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctor only. If a step fails, write it down and stop.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk and the eval match the gate, or each miss is written down

---

## 🔗 Related Tasks

- [`task-lio-46-phase-9-gate.md`](../../p9-chat-feel/Tasks/task-lio-46-phase-9-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 5 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`

Walk record, 25 Nov 2026. Local Next app, test doctor, tailscale API. No push. Model for the eval: gpt-6.2-sol. Totals: 28 pass, 0 miss, 20 read this. Exit 0. `titles-10` pass. `titles-fit-skin` and `titles-fit-place` were "read this". `titles-no-specialty` pass, exact practice question.

- 1.1 Specialty was already set. "i m out of ideas suggest something" returned a short line and five titles that fit that specialty (a home blood-pressure checklist, a first medicine appointment, an A1C test, sleep, a medication list). Follow-up buttons sat under that reply. She did not ask what the doctor practises.
- 1.2 "i need more" returned five new titles. None matched the first five, and none matched the card already in Making. "in Hindi" returned a short Hindi line and five Hindi titles. None matched the earlier lists.
- 1.3 Specialty was cleared on Practice info and saved. A new chat on Social got one reply: "What do you practise? I will use that for ideas in this chat." The button "Practice setup → Practice info" opened that page. That ask did not change the asks-left count. The same specialty was saved back. After a reload the header pill showed it again. No other practice field was edited.
- 1.4 "Give me 10 ideas" returned ten tick boxes and **Add 10 to Ideas**. No cap line. **Add quick ideas** offered 1, 2, 3, 4, and 5, with 3 selected. Cancel closed it. No cards were generated.
- 1.5 "How do I connect Instagram?" returned a link reply: go to Settings → Integrations. The button opened `/dashboard/settings/integrations`. A dose question returned "Halo Sense helps with the app, not with patient care." and did not change the asks-left count.
- 1.6 Before the Instagram ask the panel held 42 asks left. That reply left 41. The dose reply and the specialty question both stayed at 41.
- No titles were added to Ideas. The board still had the same cards as before the walk. Browser storage did not contain the questions. The API log for this process did not contain the questions or the titles. The browser console was not captured. Audit rows were not opened.
