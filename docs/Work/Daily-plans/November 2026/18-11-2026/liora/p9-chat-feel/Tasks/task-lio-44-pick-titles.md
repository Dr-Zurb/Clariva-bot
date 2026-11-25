# Task lio-44: Pick which titles to add

## 📋 Task Overview

A title list is all or nothing today. Show each title with a tick box, all ticked, so the doctor can drop the ones they do not want before pressing Add.

**Program / Phase:** liora · Phase 9 (chat feel)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-4
**Batch:** [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md) — CF-5
**Execution order:** [`EXECUTION-ORDER-p9-liora-chat-feel.md`](./EXECUTION-ORDER-p9-liora-chat-feel.md)
**Estimated Time:** 2 hours
**Status:** Coded 25 Nov 2026. Tick boxes, all ticked. Add sends only the ticked titles.

**Change Type:**
- [x] **Update existing** — the titles block in the panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** A titles reply carries `reply.titles` and a `text` built by `ideaTitleReplyText` (numbered lines, with a "Here are N titles. Ask again for the rest." line when capped). The panel shows that `text`, then one **Add to Ideas** button that passes every title to `onAddIdeas`, then shows **Added**. Added state is per turn id.
- ❌ **What's missing:** Choosing titles.
- ⚠️ **Notes:** Keep the capped line when present. **Copy reply** still copies the text.

**Scope Guard:**
- Expected files touched: `HaloSensePanel.tsx`, tests
- `onAddIdeas` and the card add are unchanged. No backend change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [Plan p4](../../p4-chat-ideas/plan-p4-liora-chat-ideas-batch.md) — CH-3: the list is the confirm

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — titles the doctor adds to their own board
- [ ] **RLS verified?** Y — unchanged card add
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The list
- [ ] 1.1 Render from `reply.titles`: one labelled tick box per title, all ticked
- [ ] 1.2 The capped line shows above the list when the reply was capped

### 2. The button
- [ ] 2.1 It reads **Add N to Ideas**, with the ticked count. Off at zero
- [ ] 2.2 It passes only the ticked titles to `onAddIdeas`
- [ ] 2.3 After adding, the tick boxes lock and the added titles are marked

### 3. Tests
- [ ] 3.1 Untick two of five: `onAddIdeas` gets three titles, in order
- [ ] 3.2 Zero ticked: the button is off
- [ ] 3.3 Keyboard: Space ticks and unticks, focus is visible

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Use the existing checkbox component in `components/ui` if there is one.

---

## ✅ Acceptance & Verification Criteria

- [ ] Three of five titles can be added, and only those three become cards

---

## 🔗 Related Tasks

- [`task-lio-20-add-from-chat.md`](../../p4-chat-ideas/Tasks/task-lio-20-add-from-chat.md) — the add this narrows

---

**Last Updated:** 2026-11-25
**Pattern:** **Add to Ideas** from `lio-20`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
