# Task lio-45: Scrolling and a wider panel

## 📋 Task Overview

The chat jumps to the bottom on every change, even while the doctor is reading higher up. Follow new messages only when the doctor is at the bottom, and offer **Jump to latest** otherwise. On laptops, let the panel widen.

**Program / Phase:** liora · Phase 9 (chat feel)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-5
**Batch:** [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md) — CF-6, CF-7
**Execution order:** [`EXECUTION-ORDER-p9-liora-chat-feel.md`](./EXECUTION-ORDER-p9-liora-chat-feel.md)
**Estimated Time:** 2 hours
**Status:** Coded 25 Nov 2026. Follow pauses when scrolled up. Width is a separate browser key.

**Change Type:**
- [x] **Update existing** — the panel and the open-state helper. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** An effect in `HaloSensePanel.tsx` sets the thread's `scrollTop` to its full height whenever turns, sending, or failure change. The panel is `md:w-96` beside the page, and `fixed inset-0` full screen on phones. `lib/liora/open-state.ts` remembers open or closed under one browser key.
- ❌ **What's missing:** Pausing the follow, **Jump to latest**, and a wider option.
- ⚠️ **Notes:** In phase 11 the reply text grows while it streams. The follow rule here must handle a growing last message, not only new turns.

**Scope Guard:**
- Expected files touched: `HaloSensePanel.tsx`, `lib/liora/open-state.ts`, tests
- The width key holds only the width choice. Never chat text

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — a width preference
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N — one browser preference

---

## ✅ Task Breakdown

### 1. Following
- [ ] 1.1 At the bottom (within about one line), new content keeps the view at the bottom
- [ ] 1.2 Scrolled higher, the view stays where it is
- [ ] 1.3 Sending a message always goes to the bottom

### 2. Jump to latest
- [ ] 2.1 A small button shows above the box when the doctor is not at the bottom
- [ ] 2.2 It scrolls to the bottom and hides. Keyboard reachable

### 3. Width
- [ ] 3.1 At `lg` and wider, a header button switches between the current width and a wider one. Its label says which
- [ ] 3.2 The choice is remembered on this browser. Reading or writing the key never throws
- [ ] 3.3 On narrower screens there is no button, and the layout is unchanged

### 4. Tests
- [ ] 4.1 Scrolled up, a new reply does not move the view, and **Jump to latest** shows
- [ ] 4.2 The width choice survives a remount
- [ ] 4.3 Storage holds no chat text

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ `frontend/lib/liora/open-state.ts`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Wrap every storage read and write in a guard, as `open-state.ts` does.

---

## ✅ Acceptance & Verification Criteria

- [ ] Reading higher up is never interrupted. The wide choice persists on a laptop

---

## 🔗 Related Tasks

- [`task-lio-53-panel-stream.md`](../../p11-streaming/Tasks/task-lio-53-panel-stream.md) — relies on the follow rule

---

**Last Updated:** 2026-11-25
**Pattern:** `lib/liora/open-state.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
