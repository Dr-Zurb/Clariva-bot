# Task lio-29: The doctor's own patient names

## 📋 Task Overview

For each Halo Sense ask, the server reads the asking doctor's patient names and hands them to the mask. This catches the most likely slip: the doctor typing the name of someone they actually see.

**Program / Phase:** liora · Phase 6 (mask)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-4
**Batch:** [`plan-p6-liora-mask-batch.md`](../plan-p6-liora-mask-batch.md) — MK-5
**Execution order:** [`EXECUTION-ORDER-p6-liora-mask.md`](./EXECUTION-ORDER-p6-liora-mask.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 25 Nov 2026. Read only. Cap 2000. In-memory copy per doctor, 5 minutes. No migration.

**Change Type:**
- [x] **Create new** — a doctor-scoped name read for Halo Sense

**Current State:**
- ✅ **What exists:** `patients.name` and `appointments.patient_name` (migration `001`, both marked PHI). The appointments table carries `doctor_id`. `account-deletion-pii-scrub.ts` reads patients on the server.
- ❌ **What's missing:** A read that returns only the asking doctor's patient names, in a form the mask can match, bounded in time and size.
- ⚠️ **Notes:** A name of 3 or more letters that is not a common word matches anywhere, in any case. Common words (Asha, Sunny, Rose, and a small set of the same kind) and names under 3 letters match only when capitalized or next to a name cue such as "patient", "named", or "ji". A name that is the doctor's city is not used as an anywhere-match. The read takes the newest 2000 rows from `patients.name` and the newest 2000 from `appointments.patient_name`, both filtered by `doctor_id`. The book stops at 2000 distinct names. Older rows past that stay on the pattern mask. A failed read returns an empty book with `available: false` and is not cached. Classifying 3000 in-memory names and masking one line stayed under 100ms. No index added.

**Scope Guard:**
- Expected files touched: a reader under `backend/src/services/liora/`, tests
- Read only. No write, no new table, no column
- No name leaves this request. Nothing is cached across doctors

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Access Control, AI Data Handling
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md) — the patients policies

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — patient names. PHI
- [x] **RLS verified?** Y — the read is filtered to the asking doctor on the server, and a test proves another doctor's names never come back
- [x] **Any PHI in logs?** No. Neither the names nor their count is logged
- [x] **External API or AI call?** N — names are used to hide, never to send
- [x] **Retention / deletion impact?** N — any in-memory copy is short-lived and per doctor

---

## ✅ Task Breakdown

### 1. The read
- [x] 1.1 Names of the asking doctor's patients, from patients and from appointments
- [x] 1.2 First names and full names are both usable for matching. Very short names follow the rule in the notes
- [x] 1.3 A cap on how many are read, and what happens past it, is written down

### 2. Speed
- [x] 2.1 One ask stays fast for a clinic with a few thousand patients. Record the time measured. 3000 in-memory names, one mask, under 100ms
- [x] 2.2 Any in-memory copy is per doctor and expires within minutes

### 3. Failure
- [x] 3.1 If the read fails, the ask still goes through the pattern mask, and the audit records that the list was missing

### 4. Tests
- [x] 4.1 Another doctor's patients never appear
- [x] 4.2 A name that is a common word follows the written rule

---

## 📁 Files to Create/Update

- ⚠️ New reader under `backend/src/services/liora/`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Service layer only. Use the admin client the way other server reads do, always filtered by doctor.
- Do not add an index or migration in this task. If speed needs one, stop and raise it.

---

## ✅ Acceptance & Verification Criteria

- [x] A dummy patient's first name typed in lower case is hidden
- [x] Another doctor's dummy patient's name is not hidden by this list, and is never read

---

## 🔗 Related Tasks

- [`task-lio-28-the-mask.md`](./task-lio-28-the-mask.md) — uses the names
- [`task-lio-31-every-ask-and-sent-as.md`](./task-lio-31-every-ask-and-sent-as.md) — calls this on each ask

---

**Last Updated:** 2026-11-25
**Pattern:** Doctor-scoped reads in the patient services.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
