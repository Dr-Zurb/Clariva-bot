# Task lio-18: Quick ideas label

## 📋 Task Overview

The Ideas control says what it is. The optional line says what it is. The count stays 1 to 5.

**Program / Phase:** liora · Phase 4 (chat ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p4-liora-chat-ideas-batch.md`](../plan-p4-liora-chat-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p4-liora-chat-ideas.md`](./EXECUTION-ORDER-p4-liora-chat-ideas.md)
**Estimated Time:** 1 hour
**Status:** ✅ **CODED** 21 Nov 2026. Label tests passed. The live walk is `lio-21`.

**Change Type:**
- [x] **Update existing** — the Ideas control. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** **Add with Halo Sense**, a count from 1 to 5, and a box whose only hint is the placeholder (`lio-15`).
- ❌ **What's missing:** A name that says this is the quick path, and a label on the topic line.
- ⚠️ **Notes:** No route change. The chat path is `lio-20`.

**Scope Guard:**
- Expected files touched: the Ideas control and its tests
- Chosen, Making, and Ready get no control
- The count does not grow past 5

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **RLS verified?** N — no new read or write
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The words
- [x] 1.1 The closed control reads **Add quick ideas**
- [x] 1.2 The optional line is labeled **Topic**. Empty still means she uses the profile
- [x] 1.3 The count is still 1 to 5. Generate, Refresh, and Undo behave as they do now

### 2. Tests
- [x] 2.1 A test finds **Add quick ideas** and **Topic**
- [x] 2.2 A test still generates only as many Ideas cards as the count

---

## 📁 Files to Create/Update

- ⚠️ The Ideas control
- ⚠️ Its tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Do not add a second control for the chat. The chat button arrives in `lio-20`.
- Do not log the topic.

---

## ✅ Acceptance & Verification Criteria

- [x] The doctor can tell the quick path from a conversation
- [x] The topic line is no longer only a placeholder

---

## 🔗 Related Tasks

- [`task-lio-15-ideas-column.md`](../../p3-ideas/Tasks/task-lio-15-ideas-column.md) — the control this renames
- [`task-lio-20-add-from-chat.md`](./task-lio-20-add-from-chat.md) — the chat path

---

**Last Updated:** 2026-11-21
**Pattern:** The Ideas control from `lio-15`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
