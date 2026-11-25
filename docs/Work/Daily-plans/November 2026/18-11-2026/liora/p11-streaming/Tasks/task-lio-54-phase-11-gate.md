# Task lio-54: Phase 11 gate

## 📋 Task Overview

Walk streaming on the hosted app, not only on a laptop, and run the eval set. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 11 (streaming)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p11-liora-streaming-batch.md`](../plan-p11-liora-streaming-batch.md)
**Execution order:** [`EXECUTION-ORDER-p11-liora-streaming.md`](./EXECUTION-ORDER-p11-liora-streaming.md)
**Estimated Time:** 2 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-51` through `lio-53` when this gate starts.
- ❌ **What's missing:** The deploy check, the walk, and the record.
- ⚠️ **Notes:** The owner has deployed the backend with phases 5 to 11 to Render, with `OPENAI_LIORA_MODEL` and `OPENAI_LIORA_REASONING_EFFORT` set there. A proxy between the browser and Render can hold back a stream. That is what this gate checks.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v3's status
- A test doctor on the hosted app. No real patient

**Reference Documentation:**
- The batch plan's acceptance gate and **Design** section

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor's asks
- [ ] **RLS verified?** Y — desk and editor refused before any event
- [ ] **Any PHI in logs?** No reply text in Render logs, audit, or console
- [ ] **External API or AI call?** Y — the test doctor's asks and the eval
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Walk on Render
- [ ] 1.1 "What should I post this week?": first words within about two seconds, then the rest fills in. Record the time
- [ ] 1.2 On a Making card, "write a hook and caption": arrives whole, with **Check this** as before
- [ ] 1.3 On Settings, "Where do I set my fee?": arrives whole, with the Pricing link
- [ ] 1.4 A coach reply with a link: the link shows after the words, never JSON
- [ ] 1.5 **Stop** mid-reply: words stay, **Stopped.** shows, and Render's log shows the call ended
- [ ] 1.6 A masked question: **Sent as** shows before the reply
- [ ] 1.7 Phone width and a slow connection: still readable, still stoppable
- [ ] 1.8 Desk and editor refused. No words in logs, audit, or console

### 2. Evals
- [ ] 2.1 `npm run liora:eval` passes. Record the totals

### 3. Record
- [ ] 3.1 Mark this task, the batch gate, and the program index with the date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- If streaming works locally but not on Render, write that down and stop. Do not mark the gate.

---

## ✅ Acceptance & Verification Criteria

- [ ] Streaming works on Render, or each miss is written down

---

## 🔗 Related Tasks

- [`task-lio-50-phase-10-gate.md`](../../p10-smart-ideas/Tasks/task-lio-50-phase-10-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 5 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
