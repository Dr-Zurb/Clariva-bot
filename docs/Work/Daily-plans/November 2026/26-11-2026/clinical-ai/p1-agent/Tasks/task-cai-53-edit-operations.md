# Task cai-53: Edit operations: the agent's typed changes

## 📋 Task Overview

Define the edits the agent may propose as typed operations (add, change, remove per section), validate them on the server and again in the browser, and apply accepted ones only through the record's existing form reducer and autosave. Also give the agent a masked read-back of the current draft.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-3, AG-7, AG-9
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 8 hours
**Status:** ✅ CODED 26 Nov 2026. Schema on the server and in the browser. Accepted edits go through the existing reducer. A locked prescription produces no actions. Review UI is `cai-54`.

**Change Type:**
- [x] **Create new** — an operation schema, a browser applier, a draft snapshot
- [x] **Update existing** — `CONTRACTS.md`

**Current State:**
- ✅ **What exists:** The form lives in `frontend/components/cockpit/rx/RxFormContext.tsx`: fields (`RxFormFields`) for complaints, family, social, and past surgical history, vitals (BP, HR, temperature, SpO2, weight, height, RR, glucose and more), `examinationFindings` and `examFindings`, `diagnoses` and `provisionalDiagnosis`, `investigationsOrders`, `medicines` (dose quantity and unit, frequency code, food timing, duration, instructions), `advice`, `followUp` with `followUpValue` and `followUpUnit`, referral fields, `clinicalNotes`, and custom sections. Reducer actions include `ADD_COMPLAINT`, `UPDATE_COMPLAINT`, `ADD_MEDICINE`, `UPDATE_MEDICINE`, `REMOVE_MEDICINE`, `ADD_DIAGNOSIS`, `REMOVE_DIAGNOSIS`, and `SET_FIELD`. Autosave runs through `useAutoSave`. The describe-visit apply helpers map parsed items to form writes (`frontend/lib/cockpit/visit-parse-apply.ts`). The server write guard is `backend/src/services/prescription-write-guard.ts`.
- ❌ **What's missing:** The schema, validation on both sides, the mapping to reducer actions, and the draft snapshot.
- ⚠️ **Notes:** Start with the fields doctors use most: complaints, vitals, examination text, diagnoses as written, investigations, medicines, advice, follow-up, referral, clinical notes. List the fields left out for later. A written diagnosis can still go through the existing ICD proposal when the doctor wants it coded.

**Scope Guard:**
- Expected files touched: shared operation types, a browser applier beside `RxFormContext.tsx`, a draft snapshot builder, server validation, tests, `CONTRACTS.md`
- No new write path to the database. Autosave unchanged

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — draft prescription fields
- [ ] **RLS verified?** Y — the doctor's own appointment
- [ ] **Any PHI in logs?** No. Snapshot and operations are never logged
- [ ] **External API or AI call?** N in this task (the snapshot is sent by `cai-55`, masked)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Schema
- [x] 1.1 Operations: add, change, remove, per section
- [x] 1.2 Each carries its target (section, and item id for change or remove), the new value, the value it expects to replace, and its source

### 2. Validation
- [x] 2.1 Zod on the server for the agent's output, and again in the browser before apply
- [x] 2.2 Values must fit each field's types and limits

### 3. Apply
- [x] 3.1 Each operation maps to existing reducer actions. No direct state writes
- [x] 3.2 If the write guard says not writable, nothing applies

### 4. Snapshot
- [x] 4.1 A compact draft view with section names, item ids, and values, masked, for read-back and edits by reference ("the second medicine")

### 5. Contract and tests
- [x] 5.1 `CONTRACTS.md` documents the schema
- [x] 5.2 Round-trip tests for every operation type, and the guard

---

## 📁 Files to Create/Update

- ⚠️ Shared operation types
- ⚠️ A browser applier
- ⚠️ A draft snapshot builder
- ⚠️ Server validation
- ⚠️ Tests
- ⚠️ `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One write path: the existing reducer.
- Medicine rows added by operations get the same checks as typed rows.

---

## ✅ Acceptance & Verification Criteria

- [x] Every operation type applies through the reducer and autosaves
- [x] A locked prescription accepts no operation

---

## 🔗 Related Tasks

- `cai-54`, `cai-55`

---

**Last Updated:** 2026-11-26
**Pattern:** `visit-parse-apply.ts` form writers.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
