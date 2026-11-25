# Task lio-51: Stream design and contract

## 📋 Task Overview

Decide how a streamed coach reply travels from the model to the panel, write it down in the batch plan, and add it to `CONTRACTS.md`. No product code in this task.

**Program / Phase:** liora · Phase 11 (streaming)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-9
**Batch:** [`plan-p11-liora-streaming-batch.md`](../plan-p11-liora-streaming-batch.md) — ST-1…ST-7
**Execution order:** [`EXECUTION-ORDER-p11-liora-streaming.md`](./EXECUTION-ORDER-p11-liora-streaming.md)
**Estimated Time:** 3 hours
**Status:** ✅ Done 25 Nov 2026. The owner said to move to the next phase. That is the contract approval.

**Change Type:**
- [x] **Update existing** — the batch plan and `CONTRACTS.md`

**Current State:**
- ✅ **What exists:** `POST /api/v1/liora/ask` returns one JSON body: `reply`, `asksLeft`, `resetsAt`, and `sentAs` when masked. The coach's model output is JSON. `callLioraModel` in `ask.ts` calls Chat Completions without streaming, with `reasoning_effort` and `max_completion_tokens`. The panel calls the API through `authorizedFetch` with a Bearer token, so the browser's `EventSource` cannot be used as is. `compression` runs on every route over 1 KB. A rate limiter (`lioraAskLimiter`) guards the ask.
- ❌ **What's missing:** A transport, an event list, the coach's streamable format, and the abort, compression, and fallback rules.
- ⚠️ **Notes:** `AI_AGENT_RULES.md` requires explicit approval for a contract change. The owner reads this task's output before `lio-52` starts.

**Scope Guard:**
- Expected files touched: `plan-p11-liora-streaming-batch.md` (a **Design** section), `CONTRACTS.md`
- No product code

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI, AI Audit Requirements, Logging
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the same ask data, delivered in pieces
- [x] **RLS verified?** Y — same login checks before any event
- [x] **Any PHI in logs?** No. The design states that no streamed text is logged
- [x] **External API or AI call?** Y — the same model call, streamed
  - [x] **Consent + redaction confirmed?** Y — all checks before the model are unchanged
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Transport
- [x] 1.1 Choose the transport (for example, server-sent events over a POST read with `fetch`) and the route (a new route, or the ask with a header). Write why
- [x] 1.2 How the response bypasses or flushes `compression`
- [x] 1.3 How a dropped connection or Stop aborts the model call, and how the limiter treats a stream

### 2. Events
- [x] 2.1 The ordered events and their fields: start (with **Sent as**), text pieces, the final reply (kind, text, link, note), the end (asks left, reset), and an error
- [x] 2.2 What the client does when the final text differs from what streamed

### 3. The coach's format
- [x] 3.1 How the coach writes so the words can stream with no JSON visible, while the link and the note still arrive whole and checked
- [x] 3.2 What happens when the model breaks that format: the whole reply is parsed the old way, or the fallback line replaces it

### 4. Which skills stream
- [x] 4.1 Coach text only. Every other skill sends the final events with no text pieces

### 5. Records
- [x] 5.1 Write the design in the batch plan under **Design**
- [x] 5.2 Add the stream to `CONTRACTS.md`. The owner approves the wording. Record the date

---

## 📁 Files to Create/Update

- ⚠️ `plan-p11-liora-streaming-batch.md`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Prefer the simplest transport the hosted server and the browser both handle well.
- Every check that runs today still runs on the whole reply.

---

## ✅ Acceptance & Verification Criteria

- [x] The design answers every item above, and the owner has approved the contract

---

## 🔗 Related Tasks

- [`task-lio-52-server-stream.md`](./task-lio-52-server-stream.md) · [`task-lio-53-panel-stream.md`](./task-lio-53-panel-stream.md)

---

**Last Updated:** 2026-11-25
**Pattern:** The Halo Sense section of `CONTRACTS.md`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
