# Task lio-15: Add with Halo Sense

## 📋 Task Overview

Ideas gets a control that asks how many titles, then adds that many cards to the column. The doctor can refresh one and undo the ones they have not opened.

**Program / Phase:** liora · Phase 3 (ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p3-liora-ideas-batch.md`](../plan-p3-liora-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p3-liora-ideas.md`](./EXECUTION-ORDER-p3-liora-ideas.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 20 Nov 2026. Column tests passed. The live walk is `lio-17`.

**Change Type:**
- [x] **Update existing** — the Ideas column. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** **Add to Ideas** asks for one title and creates a card in Ideas. The title route (`lio-14`). Card update and delete already exist.
- ❌ **What's missing:** The counted add, the stack, Refresh, and Undo.
- ⚠️ **Notes:** The stack lives in the browser for this sitting. No new field on the card.

**Scope Guard:**
- Expected files touched: the Social board column, its client calls, and the column tests
- Chosen, Making, and Ready get no control
- No backend change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — new Ideas cards, through the existing card routes
- [ ] **RLS verified?** Y — those routes already limit a doctor to their own cards
- [ ] **Any PHI in logs?** No. Titles and the steer are not logged
- [ ] **External API or AI call?** Y — through `lio-14` only
  - [ ] **Consent + redaction confirmed?** Y — `lio-14`
- [ ] **Retention / deletion impact?** Y — Undo deletes untouched cards from this sitting

---

## ✅ Task Breakdown

### 1. The control
- [ ] 1.1 **Add with Halo Sense** sits beside **Add to Ideas**, on Ideas only
- [ ] 1.2 The doctor picks 1 to 5, and may type one short steer line, before Generate
- [ ] 1.3 Generate asks `lio-14` with the count, the steer, and the titles already in Ideas. It then creates that many title-only cards with the existing add path

### 2. The stack
- [ ] 2.1 The new cards sit together at the top of Ideas until the doctor opens one, types in its note, or drags it
- [ ] 2.2 Refresh asks for one new title and updates that card in place. The others stay
- [ ] 2.3 Undo deletes only the cards from this batch that are still in the stack
- [ ] 2.4 A reload leaves the titles in Ideas and clears the stack. Refresh and Undo are gone

### 3. Checks
- [ ] 3.1 Tests cover generate, refresh one, undo the rest, and a card that left the stack
- [ ] 3.2 Chosen gains no card from Generate

---

## 📁 Files to Create/Update

- ⚠️ The Social board Ideas column and its tests
- ⚠️ The social card client calls used to add, update, and delete

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The visible label is **Add with Halo Sense**.
- Cards are created, updated, and deleted through the existing social card routes. The title route only returns titles.
- Do not log the titles or the steer.

---

## ✅ Acceptance & Verification Criteria

- [x] Generate adds only Ideas cards, and only as many as the doctor picked
- [x] Refresh and Undo affect only untouched cards from this sitting

---

## 🔗 Related Tasks

- [`task-lio-14-idea-titles.md`](./task-lio-14-idea-titles.md) — the titles
- [`task-lio-16-idea-note.md`](./task-lio-16-idea-note.md) — the note after a card is opened

---

**Last Updated:** 2026-11-20
**Pattern:** **Add to Ideas** on the Social board.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
