# Task cai-64: Catalog names and trace-back

## 📋 Task Overview

Make trace-back understand real prescription language. A medicine, test, or diagnosis the doctor said by brand, short form, or common name traces to its catalog name: "Dolo 650" → Paracetamol 650 mg, "azithro" → Azithromycin, "Pan 40" → Pantoprazole 40 mg, "TFT" → the thyroid test in the order catalog. Anything the doctor did not say is still dropped. A dose they did not say is still cleared.

This task also builds the one server-side name recognizer that the reply check (`cai-65`) uses.

**Program / Phase:** clinical-ai · Phase 2 (Halo Sense that talks)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §4 agent row, REG-8
**Batch:** [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md) — CV-6, CV-7, AG-5
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./EXECUTION-ORDER-p2-clinical-ai-conversation.md)
**Estimated Time:** 8 hours
**Status:** ✅ CODED 28 Nov 2026. Owner review. The order catalog snapshot matches the frontend. Diagnosis synonyms trace when a list is supplied. The live ICD table is not loaded into the sync trace.

**Change Type:**
- [x] **Update existing** — trace-back. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `backend/src/services/chart-ai/trace-edits.ts` drops a value that is not in the doctor's words, the draft, the record, or a template. Names match only through a hand-written alias list: paracetamol, fever, cough, headache, body ache, and vomiting. Frequencies use a fixed alias table (SOS, BD, TDS and the like).
  - `backend/src/services/drug-master-service.ts` `searchDrugs` searches generic names, brand names, and trigram similarity. Its comment calls the table tiny.
  - `doctor-drug-favorites-service.ts` lists a doctor's favourites. `diagnosis-catalog-service.ts` `searchDiagnosisCatalog` searches the ICD-11 catalog.
  - The order catalog exists only in the frontend: `frontend/lib/cockpit/investigation-order-catalog.ts` (1,197 lines). `investigation-resolver-service.ts` notes this.
  - `backend/src/services/chart-ai/edit-operations.ts` and `frontend/lib/cockpit/chart-edit-operations.ts` hold the operation schema, which is documented in CONTRACTS.md under Chart edit operations.
- ❌ **What's missing:**
  - A brand or short name the doctor said cannot trace to the catalog name the model will write, so real dictation would be dropped once the model writes it (`cai-66`).
  - The server cannot recognize test names.
  - There is no "not in catalog" marker.
- ⚠️ **Notes:** The p1 eval passed only because the keyword reader wrote the same strings it then traced. Do not rely on that.

