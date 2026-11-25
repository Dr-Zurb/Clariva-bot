# Task lio-57: The owner's readout

## 📋 Task Overview

A script the owner runs to see how each skill is rated: up and down counts per skill and week, with the share that were up. No doctor id and no words.

**Program / Phase:** liora · Phase 12 (feedback)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-10
**Batch:** [`plan-p12-liora-feedback-batch.md`](../plan-p12-liora-feedback-batch.md) — FB-6
**Execution order:** [`EXECUTION-ORDER-p12-liora-feedback.md`](./EXECUTION-ORDER-p12-liora-feedback.md)
**Estimated Time:** 2 hours
**Status:** Coded 25 Nov 2026. `npm run liora:ratings`. A cell with fewer than 3 doctors prints `too few`. The script was not run against the database.

**Change Type:**
- [x] **Create new** — a script and its `package.json` entry

**Current State:**
- ✅ **What exists:** `backend/scripts/liora-eval.ts` and `npm run liora:eval` show how a Halo Sense script loads config and runs on purpose. The ratings table comes from `lio-55`.
- ❌ **What's missing:** The readout.
- ⚠️ **Notes:** Small counts can point to one doctor. Below a minimum number of doctors in a cell, show "too few" instead of the numbers. Record the minimum.

**Scope Guard:**
- Expected files touched: a new script under `backend/scripts/`, `backend/package.json`, a short how-to in the batch plan
- Read only. Service role, run by the owner

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Data Minimization

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — ratings, aggregated
- [ ] **RLS verified?** N/A — owner script with the service role, read only
- [ ] **Any PHI in logs?** No. The output holds no doctor id
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Output
- [x] 1.1 One row per skill and week: up, down, share up
- [x] 1.2 An optional filter by model, so two models can be compared. `--model`, and the name must match the rating model rule.
- [x] 1.3 Cells with too few doctors show "too few". The minimum is 3.

### 2. Running it
- [x] 2.1 `npm run liora:ratings` from `backend`. It stops with a fixed sentence when the database client is missing, and another when the read fails. Not run against the database on 25 Nov 2026.
- [x] 2.2 The batch plan says how and when to run it

### 3. Tests
- [x] 3.1 The aggregation on fixed rows gives the expected table, and no doctor id appears. `rating-readout.test.ts`, 25 Nov 2026.

---

## 📁 Files to Create/Update

- ⚠️ A new script under `backend/scripts/`
- ⚠️ `backend/package.json`
- ⚠️ `plan-p12-liora-feedback-batch.md` (how to run)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Read config through the validated config, as the eval script does.

---

## ✅ Acceptance & Verification Criteria

- [x] The owner can see which skills are rated down most, without seeing who rated. After migration `290` is applied.

---

## 🔗 Related Tasks

- [`task-lio-26-eval-set.md`](../../p5-coach/Tasks/task-lio-26-eval-set.md) — the script pattern

---

**Last Updated:** 2026-11-25
**Pattern:** `backend/scripts/liora-eval.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
