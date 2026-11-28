# Task cai-03: Chart mode for Halo Sense

## 📋 Task Overview

Allow Halo Sense on the record in a sealed chat for that patient (CA-2). Chart skills read only the chart facts and draft fields they declare, masked before the model.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md) — CA-2, CA-6
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-4, REG-5
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-2
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 8 hours
**Status:** ✅ CODED 26 Nov 2026. A chart skill may open only on the visit page. Every other one-patient page stays closed, including for that skill. The chart chat is separate from the Social chat and clears when the visit unmounts. Chart facts are masked. The browser walk is `cai-57`.

**Change Type:**
- [x] **Update existing** — the page wall, the skill loader, the panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `/dashboard/appointments/:id` is a one-patient page where Halo Sense is not offered (`backend/src/services/liora/pages.ts`, `frontend/lib/liora/page-map.ts`). `loadLioraSkills` in `rules.ts` refuses the `one-patient` class. `useHaloSensePanel.ts` closes her on one-patient pages. The Social chat lives in shell memory (`lio-41`). `patient-chart-service.ts` reads allergies, conditions, and vitals with `doctor_id` enforced.
- ❌ **What's missing:** Chart mode, a chart-facts provider, sealing rules, and the revised wall.
- ⚠️ **Notes:** This revises the wall v1 LI-8 locked. Record it in Liora `v1.md` with the date. The one-patient class stays refused for every non-chart skill. The record's own entry points come from `cai-52`.

**Scope Guard:**
- Expected files touched: `pages.ts`, `page-map.ts`, `rules.ts`, `registry.ts`, a chart-facts provider, `useHaloSensePanel.ts`, tests, `CONTRACTS.md`, Liora `v1.md`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Data Handling
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-4
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the draft prescription and the patient's record
- [ ] **RLS verified?** Y — the asking doctor's appointment and patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked chart facts
  - [ ] **Consent + redaction confirmed?** Y — clinical agreement (`cai-02`), the consent mode decided in `cai-01`, the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N — the chart chat is not stored

---

## ✅ Task Breakdown

### 1. Allow
- [x] 1.1 Chart mode only when the switch, the agreement, and the consent mode allow it

### 2. Sealed chat
- [x] 2.1 Fresh per patient, apart from the Social chat, cleared on leaving. No notes, no social skills

### 3. Chart facts
- [x] 3.1 A provider returning only declared facts for that appointment's patient, masked, never logged

### 4. Wall
- [x] 4.1 Only chart skills may declare the one-patient class

### 5. Tests
- [x] 5.1 No cross-patient facts
- [x] 5.2 Social chat untouched
- [x] 5.3 A non-chart skill with the class still fails to load

---

## 📁 Files to Create/Update

- ⚠️ Halo Sense core files listed above
- ⚠️ Tests
- ⚠️ `CONTRACTS.md`
- ⚠️ `docs/Work/Product plans/liora/v1.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Reuse `patient-chart-service.ts` reads.
- The core never names a chart skill.

---

## ✅ Acceptance & Verification Criteria

- [x] Chart mode opens only when allowed, is sealed, and reads only declared facts

---

## 🔗 Related Tasks

- `cai-52`, `cai-05`, `cai-55`

---

**Last Updated:** 2026-11-26
**Pattern:** Halo Sense skill slots and providers (`lio-03`, `lio-11`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