**Scope Guard:**
- No change to which sections can be edited, or to the AG-9 stale check
- The order catalog stays one source. Do not hand-copy it into the backend. Share it, or generate the server's copy from the same file, with a check that they match.
- Expected files touched: `trace-edits.ts`, a new recognizer in `backend/src/services/chart-ai/`, the order catalog sharing, both operation schemas, `CONTRACTS.md`, and tests

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Chart edit operations
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — reads catalogs and the doctor's own favourites, scoped to that doctor
- [ ] **Any PHI in logs?** No. A dropped value is never logged.
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Name recognizer
- [ ] 1.1 Given text (the doctor's words, the draft, the record, a template), it finds:
  - [ ] 1.1.1 medicines, from the drug master's generic and brand names and the doctor's favourites
  - [ ] 1.1.2 tests, from the order catalog the chart uses
  - [ ] 1.1.3 diagnoses, from the diagnosis catalog
- [ ] 1.2 It also finds doses (a number with a unit), frequencies (the existing alias table), and durations
- [ ] 1.3 It is built to be reused by `cai-65` on reply words
- [ ] 1.4 Speed: at most 150 ms added per reply at p95. Cache the small catalogs, and do not make a database round trip per word.

### 2. Trace rules by section (CV-7)
- [ ] 2.1 **Medicines:** the name traces if the doctor said it, or said a brand or short form the catalog maps to it, or it is on the draft, record, template, or a favourite. Strength, unit, frequency, duration, and route each trace on their own. One that does not trace is cleared, not guessed.
- [ ] 2.2 **Investigations, diagnoses, referral specialty:** the same rule against their catalogs and sources
- [ ] 2.3 **Vitals and follow-up:** the number appears in the doctor's words or the record
- [ ] 2.4 **Complaints, advice, examination, clinical notes:** the wording may be tidied or translated, such as Hinglish into English. Medicines, tests, doses, and diagnoses inside the text are checked by `cai-65`.
- [ ] 2.5 A name the doctor said that no catalog knows is kept as said and marked *not in catalog*. This is a contract change: add it to both schemas and to CONTRACTS.md.

### 3. Remove what this replaces
- [ ] 3.1 Retire the hand-written name alias list. Keep the frequency alias table.

### 4. Verification
- [ ] 4.1 Unit tests:
  - [ ] 4.1.1 "Dolo 650" → Paracetamol 650 mg traces
  - [ ] 4.1.2 "azithro 500 OD x 3 days" traces with each part
  - [ ] 4.1.3 "Pan 40 before breakfast" traces
  - [ ] 4.1.4 "TFT" and "thyroid profile" trace to the catalog test
  - [ ] 4.1.5 "gale mein dard" → Sore throat is allowed as a complaint
  - [ ] 4.1.6 An unsaid strength is cleared
  - [ ] 4.1.7 An unsaid medicine, test, or diagnosis is dropped
  - [ ] 4.1.8 An unknown drug the doctor said is kept and marked *not in catalog*
  - [ ] 4.1.9 A favourite traces
  - [ ] 4.1.10 The server copy of the order catalog matches the frontend
- [ ] 4.2 The existing trace and edit-operation tests still pass, or are updated with the reason written down
- [ ] 4.3 Backend and frontend type-check for touched files, and lint

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/chart-ai/trace-edits.ts`
- ❌ Name recognizer in `backend/src/services/chart-ai/` — MISSING
- ⚠️ Order catalog sharing between `frontend/lib/cockpit/investigation-order-catalog.ts` and the backend
- ⚠️ `backend/src/services/chart-ai/edit-operations.ts`, `frontend/lib/cockpit/chart-edit-operations.ts` — the *not in catalog* marker
- ⚠️ `CONTRACTS.md` — Chart edit operations
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Every value traces to the doctor, the draft, the record, an accepted document, or the doctor's template or favourite (AG-5). The catalog maps names. It never adds a value.
- The model does language work only (REG-8). The catalogs, not the model, decide what a name is.
- Service layer only. No `process.env` outside config. No logged values.

---

## ✅ Acceptance & Verification Criteria

- [ ] Brand, short, and common names the doctor said trace to catalog names
- [ ] Nothing the doctor did not say survives
- [ ] An unknown name is kept as said and marked
- [ ] The contract and both schemas agree

---

## 📝 Notes

28 Nov 2026. Brand and short forms trace through a drug seed plus the drug master when a visit ask loads it. Tests use the real order-catalog snapshot: TFT and "thyroid profile" become Thyroid profile. An unsaid strength is cleared. An unknown said name is kept with `notInCatalog`. A favourite traces. Complaints may be translated ("gale mein dard" → Sore throat). The hand-written alias list in trace-back is gone. `npm run chart:eval` is still 94 of 94. The 150 ms figure was not measured against the database. Diagnosis synonyms trace when the caller supplies the list. The 18k ICD table is not read inside the synchronous trace.

## 🔗 Related Tasks

- [`cai-65`](./task-cai-65-reply-safety-check.md) — uses the recognizer on reply words
- [`cai-68`](./task-cai-68-chat-actions-and-polish.md) — shows the *not in catalog* mark
- `cai-55` — p1 trace-back

---

**Last Updated:** 2026-11-28
**Pattern:** `trace-edits.ts`, `drug-master-service.ts`, `diagnosis-catalog-service.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
