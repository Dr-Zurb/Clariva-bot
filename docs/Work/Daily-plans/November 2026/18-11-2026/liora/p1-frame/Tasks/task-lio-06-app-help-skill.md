# Task lio-06: App help, the first skill

## 📋 Task Overview

"Where do I set my fee?" "What is OPD mode?" "What can I do on this page?" Liora answers from the guide and offers a link to the right page.

This is the first skill. It adds nothing to the core: one file and one line in the skill list.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Create new** — one skill and its tests

**Current State:**
- ✅ **What exists:** The core from `lio-03`. The guide from `lio-05`. The route from `lio-04`.
- ❌ **What's missing:** The skill.
- ⚠️ **Notes:** If this task needs a core change, stop. That means the slot is wrong. Fix it in `lio-03` and record why.

**Scope Guard:**
- Expected files touched: one skill file, one line in the skill list, and tests
- No core file changes

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md) — the Liora skill recipe from `lio-03`

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y
  - [ ] **Consent + redaction confirmed?** Y — the core and the route enforce both
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. What it declares
- [ ] 1.1 It appears on app, content, counts, and patient-list pages. Not on one-patient pages
- [ ] 1.2 It reads the app class only
- [ ] 1.3 It replies with text, or a link to a page. Never a draft

### 2. What it uses
- [ ] 2.1 The question, the page the doctor is on, and the earlier messages
- [ ] 2.2 The guide's part for the current page, plus the short index of all pages, within a fixed size. Not the whole guide each time

### 3. How it answers
- [ ] 3.1 Only from the guide. If the guide does not cover it, she says she doesn't know
- [ ] 3.2 She never invents a page, a setting, a price, or a feature
- [ ] 3.3 A link only to a page on the list, named the way the guide names it
- [ ] 3.4 She never says she changed or saved anything
- [ ] 3.5 A clinical question gets one line: she helps with the app, not with patient care
- [ ] 3.6 On a patient-list page, a question about patients gets one line: she can't see patients
- [ ] 3.7 Short answers. A link when there is a place to go

### 4. The question list
- [ ] 4.1 Write 20 questions a doctor would ask: 15 the guide covers, and 5 it does not, including one clinical question and one about a patient
- [ ] 4.2 Each covered question names the page it should link to
- [ ] 4.3 Keep the list in the tests folder. `lio-09` runs it against the real model

### 5. Tests
- [ ] 5.1 With the model mocked: the declaration, the size limit on what is sent, a link off the list being dropped, and the not-covered answer
- [ ] 5.2 The diff shows no core file changed

---

## 📁 Files to Create/Update

- ❌ `backend/src/services/liora/skills/` — the app help skill
- ⚠️ The skill list — one line
- ❌ The skill's tests and the question list

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the Liora skill recipe from `lio-03`.
- Administrative help only (COMPLIANCE §G).
- Keep the per-ask size small. This skill runs the most often.

---

## ✅ Acceptance & Verification Criteria

- [ ] The skill was added in one file and one line
- [ ] The mocked tests pass
- [ ] The question list is ready for the gate

---

## 🔗 Related Tasks

- [`task-lio-05-app-guide.md`](./task-lio-05-app-guide.md) — what it reads
- [`task-lio-09-phase-1-gate.md`](./task-lio-09-phase-1-gate.md) — runs the question list

---

**Last Updated:** 2026-11-18
**Pattern:** The fake skill in the `lio-03` tests.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
