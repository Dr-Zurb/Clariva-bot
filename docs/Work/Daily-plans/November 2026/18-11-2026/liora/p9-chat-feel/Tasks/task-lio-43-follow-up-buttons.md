# Task lio-43: Follow-up buttons

## 📋 Task Overview

Under the latest reply, show up to three short buttons for the obvious next ask, so the doctor taps instead of typing. The wording is fixed by reply kind and built in the browser.

**Program / Phase:** liora · Phase 9 (chat feel)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-3
**Batch:** [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md) — CF-4
**Execution order:** [`EXECUTION-ORDER-p9-liora-chat-feel.md`](./EXECUTION-ORDER-p9-liora-chat-feel.md)
**Estimated Time:** 2 hours
**Status:** Coded 25 Nov 2026. Wording is the CF-4 draft. The owner reads it before `lio-46`.

**Change Type:**
- [x] **Update existing** — the panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The empty panel shows starter buttons (`startersFor`, `social-starter.ts`) that call `send(question)`. Since 25 Nov, the latest reply shows **Copy reply** and **Ask again**.
- ❌ **What's missing:** Buttons after a reply.
- ⚠️ **Notes:** Each tap is an ordinary ask and counts. The wording in CF-4 is a first draft. The owner reads it before the gate.

**Scope Guard:**
- Expected files touched: `HaloSensePanel.tsx`, a small wording file beside `social-starter.ts`, tests
- No model call to make the buttons. No backend change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — only when tapped, as an ordinary ask
  - [ ] **Consent + redaction confirmed?** Y — the same ask path
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Which buttons
- [ ] 1.1 Titles: **More like these**, **In Hindi**, **Shorter titles**
- [ ] 1.2 Draft: **Shorter**, **In Hinglish**, **Another version**
- [ ] 1.3 Coach text, link, refusals, and app help: none in this phase

### 2. When they show
- [ ] 2.1 Only under the latest reply
- [ ] 2.2 Hidden while an answer is in flight, while editing, and when no asks are left

### 3. Behaviour
- [ ] 3.1 A tap sends the button's words as the doctor's message, exactly like typing them
- [ ] 3.2 Keyboard reachable, visible focus, wraps at phone width

### 4. Tests
- [ ] 4.1 After a title reply, three buttons show. Tapping one sends that text
- [ ] 4.2 An older reply shows no buttons. A refusal shows none

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ A wording file beside `frontend/components/liora/social-starter.ts`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Same look as the starter buttons, smaller.

---

## ✅ Acceptance & Verification Criteria

- [ ] **More like these** under a title list sends that ask

---

## 🔗 Related Tasks

- [`task-lio-48-more-continues.md`](../../p10-smart-ideas/Tasks/task-lio-48-more-continues.md) — makes **More like these** continue the list

---

**Last Updated:** 2026-11-25
**Pattern:** The starter buttons from `lio-25`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
