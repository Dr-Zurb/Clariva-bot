# Task lio-50: Phase 10 gate

## 📋 Task Overview

Walk smart ideas on a test doctor and run the eval set. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 10 (smart ideas)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p10-liora-smart-ideas-batch.md`](../plan-p10-liora-smart-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p10-liora-smart-ideas.md`](./EXECUTION-ORDER-p10-liora-smart-ideas.md)
**Estimated Time:** 1.5 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-47` through `lio-49` when this gate starts.
- ❌ **What's missing:** The walk, the eval run, and the record.
- ⚠️ **Notes:** The owner has read the eval output for the title cases.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v3's status
- Remove the walk cards. Restore the test profile if the walk changed it

**Reference Documentation:**
- The batch plan's acceptance gate

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor's profile, asks, and idea cards
- [ ] **RLS verified?** Y — desk and editor still refused on the ask
- [ ] **Any PHI in logs?** No title or question in logs, audit, or console
- [ ] **External API or AI call?** Y — the test doctor's own asks and the eval
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** Walk cards removed

---

## ✅ Task Breakdown

### 1. Walk
- [ ] 1.1 With a specialty set: "i m out of ideas suggest something" gives titles that fit, or one question
- [ ] 1.2 "i need more" gives new titles with no repeat. "in Hindi" gives Hindi titles
- [ ] 1.3 With no specialty: one question, with a link to where it is set
- [ ] 1.4 "Give me 10 ideas" returns 10. **Add quick ideas** still offers 1 to 5
- [ ] 1.5 "How do I connect Instagram?" links Integrations. A dose question gets the clinical line
- [ ] 1.6 Asks left drops by one per answer

### 2. Evals
- [ ] 2.1 `npm run liora:eval` passes on the configured model. Record the totals

### 3. Record
- [ ] 3.1 Remove the walk cards. Restore the test profile
- [ ] 3.2 Mark this task, the batch gate, and the program index with the date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctor only. If a step fails, write it down and stop.

---

## ✅ Acceptance & Verification Criteria

- [ ] The walk and the eval match the gate, or each miss is written down

---

## 🔗 Related Tasks

- [`task-lio-46-phase-9-gate.md`](../../p9-chat-feel/Tasks/task-lio-46-phase-9-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 5 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
