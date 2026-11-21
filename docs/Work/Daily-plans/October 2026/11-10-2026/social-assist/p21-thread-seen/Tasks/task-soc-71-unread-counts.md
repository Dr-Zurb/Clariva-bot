# Task soc-71: Unread outside the sheet

## 📋 Task Overview

The editor’s card list shows how many new lines each card has, and puts those cards first. The doctor’s Making card on the board shows the same count. The doctor’s Social link shows a dot when any card has unread lines. Counts refresh when the page loads and when the window gets focus.

**Program / Phase:** social-assist · Phase 21 (seen and unread)
**Batch:** [`plan-p21-social-assist-thread-seen-batch.md`](../plan-p21-social-assist-thread-seen-batch.md)
**Execution order:** [`EXECUTION-ORDER-p21-social-assist-thread-seen.md`](./EXECUTION-ORDER-p21-social-assist-thread-seen.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-12. Both card lists return `unread` from one query. The editor’s list shows the count and puts those cards first. A Making card shows the count. The Social link shows a dot. The board and the link refresh on focus. Gate `soc-73` is not walked.

**Change Type:**
- [x] **Update existing** — both card lists, the editor’s home, the board, and the sidebar

**Current State:**
- ✅ **What exists:** `GET /api/v1/editor/cards` returns `{ id, title, hasFile }` for Making cards handed to that login. `EditorHome.tsx` is a plain list, newest first. `GET /api/v1/social/cards` feeds the board. A Making card on the board shows “With” the editor’s name (`SocialBoard.tsx`). The Social link is in `Sidebar.tsx`. The read rows exist (`soc-69`).
- ❌ **What's missing:** An unread count on either list, and anything on screen that shows it.
- ⚠️ **Notes:** Count with one query per list. Not one per card.

**Scope Guard:**
- Expected files touched: `listEditorCards` and `listSocialCards` in `social-card-service.ts`, their tests, `CONTRACTS.md`, `EditorHome.tsx` and the editor home page, `SocialBoard.tsx`, `Sidebar.tsx`, and their tests
- A count is a number. No words from a line on any list
- Live counts outside the sheet are phase 22

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — reads only
- [x] **RLS verified?** Y — the service role reads after the same checks as each list
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The server
- [ ] 1.1 Each card in `GET /api/v1/editor/cards` has `unread`: the doctor’s lines after the editor’s read time
- [ ] 1.2 Each Making card handed to an editor login in `GET /api/v1/social/cards` has `unread`: the editor’s lines after the doctor’s read time. Other cards have 0
- [ ] 1.3 No read row means every line from the other side counts
- [ ] 1.4 One query per list, not one per card
- [ ] 1.5 `CONTRACTS.md` names `unread` on both lists

### 2. The editor
- [ ] 2.1 A card with unread lines shows “2 new”
- [ ] 2.2 Those cards come first, then the rest, newest first as today

### 3. The doctor
- [ ] 3.1 The Making card shows “2 new” next to “With” the editor’s name
- [ ] 3.2 The Social link shows a dot when any card has unread lines
- [ ] 3.3 The board refreshes counts when the window gets focus

### 4. Verification
- [ ] 4.1 A service test counts only the other side’s lines after the read time
- [ ] 4.2 A service test with no read row counts every line from the other side
- [ ] 4.3 A screen test: the editor’s list shows the count and sorts unread first
- [ ] 4.4 A screen test: the board card shows the count, and the sidebar shows the dot

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/social-card-service.ts` — `listEditorCards`, `listSocialCards`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`
- ⚠️ `frontend/components/editor/EditorHome.tsx` and `frontend/app/editor/page.tsx`
- ⚠️ `frontend/components/dashboard/social/SocialBoard.tsx`
- ⚠️ `frontend/components/layout/Sidebar.tsx`
- ⚠️ Their tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-18 and CH-22.
- `unread` is additive. Existing callers keep working.
- Reuse the pill style the board already uses.

---

## ✅ Acceptance & Verification Criteria

- [ ] The editor can tell which card needs them without opening any
- [ ] The doctor can tell from the board that the editor replied

---

## 🔗 Related Tasks

- [`task-soc-69-read-times.md`](./task-soc-69-read-times.md) — the read rows
- [`task-soc-75-in-app-alert.md`](../../p22-thread-alerts/Tasks/task-soc-75-in-app-alert.md) — live alerts outside the sheet

---

**Last Updated:** 2026-11-12
**Pattern:** The existing card lists, with a count
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
