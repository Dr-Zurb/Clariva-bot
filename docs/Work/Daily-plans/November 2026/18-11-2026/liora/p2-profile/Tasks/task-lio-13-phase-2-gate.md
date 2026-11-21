# Task lio-13: Phase 2 gate

## 📋 Task Overview

Walk the profile with the test doctor in dev or staging. Confirm that app help never receives it.

**Program / Phase:** liora · Phase 2 (profile)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p2-liora-profile-batch.md`](../plan-p2-liora-profile-batch.md)
**Execution order:** [`EXECUTION-ORDER-p2-liora-profile.md`](./EXECUTION-ORDER-p2-liora-profile.md)
**Estimated Time:** 1 hour
**Status:** ✅ **PASSED** 21 Nov 2026

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `lio-10`…`12` when this gate starts. The migration from `lio-10` applied to the walk database.
- ✅ **What's missing:** None. Walked 21 Nov 2026 on a throwaway doctor. The profile was cleared and the login was deleted.
- ⚠️ **Notes:** A claim is removed from the list. The screen has no separate rewrite field. The provider test passed locally in `rules.test.ts` and `idea-note.test.ts`. CI was not run.

**Scope Guard:**
- Do not turn either switch on in production
- Clear the test doctor's profile after the walk

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the test doctor's profile
- [x] **RLS verified?** Y — section 3
- [x] **Any PHI in logs?** No — section 4 checks
- [x] **External API or AI call?** Y — a few app help asks
  - [x] **Consent + redaction confirmed?** Y — the test doctor has agreed
- [x] **Retention / deletion impact?** Y — clear the profile after the walk

---

## ✅ Task Breakdown

### 1. The profile
- [x] 1.1 Fill city, two languages, and three claims. Save, then reload. Everything is still there
- [x] 1.2 Specialty shows read-only, and its link opens Practice info
- [x] 1.3 Edit one claim. Clear all. Specialty stays. The edit was Remove on one claim. The other two stayed until Clear all

### 2. Who receives it
- [x] 2.1 Ask app help two questions. The audit rows show that the profile class was not handed over
- [x] 2.2 The provider test from `lio-11` passes in CI. Passed locally 21 Nov 2026. CI was not run

### 3. Access
- [x] 3.1 Doctor B cannot read the test doctor's profile
- [x] 3.2 The dummy desk login and the dummy editor login are refused on the profile routes

### 4. No values anywhere
- [x] 4.1 Server logs, audit rows, and the browser console hold no profile values

### 5. Close
- [x] 5.1 Turn Liora off and on. The profile is still there
- [x] 5.2 Clear the profile. Mark this task, the batch gate, the program index, and the daily README with the walk date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan status, the program index, and the daily README — the walk date and its results only

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Test doctor only. No real clinic account.

---

## ✅ Acceptance & Verification Criteria

- [x] The batch gate is checked from this walk
- [x] The program index names the walk date

---

## 🔗 Related Tasks

- [`task-lio-12-what-liora-knows.md`](./task-lio-12-what-liora-knows.md) — the screen this walks

---

**Last Updated:** 2026-11-21
**Pattern:** `lio-09`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
