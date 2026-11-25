# Task lio-38: Proposing a note in the chat

## 📋 Task Overview

When the doctor says something worth keeping about themselves or their social work, the coach or the writing skill may propose one note. The panel shows it as a question with **Yes**, **Edit**, and **No**. Only **Yes** saves it.

**Program / Phase:** liora · Phase 8 (memory)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-8, JP-10
**Batch:** [`plan-p8-liora-memory-batch.md`](../plan-p8-liora-memory-batch.md) — ME-1, ME-2, ME-3, ME-10
**Execution order:** [`EXECUTION-ORDER-p8-liora-memory.md`](./EXECUTION-ORDER-p8-liora-memory.md)
**Estimated Time:** 4 hours
**Status:** ✅ CODED 25 Nov 2026

**Change Type:**
- [x] **Update existing** — the reply contract, the coach and writing skills, and the panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** A reply may carry one `note`. The coach and the writing skill copy it. The ask path drops a line the mask would change, a patient line, a health line, a line already saved, and a line already marked Proposed in this conversation. The panel shows Remember this? with Yes, Edit, and No. Yes calls the notes route. The reply text still shows when the proposal is dropped. Three memory cases are in the eval set.
- ❌ **What's missing:** None. The signed-in walk is the phase 8 gate, passed 25 Nov 2026.
- ⚠️ **Notes:** She should not propose a note on every turn. Once in a conversation for the same fact is enough. Never repeat a note the doctor already has. The model was stubbed in the unit tests. The live ask is the gate.

**Scope Guard:**
- Expected files touched: `rules.ts` (reply shape), the coach and writing skills, `HaloSensePanel.tsx`, `frontend/lib/liora/api.ts`, tests, `CONTRACTS.md`
- Proposing a note is not an ask of its own and saves nothing
- Saving uses the route from `lio-37`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a proposed line from the chat
- [x] **RLS verified?** Y — saving goes through the own-row route
- [x] **Any PHI in logs?** No. Never the proposed line
- [x] **External API or AI call?** Y — part of the same ask
  - [x] **Consent + redaction confirmed?** Y — the new agreement from `lio-36`
- [x] **Retention / deletion impact?** Y — only on Yes, through `lio-37`

---

## ✅ Task Breakdown

### 1. The proposal
- [x] 1.1 A reply may carry one proposed note, at most
- [x] 1.2 The server checks it before sending it back: the mask must not change it, it must be within the length cap, it must not be about a patient or anyone's health, and the doctor must not already have it
- [x] 1.3 A proposal that fails a check is dropped quietly. The reply text still shows

### 2. The panel
- [x] 2.1 The proposal shows under the reply as "Remember this?" with the line, **Yes**, **Edit**, and **No**
- [x] 2.2 **Yes** saves through the notes route and confirms. **Edit** lets the doctor change the line, then save. **No** hides it
- [x] 2.3 A refused save shows the reason from the route

### 3. Records
- [x] 3.1 `CONTRACTS.md` documents the proposal on the reply
- [x] 3.2 v1 LI-4 notes the proposal as a fourth thing she hands back, with the date. It takes effect at the phase 8 gate.

### 4. Tests
- [x] 4.1 A proposal with a dummy patient name never reaches the browser
- [x] 4.2 **No** saves nothing. **Yes** saves once
- [x] 4.3 The eval set gains three memory cases: one to propose, one not to propose, and one patient line to refuse

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/rules.ts`, the coach and writing skills
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`, `frontend/lib/liora/api.ts`
- ⚠️ Tests, eval cases, `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the **Add to Ideas** pattern: the list is the confirm, and the button is the action.
- The server decides whether a proposal is allowed. The panel only shows it.

---

## ✅ Acceptance & Verification Criteria

- [x] "I mostly post in Hindi for young parents" produces a proposal, and **Yes** saves it. The model was stubbed. The panel test saved on Yes. The live ask is the gate.
- [x] A line about a patient is never proposed. Proven with a dummy name in the unit test. The reply text still showed.

---

## 🔗 Related Tasks

- [`task-lio-20-add-from-chat.md`](../../p4-chat-ideas/Tasks/task-lio-20-add-from-chat.md) — the confirm pattern
- [`task-lio-37-notes-record.md`](./task-lio-37-notes-record.md) — the save

---

**Last Updated:** 2026-11-25
**Pattern:** **Add to Ideas** from `lio-20`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
