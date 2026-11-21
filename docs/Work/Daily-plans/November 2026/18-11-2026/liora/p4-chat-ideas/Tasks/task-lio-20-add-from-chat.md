# Task lio-20: Add to Ideas from the chat

## 📋 Task Overview

On the Social board the doctor can talk, then ask for titles. The list appears in the chat. **Add to Ideas** creates those cards. Any other question still gets app help.

**Program / Phase:** liora · Phase 4 (chat ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p4-liora-chat-ideas-batch.md`](../plan-p4-liora-chat-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p4-liora-chat-ideas.md`](./EXECUTION-ORDER-p4-liora-chat-ideas.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 21 Nov 2026. Chat add tests passed. The live walk is `lio-21`.

**Change Type:**
- [x] **Update existing** — the panel on the Social board, and the ask path that chooses app help. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** App help on the Social board (`lio-06`). The title route (`lio-19`). The Ideas stack (`lio-15`). The open-idea note (`lio-16`).
- ❌ **What's missing:** A title list inside the chat, and a button that turns that list into Ideas cards.
- ⚠️ **Notes:** The server decides which questions are title requests. The panel does not keep a phrase list.

**Scope Guard:**
- Expected files touched: the ask path, the panel, the Ideas stack wiring, and tests
- An open idea sheet still drafts the note. This task does not add titles from inside a sheet
- App help's instructions are not rewritten

**Reference Documentation:**
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)
- [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md) — the Halo Sense skill
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — new Ideas cards, through the existing card add
- [x] **RLS verified?** Y — those routes already limit a doctor to their own cards
- [x] **Any PHI in logs?** No. Titles and chat lines are not logged
- [x] **External API or AI call?** Y — one list is one ask, through `lio-19`
  - [x] **Consent + redaction confirmed?** Y — `lio-19`
- [x] **Retention / deletion impact?** N — the chat is still not saved. The cards are normal idea cards

---

## ✅ Task Breakdown

### 1. Which answer
- [x] 1.1 On the Social board, a question that asks her to suggest post titles gets the title list
- [x] 1.2 A question about the app, including where Ideas is, still gets app help. That ask does not receive the profile
- [x] 1.3 An open idea sheet still uses the note draft. The title list waits until the sheet is closed

### 2. The button
- [x] 2.1 The list is shown in the chat. **Add to Ideas** creates one card per title, in Ideas only
- [x] 2.2 She does not create the cards. Leaving the button unpressed adds nothing
- [x] 2.3 The new cards join the sitting stack. Refresh and Undo follow phase 3
- [x] 2.4 Chosen, Making, and Ready gain no card from this button

### 3. Tests
- [x] 3.1 A title question returns a list and does not create a card until **Add to Ideas**
- [x] 3.2 An app question on the Social board still gets app help
- [x] 3.3 Adding the list creates that many Ideas cards, and Undo removes the ones still in the stack

---

## 📁 Files to Create/Update

- ⚠️ The ask path that chooses app help on the Social board
- ⚠️ The Halo Sense panel
- ⚠️ The Ideas stack wiring
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Do not edit `rules.ts` to name the title skill. Do not replace app help on the content page kind.
- Creating the cards is not an ask. The list already was.
- Do not log the titles.

---

## ✅ Acceptance & Verification Criteria

- [x] The doctor can discuss, see the titles, and add that set to Ideas
- [x] The Social board still answers an app question

---

## 🔗 Related Tasks

- [`task-lio-19-chat-title-list.md`](./task-lio-19-chat-title-list.md) — the list
- [`task-lio-18-quick-ideas-label.md`](./task-lio-18-quick-ideas-label.md) — the quick path, unchanged in count
- [`task-lio-06-app-help-skill.md`](../../p1-frame/Tasks/task-lio-06-app-help-skill.md) — app help this must not replace

---

**Last Updated:** 2026-11-21
**Pattern:** The panel from `lio-07`. The stack from `lio-15`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
