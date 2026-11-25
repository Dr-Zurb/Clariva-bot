# Task lio-52: The server streams coach text

## 📋 Task Overview

Build the server side of the design from `lio-51`: coach text streams from the model to the client, every check still runs on the whole reply, and a stop or dropped connection ends the model call.

**Program / Phase:** liora · Phase 11 (streaming)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-9
**Batch:** [`plan-p11-liora-streaming-batch.md`](../plan-p11-liora-streaming-batch.md) — ST-1…ST-7, and its **Design** section
**Execution order:** [`EXECUTION-ORDER-p11-liora-streaming.md`](./EXECUTION-ORDER-p11-liora-streaming.md)
**Estimated Time:** 6 hours
**Status:** ✅ Coded 25 Nov 2026. JSON ask unchanged. Eval recorded below. Gate `lio-54` is not walked.

**Change Type:**
- [x] **Update existing** — the ask path, the coach, the controller, and the route. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `askHaloSense` in `ask.ts` runs: one-patient wall, switch, agreement, daily limit, skill, mask and redaction, model, reply check, count, audit. `answer.ts` sits in front for the Social board. The coach replies as JSON. Audit rows hold skill, classes, model, tokens, reply kind, outcome, and mask counts.
- ✅ **What's in:** The stream path, abort, and the compression bypass. Proven by `stream.test.ts` (12 passed) and the JSON eval (28 pass, 0 miss, 20 read this). A live walk is `lio-54`, on Render.
- ⚠️ **Notes:** Keep the order of checks before the model exactly as it is. A failure before the model sends one error event and counts nothing, as today.

**Scope Guard:**
- Expected files touched: `ask.ts`, `answer.ts`, `skills/coach.ts`, `config/openai.ts` if a stream helper belongs there, `liora-controller.ts`, `routes/api/v1/liora.ts`, `backend/src/index.ts` only for the compression bypass, tests, eval runner if its path changes
- The non-streamed ask still works and the eval uses it

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the stream from `lio-51`
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the same ask data
- [x] **RLS verified?** Y — doctor only. Desk and editor refused before any event
- [x] **Any PHI in logs?** No. No streamed text is logged
- [x] **External API or AI call?** Y — one streamed call
  - [x] **Consent + redaction confirmed?** Y — the mask and redaction run before the model, unchanged
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Before the model
- [x] 1.1 The same checks in the same order. A refusal ends the stream with one error event and is not counted
- [x] 1.2 **Sent as** goes out first when the question was masked

### 2. The stream
- [x] 2.1 Coach text pieces go out as the model writes them, with no JSON or machinery visible
- [x] 2.2 Other skills send the final events with no text pieces
- [x] 2.3 Compression does not hold the pieces back

### 3. After the model
- [x] 3.1 The whole reply runs through every check that runs today, including the link and the note
- [x] 3.2 The final reply event carries the checked reply. If it differs from what streamed, it says so
- [x] 3.3 The ask is counted and audited with token counts from the finished call

### 4. Stopping
- [x] 4.1 A closed connection ends the model call. The ask counts if the model was called, as now
- [x] 4.2 Nothing keeps running after the client is gone

### 5. Tests
- [x] 5.1 Events arrive in the documented order for a coach reply and for an app-help reply
- [x] 5.2 A reply the checks reject ends with the fallback line
- [x] 5.3 An aborted request stops the model double
- [x] 5.4 Desk and editor get an error before any event. No text in logs
- [x] 5.5 `npm run liora:eval` still passes. 25 Nov 2026: 28 pass, 0 miss, 20 read this, exit 0. Same totals as phase 10.

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/ask.ts`, `answer.ts`, `skills/coach.ts`
- ⚠️ `backend/src/controllers/liora-controller.ts`, `backend/src/routes/api/v1/liora.ts`
- ⚠️ `backend/src/index.ts` (compression bypass only)
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Controllers orchestrate. The stream's rules live in services.
- Use the existing OpenAI client and Halo Sense model settings.

---

## ✅ Acceptance & Verification Criteria

- [x] Coach text streams in the unit tests, every check holds, and Stop ends the call. The hosted walk is `lio-54` and is not done.

---

## 🔗 Related Tasks

- [`task-lio-51-stream-design-and-contract.md`](./task-lio-51-stream-design-and-contract.md)
- [`task-lio-53-panel-stream.md`](./task-lio-53-panel-stream.md)

---

**Last Updated:** 2026-11-25
**Pattern:** `askHaloSense` in `ask.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
