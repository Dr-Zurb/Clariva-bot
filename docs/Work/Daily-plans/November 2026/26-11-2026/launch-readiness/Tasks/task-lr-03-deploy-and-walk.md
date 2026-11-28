# Task lr-03: Deploy and walk on Render

## 📋 Task Overview

Deploy the backend and frontend from the `lr-01` branch, set the Halo Sense settings, confirm migrations `289` and `290` are in production, and walk the phase 11 streaming gate (`lio-54`) on the hosted app.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 3 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — deployment and the `lio-54` record

**Current State:**
- ✅ **What exists:** Render backend service `backend-77rs`. Needed settings: `OPENAI_LIORA_MODEL=gpt-6.2-sol`, `OPENAI_LIORA_REASONING_EFFORT=low`, `LIORA_ENABLED`. Gate `lio-54` is open: streaming has only been walked on a laptop.
- ❌ **What's missing:** The deploy, the hosted walk, and the record.
- ⚠️ **Notes:** Set the model settings in the same release as the new code; the old build sends parameters `gpt-6.2-sol` rejects. If streaming fails on Render, the panel must fall back to the whole reply (ST-6), not fail.

**Scope Guard:**
- Expected files touched: the `lio-54` task, the Liora program index, `DEPLOYMENT.md` if a step was missing
- No feature changes

**Reference Documentation:**
- [DEPLOYMENT.md](../../../../../../Reference/engineering/operations/DEPLOYMENT.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor's asks
- [ ] **RLS verified?** Y — desk and editor still refused
- [ ] **Any PHI in logs?** No question text in Render logs
- [ ] **External API or AI call?** Y — the test doctor's asks
  - [ ] **Consent + redaction confirmed?** Y — the Halo Sense agreement
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Before deploy
- [ ] 1.1 The owner picks the branch or merged commit
- [ ] 1.2 Settings set on Render
- [ ] 1.3 Check migrations `289` and `290` exist in production. Do not apply without the owner

### 2. Deploy
- [ ] 2.1 Backend, then frontend. Health check returns 200

### 3. Walk
- [ ] 3.1 Every step of `lio-54` on Render. Record times and misses
- [ ] 3.2 Check that compression does not hold back the stream

### 4. Record
- [ ] 4.1 Update `lio-54` and the Liora program index with the date

---

## 📁 Files to Create/Update

- ⚠️ `docs/Work/Daily-plans/November 2026/18-11-2026/liora/p11-streaming/Tasks/task-lio-54-phase-11-gate.md`
- ⚠️ The Liora program README

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- A test doctor only.
- If something fails, roll back to the previous build and record it.

---

## ✅ Acceptance & Verification Criteria

- [ ] Halo Sense runs on Render with the chosen model
- [ ] `lio-54` is walked, or each miss is written down

---

## 🔗 Related Tasks

- `lr-01` — the branch
- `lio-54` — the gate this walks

---

**Last Updated:** 2026-11-26
**Pattern:** The `lio-54` gate steps.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
