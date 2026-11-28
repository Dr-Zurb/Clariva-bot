# Task cai-55: The agent skill: instructions into change sets

## 📋 Task Overview

The chart-mode skill that turns the doctor's messages into change sets. It writes what the doctor said, what the record holds, or the doctor's own templates and favourites, and every value must trace back to one of them.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-3, AG-5, AG-6
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 10 hours
**Status:** ✅ CODED 26 Nov 2026. The chart skill turns a visit line into typed edits. Each value has to appear in the doctor's message, the draft, the record, or a named template. An unspoken dose is dropped. Templates, the last visit, and "which one" are covered by unit tests. Clinical questions stay on the facts-only reply.

**Change Type:**
- [x] **Create new** — a chart skill, a trace-back check, template and last-visit sources

**Current State:**
- ✅ **What exists:** Halo Sense core: skill slots, providers, the mask, streaming, the model setting (`OPENAI_LIORA_MODEL` and `OPENAI_LIORA_REASONING_EFFORT` in `config/env.ts`; the chosen value is `gpt-6.2-sol` at low effort, set in the environment) in `backend/src/services/liora/`. The router (`cai-05`). Parsers for normalisation (`medicine-parse-service.ts`, `complaint-parse-service.ts`, `investigation-resolver-service.ts`). The doctor's own content: prescription templates (`rx-template-service.ts`, `doctor_rx_templates`), note favourites (`note-favorites-service.ts`), drug favourites (`doctor-drug-favorites-service.ts`), and the last visit (Previous Rx, carry-forward). The operation schema and snapshot (`cai-53`).
- ❌ **What's missing:** The skill, the trace-back check, the template and last-visit sources, and edits by reference.
- ⚠️ **Notes:** Structured output in the `cai-53` schema, plus a short text. Ask one question when a reference is ambiguous ("which metformin?"). Never guess a value.

**Scope Guard:**
- Expected files touched: a chart skill, a trace-back check, source providers, tests, eval hooks
- No new reply kinds beyond the change set and text

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-3, REG-4, §5
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Data Handling

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the draft prescription and the patient's record
- [ ] **RLS verified?** Y — the asking doctor's appointment and patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked text to the model
  - [ ] **Consent + redaction confirmed?** Y — clinical agreement (`cai-02`), the consent mode decided in `cai-01`, the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N — the chart chat is not stored

---

## ✅ Task Breakdown

### 1. Instructions
- [x] 1.1 The doctor's message plus the masked draft snapshot become one change set and a short text

### 2. Trace-back
- [x] 2.1 A server check that each value appears in, or is normalised from, the doctor's message, the draft, the record, an accepted document, or a named template or favourite
- [x] 2.2 Untraceable values are dropped. An unspoken dose, frequency, or duration stays blank

### 3. Sources
- [x] 3.1 "The usual for X" uses the doctor's template or favourites
- [x] 3.2 "Same as last time" uses the last visit's entries

### 4. Edits by reference
- [x] 4.1 "Make it 500", "remove the second one" resolve against the snapshot. Ambiguous: one question

### 5. Read-back
- [x] 5.1 "What's on the prescription?" answered from the snapshot

### 6. Router
- [x] 6.1 Clinical questions to the facts-only reply. Mixed messages split

### 7. Audit and tests
- [x] 7.1 Skill, classes, operation counts, never values
- [x] 7.2 Tests for trace-back, templates, references, and locked prescriptions

---

## 📁 Files to Create/Update

- ⚠️ A chart skill under `backend/src/services/liora/skills/`
- ⚠️ A trace-back check
- ⚠️ Template and last-visit providers
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The trace-back check runs on the server, after the model.
- One skill file and one registry line.

---

## ✅ Acceptance & Verification Criteria

- [x] Instructions become correct change sets
- [x] No untraceable value survives

---

## 🔗 Related Tasks

- `cai-56`

---

**Last Updated:** 2026-11-26
**Pattern:** The writing skill and its server checks (`lio-34`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
