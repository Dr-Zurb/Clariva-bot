# Task cai-32: Staging environment with synthetic patients

## 📋 Task Overview

A separate staging environment (its own database, backend, and frontend) where regulated modules can run, holding synthetic patients only.

**Program / Phase:** clinical-ai · Phase q0 (licence lock and staging)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q0-clinical-ai-lock-batch.md`](../plan-q0-clinical-ai-lock-batch.md) — LK-2
**Execution order:** [`EXECUTION-ORDER-q0-clinical-ai-lock.md`](./EXECUTION-ORDER-q0-clinical-ai-lock.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — staging services and a synthetic data loader

**Current State:**
- ✅ **What exists:** `DEPLOYMENT.md` lists staging only "if applicable". Production runs on Render with Supabase. Migrations live in `backend/migrations/`.
- ❌ **What's missing:** Staging services, a staging database, and a loader for synthetic patients.
- ⚠️ **Notes:** The owner creates the services and the database. Staging uses its own AI keys and its own logins. Nothing from production is copied.

**Scope Guard:**
- Expected files touched: deploy settings, a loader script, `DEPLOYMENT.md`

**Reference Documentation:**
- [DEPLOYMENT.md](../../../../../../../../Reference/engineering/operations/DEPLOYMENT.md)
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Environments & Secrets

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — synthetic only
- [ ] **RLS verified?** Y — same policies as production
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Services
- [ ] 1.1 Staging database with all migrations applied
- [ ] 1.2 Staging backend and frontend with their own settings and keys

### 2. Data
- [ ] 2.1 A loader that creates synthetic doctors and patients from the case library (`cai-33`)

### 3. Guard
- [ ] 3.1 A visible "Staging — synthetic data" banner
- [ ] 3.2 A check that refuses to load data that looks real (for example, a real phone format with a production patient id)

---

## 📁 Files to Create/Update

- ⚠️ Deploy settings
- ⚠️ A synthetic data loader under `backend/scripts/`
- ⚠️ `DEPLOYMENT.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No production data, ever.
- Separate keys and logins from production.

---

## ✅ Acceptance & Verification Criteria

- [ ] Staging runs end to end with synthetic patients only

---

## 🔗 Related Tasks

- `cai-33`

---

**Last Updated:** 2026-11-26
**Pattern:** The production deploy in `DEPLOYMENT.md`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
