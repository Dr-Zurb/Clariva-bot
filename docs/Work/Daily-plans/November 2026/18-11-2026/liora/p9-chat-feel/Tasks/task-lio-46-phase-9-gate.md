# Task lio-46: Phase 9 gate

## 📋 Task Overview

Walk the chat feel on a test doctor in the browser. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 9 (chat feel)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md)
**Execution order:** [`EXECUTION-ORDER-p9-liora-chat-feel.md`](./EXECUTION-ORDER-p9-liora-chat-feel.md)
**Estimated Time:** 1.5 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-41` through `lio-45` when this gate starts.
- ❌ **What's missing:** The walk and the record.
- ⚠️ **Notes:** The owner has read the follow-up wording.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v3's status
- Remove any idea cards the walk creates

**Reference Documentation:**
- The batch plan's acceptance gate
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor's asks and idea cards
- [ ] **RLS verified?** N/A — no access change
- [ ] **Any PHI in logs?** No chat text in the console or browser storage
- [ ] **External API or AI call?** Y — the test doctor's own asks
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** Walk cards are removed

---

## ✅ Task Breakdown

### 1. Walk
- [ ] 1.1 Ask on Social, close, reopen: the chat is there. Go to Settings and back: still there. Reload: gone
- [ ] 1.2 Start a chat, open a patient, come back, open her: the chat is gone
- [ ] 1.3 Ask for a numbered list with bold. It renders as a list and bold
- [ ] 1.4 Ask for 5 ideas. Three follow-up buttons show. Untick two, add three. Three cards appear
- [ ] 1.5 Tap **More like these**. It sends that ask
- [ ] 1.6 Scroll up while she answers. The view stays. **Jump to latest** works
- [ ] 1.7 Widen on a laptop, reload: still wide. Phone width: full screen, no widen button
- [ ] 1.8 The 25 Nov behaviour still holds: instant message, edit, Stop, Try again, Ask again, Copy
- [ ] 1.9 Browser storage and the console hold no chat text

### 2. Record
- [ ] 2.1 Remove the walk cards
- [ ] 2.2 Mark this task, the batch gate, and the program index with the walk date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctor only. If a step fails, write it down and stop.

---

## ✅ Acceptance & Verification Criteria

- [ ] The walk matches the batch gate, or each miss is written down

---

## 🔗 Related Tasks

- [`task-lio-40-phase-8-gate.md`](../../p8-memory/Tasks/task-lio-40-phase-8-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 5 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
