# Task lio-28: The mask and its fixtures

## 📋 Task Overview

A Halo Sense module on the server that takes text and returns it with **who** hidden and **what is medically going on** kept. It is driven by a fixture set of dummy sentences, each with its expected masked form.

**Program / Phase:** liora · Phase 6 (mask)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-4, JP-5
**Batch:** [`plan-p6-liora-mask-batch.md`](../plan-p6-liora-mask-batch.md) — MK-1…MK-4
**Execution order:** [`EXECUTION-ORDER-p6-liora-mask.md`](./EXECUTION-ORDER-p6-liora-mask.md)
**Estimated Time:** 6 hours
**Status:** ✅ **CODED** 25 Nov 2026. 45 pattern fixtures pass. Free-text catch rate **0/10**.

**Change Type:**
- [x] **Create new** — the mask module and its fixtures

**Current State:**
- ✅ **What exists:** `redactPhiForAI` in `backend/src/services/ai-service.ts` removes emails and Indian and US phone numbers, and any run of 10 or more digits. The DM bot and the chart helpers use it.
- ✅ **What's missing:** None for this task. `mask.ts` hides the pattern cases. Names from the doctor's list are an argument. The read is `lio-29`.
- ⚠️ **Notes:** The mask does not use an outside AI. Free-text catch rate on 25 Nov 2026 is 0/10. Those lines have no honorific, no name cue, no two-word capital name, and no name from the doctor's list. A lowercase name with no cue still gets through. That gap is what `lio-29` closes when the name is on the doctor's list.

**Scope Guard:**
- Expected files touched: a new module under `backend/src/services/liora/`, a fixture file, tests
- `redactPhiForAI` is not edited
- No storage

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI, Data Classification, AI Data Handling
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — free text that may hold PHI. Treat it as PHI
- [x] **RLS verified?** N/A — pure function. Names from `lio-29` are passed in
- [x] **Any PHI in logs?** No. The module never logs its input or output
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Fixtures first
- [x] 1.1 At least 40 dummy sentences in English, Hinglish, and Hindi written in Latin script, the way doctors type
- [x] 1.2 Each has its expected masked text. Cover names with Mr, Mrs, Smt, Shri, Dr, ji, "patient named", "my patient", and bare names
- [x] 1.3 Cover phone, email, house and street, area, pincode, exact and written dates, Aadhaar, ABHA, PAN, UHID, file and visit numbers, @handles, and links
- [x] 1.4 Cover what must survive: "34F", "a 6-year-old boy", "PCOS for 2 years", "HbA1c", the doctor's city
- [x] 1.5 Mark which cases are pattern cases (must pass) and which are free-text name cases (rate recorded)

### 2. What it hides
- [x] 2.1 Every kind listed in MK-2
- [x] 2.2 Dates become relative to today or a month, never a full date
- [x] 2.3 Names passed in from the doctor's own list are hidden wherever they appear (the list arrives from `lio-29`)

### 3. What it keeps
- [x] 3.1 Age, sex, condition, symptoms, duration, and test names
- [x] 3.2 The doctor's own city. Any smaller place is hidden

### 4. Labels
- [x] 4.1 One person gets one label across every line of the same conversation
- [x] 4.2 The same input gives the same labels every time
- [x] 4.3 It reports how many of each kind it masked, with no values

### 5. Tests
- [x] 5.1 Every pattern fixture passes
- [x] 5.2 The free-text rate is printed and written in the batch plan
- [x] 5.3 Text with nothing to mask comes back unchanged

---

## 📁 Files to Create/Update

- ⚠️ New mask module under `backend/src/services/liora/`
- ⚠️ New fixture file under `backend/tests/unit/services/liora/`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Pure and synchronous where possible. No network.
- Prefer hiding too much over too little, but never hide age, sex, or the condition.
- Fixture names are invented and clearly dummy.

---

## ✅ Acceptance & Verification Criteria

- [x] "Riya Sharma, 34F from Kothrud, came on 12 Nov with PCOS, call 98765 43210" masks to a patient label, 34F, a relative date, PCOS, and no phone or area
- [x] Every pattern fixture passes, and the free-text rate is recorded

---

## 🔗 Related Tasks

- [`task-lio-29-own-patient-names.md`](./task-lio-29-own-patient-names.md) — supplies the doctor's names
- [`task-lio-31-every-ask-and-sent-as.md`](./task-lio-31-every-ask-and-sent-as.md) — wires it in

---

**Last Updated:** 2026-11-25
**Pattern:** `redactPhiForAI` for the shape of a redaction function.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
