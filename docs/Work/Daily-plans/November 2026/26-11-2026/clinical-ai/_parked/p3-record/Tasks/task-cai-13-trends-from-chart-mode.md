# Task cai-13: Trends and timeline from chart mode

## 📋 Task Overview

The record already draws trends and a timeline. Let Halo Sense open them ("show BP trend", "HbA1c over time") and fill any gaps found, without new interpretive text.

**Program / Phase:** clinical-ai · Phase 3 (record)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p3-clinical-ai-record-batch.md`](../plan-p3-clinical-ai-record-batch.md) — RC-2
**Execution order:** [`EXECUTION-ORDER-p3-clinical-ai-record.md`](./EXECUTION-ORDER-p3-clinical-ai-record.md)
**Estimated Time:** 3 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — chart skill and existing chart components

**Current State:**
- ✅ **What exists:** `frontend/components/cockpit/rx/objective/`: `VitalTrendChart.tsx`, `AllVitalTrendsDialog.tsx`, `AnalyteTrendButton.tsx`, `ResultsFlowsheet.tsx`, `WeightBmiTrendChart.tsx`, `GrowthChart.tsx`, `PediatricGrowthChartsSection.tsx`. The consult timeline `frontend/components/patients-v2/ConsultTimelinePane.tsx`.
- ❌ **What's missing:** Opening them from chart mode, and a list of real gaps.
- ⚠️ **Notes:** Growth charts plot against a published reference. Note them for the consultant's register review.

**Scope Guard:**
- Expected files touched: the chart skill, small hooks to open existing charts, tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — stored values
- [ ] **RLS verified?** Y
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — opening charts needs no model
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Open
- [ ] 1.1 Trend questions open the matching existing chart

### 2. Gaps
- [ ] 2.1 List missing measures or views. Build only what the owner approves

---

## 📁 Files to Create/Update

- ⚠️ The chart skill
- ⚠️ Existing chart components (hooks only)
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No new interpretive text.

---

## ✅ Acceptance & Verification Criteria

- [ ] "Show BP trend" opens the existing chart

---

## 🔗 Related Tasks

- `cai-12`

---

**Last Updated:** 2026-11-26
**Pattern:** Existing trend dialogs.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
