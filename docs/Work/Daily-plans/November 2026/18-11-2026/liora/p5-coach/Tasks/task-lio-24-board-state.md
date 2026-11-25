# Task lio-24: Board state for the coach

## 📋 Task Overview

The server reads a short picture of the asking doctor's board: how many cards sit in each column, how long the oldest Making card has waited, and the titles in Ideas. The coach receives it. Nothing else on a card is read.

**Program / Phase:** liora · Phase 5 (coach)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-3
**Batch:** [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md) — CO-6
**Execution order:** [`EXECUTION-ORDER-p5-liora-coach.md`](./EXECUTION-ORDER-p5-liora-coach.md)
**Estimated Time:** 3 hours
**Status:** ✅ **CODED** 24 Nov 2026. Unit tests passed. Posted cards and custom columns are not counted. The Bin is left out. The Making wait is days since the card was last updated. The board does not store when a card entered Making.

**Change Type:**
- [x] **Create new** — a board-state provider for the content class

**Current State:**
- ✅ **What exists:** The title skill already reads the titles in Ideas for the asking doctor (`readIdeaTitles` in `skills/idea-titles.ts`). The registry has an app provider only. The content class today comes from a browser summary.
- ❌ **What's missing:** Column counts, the oldest Making card's wait, and a server provider the coach can declare.
- ⚠️ **Notes:** Cards in the Bin do not count. Posted cards (Analytics) and custom columns are not counted. The Making wait is days since `updatedAt`.

**Scope Guard:**
- Expected files touched: a provider in `backend/src/services/liora/`, `registry.ts`, tests
- No note, file, inspiration link, caption, patient, or visit count is read
- The browser summary path stays for the idea page

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Data minimization
- [Social v1](../../../../../../Product%20plans/social-assist/v1.md) — DL-3, the columns

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's own social cards: column, age, and Ideas titles only
- [ ] **RLS verified?** Y — scoped to the asking doctor on the server
- [ ] **Any PHI in logs?** No. No title is logged
- [ ] **External API or AI call?** N in this task. The coach sends it in `lio-23`
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The read
- [ ] 1.1 Counts for Thoughts and ideas, Chosen, Making, and Ready, for the asking doctor
- [ ] 1.2 How many days the oldest Making card has waited
- [ ] 1.3 The titles in Ideas, bounded the same way the title skill bounds them
- [ ] 1.4 Cards in the Bin are left out

### 2. The provider
- [ ] 2.1 A skill gets board state only when it declares it
- [ ] 2.2 A failed read returns nothing, and the ask still goes on

### 3. Tests
- [ ] 3.1 Another doctor's cards never appear
- [ ] 3.2 An empty board gives zeros, not an error

---

## 📁 Files to Create/Update

- ⚠️ A board-state provider in `backend/src/services/liora/`
- ⚠️ `backend/src/services/liora/registry.ts`
- ⚠️ Liora unit tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Reuse the social card service's doctor-scoped read. Do not write a second query path for cards.
- Service layer only. No controller change.

---

## ✅ Acceptance & Verification Criteria

- [ ] A test doctor with 2 cards in Making, one 9 days old, reads back as 2 and 9

---

## 🔗 Related Tasks

- [`task-lio-23-coach-skill.md`](./task-lio-23-coach-skill.md) — uses this
- [`task-lio-14-idea-titles.md`](../../p3-ideas/Tasks/task-lio-14-idea-titles.md) — the Ideas read it reuses

---

**Last Updated:** 2026-11-24
**Pattern:** `readIdeaTitles` in `skills/idea-titles.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
