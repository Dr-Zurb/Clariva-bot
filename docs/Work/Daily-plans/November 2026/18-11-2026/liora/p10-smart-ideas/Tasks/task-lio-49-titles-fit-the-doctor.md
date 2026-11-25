# Task lio-49: Titles fit the doctor

## 📋 Task Overview

The 25 Nov list ("What to bring to your next checkup", "How to keep track of your blood pressure at home") could have been for any doctor. Find out why, then make titles use the specialty, city, languages, notes, and board. With no specialty, she asks once.

**Program / Phase:** liora · Phase 10 (smart ideas)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-8
**Batch:** [`plan-p10-liora-smart-ideas-batch.md`](../plan-p10-liora-smart-ideas-batch.md) — SI-6
**Execution order:** [`EXECUTION-ORDER-p10-liora-smart-ideas.md`](./EXECUTION-ORDER-p10-liora-smart-ideas.md)
**Estimated Time:** 3 hours
**Status:** Coded 25 Nov 2026. No specialty asks once and links Practice info. Titles receive the board. The live skin and Hindi lists wait on the eval.

**Change Type:**
- [x] **Update existing** — the title prompt and what it receives. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The title call in `idea-titles.ts` receives the profile (`profileTextForSkill`: specialty from doctor settings, plus city, languages, and claims) and notes (`notesTextForSkill`). It does not receive board state. The coach receives board state from the provider built in `lio-24`. On 25 Nov the test profile had no city, and English was added that day. Whether it had a specialty is not recorded.
- ❌ **What's missing:** The cause of the generic list, board state for titles, and the one question when the specialty is unknown.
- ⚠️ **Notes:** The 25 Nov list was generic because the phrase rule skipped the coach, and the title prompt treats a blank steer as everyday topics for the specialty and city. That profile had no city, and no specialty was recorded, so nothing asked what the doctor practises. The coach now asks once and links Practice info. A later answer in the same chat is used. The title call also receives the board. A failed board read still returns titles and the audit leaves that class out.

**Scope Guard:**
- Expected files touched: `idea-titles.ts`, `skills/idea-titles.ts`, the coach if she asks the question, tests, eval cases
- Board state means the same counts and Ideas titles as `lio-24`. No notes, files, or patients
- The guide names where the specialty is set. Do not invent a page

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Data minimization
- `backend/src/services/liora/guide/guide.ts` — where the specialty is set

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — profile, notes, board counts and Ideas titles
- [ ] **RLS verified?** Y — the asking doctor's own
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — the same ask
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The cause
- [ ] 1.1 Reproduce the 25 Nov question on a test doctor with and without a specialty. Record what changed

### 2. What titles use
- [ ] 2.1 Specialty, city, languages, and notes, as today, used visibly in the titles
- [ ] 2.2 Board state, so titles avoid topics already in Making or Ideas and fill gaps
- [ ] 2.3 A failed read of any part still returns titles, and the audit omits that class

### 3. No specialty
- [ ] 3.1 She asks once what the doctor practises, and links the page the guide names for it
- [ ] 3.2 The doctor's answer in the chat is used for the rest of that chat

### 4. Tests and evals
- [ ] 4.1 A dermatologist test profile gets skin topics for "i m out of ideas"
- [ ] 4.2 No specialty gets the one question, not general health topics
- [ ] 4.3 Three eval cases cover both, plus a city and language case

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/idea-titles.ts`, `skills/idea-titles.ts`, `skills/coach.ts` if needed
- ⚠️ Tests and eval cases

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Describe the doctor and the job in the prompt. Avoid long rule lists that one model follows and the next ignores.

---

## ✅ Acceptance & Verification Criteria

- [ ] A dermatologist gets dermatology titles. No specialty gets one question

---

## 🔗 Related Tasks

- [`task-lio-24-board-state.md`](../../p5-coach/Tasks/task-lio-24-board-state.md) — the board provider
- [`task-lio-50-phase-10-gate.md`](./task-lio-50-phase-10-gate.md)

---

**Last Updated:** 2026-11-25
**Pattern:** The coach's data classes in `skills/coach.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
