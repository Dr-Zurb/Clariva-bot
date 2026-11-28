# Task cai-26: Software inventory

## 📋 Task Overview

List third-party software the clinical features depend on (libraries, AI models, speech models, cloud services) with versions and known risks, and generate a software bill of materials automatically.

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md)
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — an inventory and an SBOM script

**Current State:**
- ✅ **What exists:** `package.json` files for backend and frontend. The vendor register (`lr-02`).
- ❌ **What's missing:** The inventory, the SBOM generation, and vulnerability monitoring notes.
- ⚠️ **Notes:** The guidance asks for an SBOM kept up to date.

**Scope Guard:**
- Expected files touched: `docs/Reference/quality/SOFTWARE_INVENTORY.md`, a script, CI step if available

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §7

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. List
- [ ] 1.1 Clinical-path libraries, models, services with version and purpose

### 2. SBOM
- [ ] 2.1 A script that writes the SBOM for both apps

### 3. Watch
- [ ] 3.1 How vulnerabilities are checked and recorded

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/SOFTWARE_INVENTORY.md`
- ⚠️ An SBOM script

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Generated, not hand-maintained, where possible.

---

## ✅ Acceptance & Verification Criteria

- [ ] One command produces the SBOM

---

## 🔗 Related Tasks

- `cai-30`

---

**Last Updated:** 2026-11-26
**Pattern:** Existing scripts in `backend/scripts/`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
