# Task lio-25: The panel's starter line

## 📋 Task Overview

On the Social board, an empty Halo Sense panel opens with one line about the board and three suggestions the doctor can tap. It is built in the browser from the board already on screen. No model call and no count.

**Program / Phase:** liora · Phase 5 (coach)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md)
**Batch:** [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md) — CO-7
**Execution order:** [`EXECUTION-ORDER-p5-liora-coach.md`](./EXECUTION-ORDER-p5-liora-coach.md)
**Estimated Time:** 2 hours
**Status:** ✅ **CODED** 24 Nov 2026. Panel tests passed. Opening the panel does not call the model. A tapped suggestion is an ordinary ask.

**Change Type:**
- [x] **Update existing** — the panel's empty state. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `HaloSensePanel.tsx` shows turns and a text box. The Social board registers the Ideas titles and an add function through the idea bridge (`idea-page.tsx`, `SocialBoard.tsx`).
- ❌ **What's missing:** A starter line and tap-to-ask suggestions on the Social board.
- ⚠️ **Notes:** A tapped suggestion is an ordinary ask. It counts like any other.

**Scope Guard:**
- Expected files touched: `HaloSensePanel.tsx`, the idea bridge, the Social board's bridge registration, panel tests
- Other pages keep today's empty state
- No new route

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — column counts already on screen
- [ ] **RLS verified?** N/A — browser only, the doctor's own board
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — nothing is sent until the doctor taps or types
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The line
- [ ] 1.1 One sentence from the counts, for example how many cards wait in Making. An empty board gets a line about starting
- [ ] 1.2 It reads as Halo Sense speaking, in the panel's own style

### 2. The suggestions
- [ ] 2.1 Three short asks that fit the board, such as finishing a Making card, ideas for this week, or how often to post
- [ ] 2.2 Tapping one sends it as the doctor's message
- [ ] 2.3 They disappear once the conversation starts

### 3. Quality
- [ ] 3.1 Keyboard reachable, with visible focus. Works at phone width
- [ ] 3.2 A panel test covers an empty board and a busy board

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ `frontend/components/liora/idea-page.tsx` (the bridge carries counts)
- ⚠️ `frontend/components/dashboard/social/SocialBoard.tsx` (registers counts)
- ⚠️ Panel tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the frontend standards for copy, focus, and contrast.
- No model call on open. The doctor's first tap or message is the first ask.

---

## ✅ Acceptance & Verification Criteria

- [ ] Opening the panel on the Social board does not change asks left
- [ ] Tapping a suggestion gets a coach answer after `lio-23`

---

## 🔗 Related Tasks

- [`task-lio-23-coach-skill.md`](./task-lio-23-coach-skill.md) — answers the tapped suggestion
- [`task-lio-20-add-from-chat.md`](../../p4-chat-ideas/Tasks/task-lio-20-add-from-chat.md) — the bridge this extends

---

**Last Updated:** 2026-11-24
**Pattern:** The idea bridge from `lio-20`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
