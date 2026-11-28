# Task cai-31: The licence lock

## 📋 Task Overview

A code-level wall: each regulated module has a switch, and production refuses to turn it on unless that module's registration or licence number is recorded. The server checks at start-up and fails fast. Production builds show no entry point.

**Program / Phase:** clinical-ai · Phase q0 (licence lock and staging)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-2, REG-5
**Batch:** [`plan-q0-clinical-ai-lock-batch.md`](../plan-q0-clinical-ai-lock-batch.md) — LK-1
**Execution order:** [`EXECUTION-ORDER-q0-clinical-ai-lock.md`](./EXECUTION-ORDER-q0-clinical-ai-lock.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — module switches and a start-up check
- [x] **Update existing** — `assertProductionEnvSafety`. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `backend/src/config/env.ts` validates settings with Zod and has `assertProductionEnvSafety`, which fails fast on unsafe production settings. `NODE_ENV` is `development`, `production`, or `test`. Feature switches follow the `LIORA_ENABLED` pattern.
- ❌ **What's missing:** Per-module switches, recorded numbers, the start-up refusal, and a build-time guard for the browser.
- ⚠️ **Notes:** Modules to cover from the start: clinical summary, guideline options, interaction and dose checks, differential suggestions, next-test suggestions. A recorded number is only valid for the module it was granted for.

**Scope Guard:**
- Expected files touched: `config/env.ts`, a module registry, the browser flag, tests, `DEPLOYMENT.md`

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../../Reference/engineering/development/STANDARDS.md) — validated config only
- [DEPLOYMENT.md](../../../../../../../../Reference/engineering/operations/DEPLOYMENT.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Switches
- [ ] 1.1 One switch per regulated module, off by default
- [ ] 1.2 A setting for each module's registration or licence number

### 2. Start-up
- [ ] 2.1 In production, any switch on without its number stops the server with a clear message

### 3. Browser
- [ ] 3.1 Production builds include no entry point for a module whose switch is off

### 4. Docs
- [ ] 4.1 `DEPLOYMENT.md` explains the lock and who may record a number (the owner, after grant)

### 5. Tests
- [ ] 5.1 Production plus switch on plus no number: start-up fails
- [ ] 5.2 Development and test: allowed
- [ ] 5.3 A number for one module does not unlock another

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/config/env.ts`
- ⚠️ A regulated-module registry
- ⚠️ The browser flag file
- ⚠️ Tests
- ⚠️ `docs/Reference/engineering/operations/DEPLOYMENT.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- `process.env` only through validated config.
- The lock cannot be bypassed by a browser flag alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] Production cannot run a regulated module without its recorded number

---

## 🔗 Related Tasks

- Every q2 and q3 task builds behind this

---

**Last Updated:** 2026-11-26
**Pattern:** `assertProductionEnvSafety` in `config/env.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
