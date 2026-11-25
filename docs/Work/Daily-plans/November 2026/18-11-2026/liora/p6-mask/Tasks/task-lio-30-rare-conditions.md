# Task lio-30: The rare-condition rule

## 📋 Task Overview

Even with the name hidden, a rare condition, a small town, and an exact age can point to one person. When a condition on the rare list appears, the mask turns the age into a band and drops the smaller place. The doctor's city stays.

**Program / Phase:** liora · Phase 6 (mask)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-6, and v1 LI-8
**Batch:** [`plan-p6-liora-mask-batch.md`](../plan-p6-liora-mask-batch.md) — MK-6
**Execution order:** [`EXECUTION-ORDER-p6-liora-mask.md`](./EXECUTION-ORDER-p6-liora-mask.md)
**Estimated Time:** 2 hours
**Status:** ✅ **CODED** 25 Nov 2026. List approved 25 Nov 2026. The doctor's city stays. A smaller place is replaced by that city.

**Change Type:**
- [x] **Update existing** — the mask from `lio-28`

**Current State:**
- ✅ **What exists:** v1 LI-8 says "a rare diagnosis never crosses" for counts. No list exists.
- ❌ **What's missing:** A starter list and the rule on the mask.
- ⚠️ **Notes:** The list is a product and clinical choice. Draft it from common rare-disease groupings, and the owner approves it before the gate.

**Scope Guard:**
- Expected files touched: the mask module, a list file, fixtures, tests
- The list is data, not prompt text

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Data Minimization

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the same text as `lio-28`
- [x] **RLS verified?** N/A
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The list
- [x] 1.1 A starter list of rare conditions, with common spellings and short forms
- [x] 1.2 The owner approves it. Record the date. Approved 25 Nov 2026

### 2. The rule
- [x] 2.1 With a listed condition, an exact age becomes a ten-year band
- [x] 2.2 With a listed condition, a smaller place is dropped. The doctor's city stays. Revised 25 Nov 2026
- [x] 2.3 The audit count records that the rule ran, with no value

### 3. Tests
- [x] 3.1 Fixtures for a listed condition with an age and a town
- [x] 3.2 A common condition keeps its exact age

---

## 📁 Files to Create/Update

- ⚠️ The mask module
- ⚠️ A rare list file
- ⚠️ Fixtures and tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Matching is case-insensitive and tolerates common spellings.

---

## ✅ Acceptance & Verification Criteria

- [x] "A 34-year-old in Wai with Wilson's disease" masks to an age band, the condition, the doctor's city, and no Wai
- [x] The owner's approval date is recorded. 25 Nov 2026

---

## 🔗 Related Tasks

- [`task-lio-28-the-mask.md`](./task-lio-28-the-mask.md) — the module this extends

---

**Last Updated:** 2026-11-25
**Pattern:** The mask from `lio-28`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
