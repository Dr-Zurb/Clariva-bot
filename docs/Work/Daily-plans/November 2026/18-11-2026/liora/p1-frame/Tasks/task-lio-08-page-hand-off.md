# Task lio-08: What a page can hand her

## 📋 Task Overview

A page can tell Liora a little more than its name: a short summary of what is on screen. It can also offer a field that a draft may go into. Nothing is handed over unless the page declares it.

This is the slot the first content skill will use. No real page uses it in this phase. Tests prove it works.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the panel from `lio-07`. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The panel sends asks (`lio-07`). The route accepts an optional short page summary (`lio-04`). The core hands data only to skills that declared its class (`lio-03`).
- ❌ **What's missing:** A way for a page to declare a summary or a draft field, and the **Insert** button.
- ⚠️ **Notes:** No page in the app declares anything in this phase (FR-7). The first content skill wires the Social card.

**Scope Guard:**
- Expected files touched: the panel folder, one small hook or provider for pages, and tests
- No real page changes. No backend change

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — no real page sends a summary in this phase
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. A page summary
- [ ] 1.1 A page can declare a short summary built only from the fields it lists, within the server's size limit
- [ ] 1.2 Only app, content, and counts pages can declare one. A patient-list or one-patient page cannot, and a test fails if one tries
- [ ] 1.3 The panel sends the summary with each ask. The server hands it to a skill only if the skill declared that page's data class. Otherwise it is dropped before the model

### 2. A field for drafts
- [ ] 2.1 A page can offer a field by a name the doctor sees ("Caption", for example)
- [ ] 2.2 **Insert** appears on a draft only while the open page offers a field. Otherwise only **Copy** shows
- [ ] 2.3 Insert places the draft in the field without saving. The doctor saves the way they always do (LI-4)
- [ ] 2.4 If the field already has text, Insert asks before replacing it

### 3. Leaving the page
- [ ] 3.1 Leaving the page withdraws its summary and its field

### 4. Tests
- [ ] 4.1 A test page declares a summary and a field. A fake skill that declares content receives the summary, and one that does not, does not
- [ ] 4.2 Insert fills the field and does not save
- [ ] 4.3 A patient-list page declaring a summary fails
- [ ] 4.4 Leaving the page removes both

### 5. Docs
- [ ] 5.1 Add a short recipe to `FRONTEND_RECIPES.md`: how a page offers a summary or a field, and which page kinds may. Link it from the backend skill recipe in `RECIPES.md`

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/`
- ❌ A small page-side hook or provider in `frontend/lib/liora/`
- ❌ Tests with a test page
- ⚠️ `docs/Reference/engineering/development/FRONTEND_RECIPES.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Declared fields only. A page never hands over its whole state.
- A draft never saves on its own (LI-4).
- No words in the console or storage.

---

## ✅ Acceptance & Verification Criteria

- [ ] A page can hand over a summary and a field, and only from allowed page kinds
- [ ] Insert fills the field without saving
- [ ] No real page uses it yet

---

## 🔗 Related Tasks

- [`task-lio-07-panel-talks.md`](./task-lio-07-panel-talks.md) — the sending this builds on

---

**Last Updated:** 2026-11-18
**Pattern:** The panel from `lio-07`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
