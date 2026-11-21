# Task lio-04: The ask route

## 📋 Task Overview

The doctor's question goes to one route. The route checks who is asking, whether Liora is on, whether they agreed, and whether they have asks left today. Then the core runs the skill, and the reply comes back as text, a draft, or a link. Each ask is counted and audited without its words.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 6 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Create new** — four routes, Liora's config, and her switch

**Current State:**
- ✅ **What exists:**
  - `getOpenAIClient` and the per-task config pattern in `config/openai.ts`. Each chart parser has its own model and token limit.
  - `redactPhiForAI` in `services/ai-service.ts`.
  - `logAuditEvent` in `utils/audit-logger.ts`, which takes a user id and checks metadata for PHI.
  - `authenticateToken` refuses staff and editor logins unless a route opts in.
  - The per-user limiter pattern in `middleware/rate-limiters.ts`.
  - The `*_ENABLED` switch pattern in `config/env.ts`.
- ❌ **What's missing:** The routes, Liora's model setting, the server switch, and the limits.
- ⚠️ **Notes:** Needs the records from `lio-02` and the core from `lio-03`. Do not route through the chart parsers' config.

**Scope Guard:**
- Expected files touched: a route file and its registration in `routes/api/v1/index.ts`, a controller, the Liora service from `lio-03`, `config/env.ts`, `config/openai.ts`, `rate-limiters.ts`, `backend/.env.example`, tests, and `CONTRACTS.md`
- No screen

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [CODING_WORKFLOW.md](../../../../../../../Reference/engineering/development/CODING_WORKFLOW.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the agreement and the daily count from `lio-02`
- [ ] **RLS verified?** Y — from `lio-02`. The routes use the server's access, scoped to the doctor
- [ ] **Any PHI in logs?** No. No words in any log
- [ ] **External API or AI call?** Y
  - [ ] **Consent + redaction confirmed?** Y — the agreement is required before any call, and `redactPhiForAI` runs on every piece of text sent
- [ ] **Retention / deletion impact?** N — beyond `lio-02`

---

## ✅ Task Breakdown

### 1. Switch and config
- [ ] 1.1 A server switch, off by default, in validated config. When it is off, status says so and the other routes refuse
- [ ] 1.2 Her own model and token limit, set like the chart parsers. She does not inherit the reply-tier model (LI-14)
- [ ] 1.3 From config: the daily limit (provisional default 50) and the number of earlier messages sent with each ask (default 6)
- [ ] 1.4 Every new setting is listed in `backend/.env.example`

### 2. Status and the agreement (FR-1)
- [ ] 2.1 `GET /api/v1/liora/status`: whether she is on, whether the doctor has agreed to the current wording, and how many asks are left today
- [ ] 2.2 `POST /api/v1/liora/agreement`: records the agreement with the current wording version
- [ ] 2.3 `DELETE /api/v1/liora/agreement`: records that the doctor turned her off. The next ask is refused until they agree again

### 3. Asking
- [ ] 3.1 `POST /api/v1/liora/ask`. Zod checks the question, the page key, an optional short page summary, and the earlier messages, each with a limit on length or count
- [ ] 3.2 The checks run in the FR-3 order, and the first refusal stops the ask
- [ ] 3.3 A request from a one-patient page key is refused before anything else happens
- [ ] 3.4 Over the limit: a plain message with the reset time. Nothing goes to the model (FR-4)
- [ ] 3.5 The model fails or times out: a plain message. The ask is counted only if the model was called
- [ ] 3.6 A short per-minute limit per doctor, using the existing limiter pattern

### 4. Records
- [ ] 4.1 One audit event per ask, carrying the doctor id, skill key, page kind, the data classes handed over, model, tokens, whether redaction ran, reply kind, and success or failure. No words
- [ ] 4.2 The daily count goes up by one ask, with its tokens
- [ ] 4.3 Nothing the doctor typed, and nothing the model wrote, is stored or logged anywhere. That includes request logs and error messages

### 5. Contract and tests
- [ ] 5.1 `CONTRACTS.md` names the four routes and their shapes
- [ ] 5.2 Staff and editor logins are refused on all four routes
- [ ] 5.3 Each refusal is tested: switch off, no agreement, an old wording version, over the limit, and a one-patient page
- [ ] 5.4 Redaction runs before the model. A test sends a phone number and an email address, and checks that neither reaches the model call
- [ ] 5.5 A reply outside the skill's declared kinds is dropped
- [ ] 5.6 The audit metadata holds no words

---

## 📁 Files to Create/Update

- ❌ `backend/src/routes/api/v1/liora.ts`
- ⚠️ `backend/src/routes/api/v1/index.ts`
- ❌ `backend/src/controllers/liora-controller.ts`
- ⚠️ `backend/src/services/liora/` — from `lio-03`
- ⚠️ `backend/src/config/env.ts`, `backend/src/config/openai.ts`, `backend/.env.example`
- ⚠️ `backend/src/middleware/rate-limiters.ts`
- ❌ Controller and service tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Zod in the controller before the service. `asyncHandler`, typed `AppError` subclasses, and the canonical response helpers. No try/catch in controllers (STANDARDS).
- No `process.env` outside validated config.
- Metadata only in audit (COMPLIANCE §D and §G). Validate the AI reply before returning it (COMPLIANCE §G).
- The request logger must not record the ask body. Check how it treats other healthcare routes.

---

## ✅ Acceptance & Verification Criteria

- [ ] All four routes work for the doctor and refuse everyone else
- [ ] Every refusal in section 3 is tested
- [ ] Redaction, the count, and the audit happen on every ask that reaches the model
- [ ] No words in any log, record, or error
- [ ] `CONTRACTS.md` matches the routes

---

## 📝 Notes

**Model:** Grok, high effort. This is the external-AI boundary.

---

## 🔗 Related Tasks

- [`task-lio-02-agreement-and-daily-count.md`](./task-lio-02-agreement-and-daily-count.md) — the records
- [`task-lio-03-skill-slots.md`](./task-lio-03-skill-slots.md) — the core this route calls
- [`task-lio-07-panel-talks.md`](./task-lio-07-panel-talks.md) — the panel that calls this route

---

**Last Updated:** 2026-11-18
**Pattern:** The visit-narrative extract route: its limiter, its audit, and its own model config.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
