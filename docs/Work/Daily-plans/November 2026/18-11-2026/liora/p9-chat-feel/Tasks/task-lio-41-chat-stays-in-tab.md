# Task lio-41: The chat stays in the tab

## 📋 Task Overview

Today the conversation is state inside `HaloSensePanel`, and `DashboardShell` unmounts the panel when it closes, so closing her loses the chat. Move the conversation into state held by the shell, beside the draft, so it survives closing and moving between pages. Memory only.

**Program / Phase:** liora · Phase 9 (chat feel)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-1
**Batch:** [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md) — CF-1, CF-2
**Execution order:** [`EXECUTION-ORDER-p9-liora-chat-feel.md`](./EXECUTION-ORDER-p9-liora-chat-feel.md)
**Estimated Time:** 3 hours
**Status:** Coded 25 Nov 2026. The chat lives in the shell, in memory only.

**Change Type:**
- [x] **Update existing** — the panel, its hook, and the shell. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `useHaloSensePanel.ts` holds `open` and `draft`, and already drops the draft on a one-patient page. `DashboardShell.tsx` renders `<HaloSensePanel>` only while `haloSense.open` is true. `HaloSensePanel.tsx` holds `turns` (with ids, `state`, `error`, `sentAs`), plus per-turn sets: `keptNotes`, `skippedNotes`, `addedLists`, and `noteEdit`. Since 25 Nov it sends at once, supports edit, Stop, Try again, Ask again, and Copy.
- ❌ **What's missing:** Turns and the per-turn sets outliving the panel, and clearing them at the right moments.
- ⚠️ **Notes:** The ask in flight belongs to the panel. When the panel unmounts mid-answer, abort it and mark that message **Stopped.** in the kept turns. `lib/liora/open-state.ts` remembers open or closed on this browser. It must never hold chat text.

**Scope Guard:**
- Expected files touched: `useHaloSensePanel.ts`, `HaloSensePanel.tsx`, `DashboardShell.tsx`, the Halo Sense tests
- No browser storage and no server call for the chat
- The 25 Nov send behaviour keeps working

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's chat, in memory
- [ ] **RLS verified?** N/A — browser memory only
- [ ] **Any PHI in logs?** No. Nothing is logged or stored
- [ ] **External API or AI call?** N — no new call
- [ ] **Retention / deletion impact?** Y — the chat now lasts until reload, one-patient page, sign-out, New chat, or turning her off

---

## ✅ Task Breakdown

### 1. Where the chat lives
- [ ] 1.1 Turns and the per-turn sets move to state the shell holds for the life of the tab
- [ ] 1.2 The panel reads and updates that state. Its own local state keeps only what is about one view (menu, profile open, edit box)

### 2. What clears it
- [ ] 2.1 A reload clears it, because nothing is stored
- [ ] 2.2 A one-patient page clears it, in the same place the draft is dropped today
- [ ] 2.3 **New chat** and turning her off clear it, as they do now
- [ ] 2.4 Signing out clears it

### 3. Closing mid-answer
- [ ] 3.1 Closing the panel aborts the ask in flight. That message shows **Stopped.** when she is reopened, with **Try again**

### 4. Tests
- [ ] 4.1 Ask, close, reopen: the turns are there
- [ ] 4.2 Move from Social to Settings and back: the turns are there
- [ ] 4.3 A one-patient page empties them
- [ ] 4.4 Nothing from the chat is in `localStorage` or `sessionStorage`
- [ ] 4.5 The existing talk tests still pass

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/useHaloSensePanel.ts`
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ `frontend/components/layout/DashboardShell.tsx`
- ⚠️ `frontend/components/liora/__tests__/`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow how the draft is held today. Do not add a global store library.
- Keep the turn shape the panel already uses.

---

## ✅ Acceptance & Verification Criteria

- [ ] Close and reopen keeps the chat. Reload clears it
- [ ] No chat text in browser storage

---

## 🔗 Related Tasks

- [`task-lio-01-the-panel.md`](../../p1-frame/Tasks/task-lio-01-the-panel.md) — open state and the one-patient rule
- [`task-lio-43-follow-up-buttons.md`](./task-lio-43-follow-up-buttons.md) · [`task-lio-45-scroll-and-width.md`](./task-lio-45-scroll-and-width.md)

---

**Last Updated:** 2026-11-25
**Pattern:** The draft in `useHaloSensePanel.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
