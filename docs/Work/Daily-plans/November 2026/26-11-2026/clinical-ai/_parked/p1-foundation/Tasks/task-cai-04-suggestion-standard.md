# Task cai-04: One suggestion standard, with sources and audit

## 📋 Task Overview

The record already shows AI proposals in four different ways. Make one standard for every AI suggestion, old and new: clearly marked, with its source, accepted or edited or rejected item by item, never saved on its own, and audited without its value.

**Program / Phase:** clinical-ai · Phase 1 (foundation)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md) — CA-5
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §5 rules 3–5
**Batch:** [`plan-p1-clinical-ai-foundation-batch.md`](../plan-p1-clinical-ai-foundation-batch.md) — FD-4
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-foundation.md`](./EXECUTION-ORDER-p1-clinical-ai-foundation.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — existing proposal components. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)
- [x] **Create new** — shared suggestion parts and audit events

**Current State:**
- ✅ **What exists:** Describe-visit AI groups wait for accept (`VisitDescribeBar.tsx`, rule VNB-D4). The ICD proposal is confirm-to-apply (`frontend/components/cockpit/rx/inputs/DiagnosisAiProposal.tsx`). Complaint refine offers Add, Apply, Dismiss (`subjective/AiRefineProposal.tsx`). Lab extraction has a verify dialog (`objective/LabExtractVerifyDialog.tsx`). Halo Sense inserts with a confirm (`HaloSenseHandoff.tsx`). `audit-logger.ts` logs metadata with `validateNoPHI`.
- ❌ **What's missing:** A shared look and set of states, source links, audit events for each decision, and the Send behaviour.
- ⚠️ **Notes:** Keep each existing flow's behaviour. This is a standard, not a redesign. Source types: the doctor's own words, a transcript moment, a document page, a record entry.

**Scope Guard:**
- Expected files touched: the four existing proposal components, shared suggestion parts, an audit helper, tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_ARCHITECTURE.md](../../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Audit Logging

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — suggestion values in the browser
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No. Audit holds field, action, feature, model, time
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Inventory
- [ ] 1.1 List every AI proposal in the record and how each accepts or rejects

### 2. Standard
- [ ] 2.1 States, visuals distinct from the doctor's own entries, source link, keyboard behaviour

### 3. Adopt
- [ ] 3.1 Each existing proposal uses the standard. No behaviour regression

### 4. Audit
- [ ] 4.1 One event per decision: field, action, feature, model, time. Never the value

### 5. Send
- [ ] 5.1 Pending suggestions at **Send** are discarded with a notice

### 6. Tests
- [ ] 6.1 Each decision writes the right event with no value
- [ ] 6.2 Nothing saves without a doctor action

---

## 📁 Files to Create/Update

- ⚠️ `VisitDescribeBar.tsx`, `DiagnosisAiProposal.tsx`, `AiRefineProposal.tsx`, `LabExtractVerifyDialog.tsx`
- ⚠️ Shared suggestion parts under `frontend/components/cockpit/`
- ⚠️ An audit helper
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Accessibility: focus, keyboard, screen reader, phone width.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every AI suggestion in the record follows one standard and is audited without its value

---

## 🔗 Related Tasks

- `cai-07`, `cai-14`, `cai-19`, `cai-20`, `cai-50`

---

**Last Updated:** 2026-11-26
**Pattern:** `DiagnosisAiProposal.tsx` confirm-to-apply.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
