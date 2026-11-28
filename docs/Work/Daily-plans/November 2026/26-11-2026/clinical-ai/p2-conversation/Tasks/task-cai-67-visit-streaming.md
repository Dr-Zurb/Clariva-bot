# Task cai-67: Streaming in the visit chat

## 📋 Task Overview

The visit chat streams like Today's chat. Words appear as the model writes them, one checked sentence at a time. The change card appears when the reply is complete. The doctor can stop a reply.

**Program / Phase:** clinical-ai · Phase 2 (Halo Sense that talks)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Batch:** [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md) — CV-9
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./EXECUTION-ORDER-p2-clinical-ai-conversation.md)
**Estimated Time:** 5 hours
**Status:** ✅ CODED 28 Nov 2026. Owner review.

**Change Type:**
- [x] **Update existing** — the visit ask and the visit panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - **The stream.** `POST /api/v1/liora/ask` streams when the request accepts `text/event-stream`, with the events `start`, `text`, `reply`, `end`, and `error`. CONTRACTS.md has the order.
  - **Coach only.** In `ask.ts`, only the coach streams. `streamLioraModel` uses `CoachStreamHold` (`backend/src/services/liora/stream-format.ts`) to hold back the JSON trailer.
  - **Today's browser side.** `frontend/lib/liora/api.ts` `streamHaloSenseAsk` reads the stream and falls back to JSON. Today's panel shows Stop while it streams.
  - **The visit panel.** It uses `askChartSense`, a single JSON request, and shows the thinking dots until the whole reply arrives.
- ❌ **What's missing:** Visit streaming, a sentence-level hold, and Stop in the visit chat.

**Scope Guard:**
- Today's streaming behaves exactly as now
- Expected files touched:
  - backend: `ask.ts`, `stream-format.ts` or a sibling for the visit hold, `stream.ts`
  - frontend: `client.ts`, `ChartSensePanel.tsx`
  - `CONTRACTS.md` and tests

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the stream events
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No. Stream events are not logged.
- [ ] **External API or AI call?** Y — same call as `cai-66`, streamed
  - [ ] **Consent + redaction confirmed?** Y — unchanged
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Server
- [ ] 1.1 The visit ask streams with the existing event protocol
- [ ] 1.2 A sentence is sent as a `text` event only after it passes the `cai-65` sentence check. A sentence that trips is never sent.
- [ ] 1.3 The structured part never streams as words
- [ ] 1.4 `reply` carries the checked reply, changes included. Add `replaced` when the final words differ from what was sent.
- [ ] 1.5 A stopped visit ask counts against the visit allowance (`cai-63`) and returns no changes. This matches Today's stopped ask.

### 2. Browser
- [ ] 2.1 The visit panel streams through the same reader Today uses, and falls back to JSON the same way
- [ ] 2.2 Words appear as they arrive. The thinking dots show until the first sentence.
- [ ] 2.3 The change card appears after `reply`. On `replaced`, the shown words are swapped for the final words.
- [ ] 2.4 Send becomes Stop while streaming. After Stop, the doctor's message stays and nothing is staged.

### 3. Docs
- [ ] 3.1 `CONTRACTS.md`, stream section: the visit page streams, `text` events are whole checked sentences, and the event order

### 4. Verification
- [ ] 4.1 Tests: event order for a visit reply; a tripped sentence is never emitted; the `replaced` flag; Stop counts and stages nothing; the JSON fallback
- [ ] 4.2 Backend and frontend type-check for touched files, and lint
- [ ] 4.3 Browser, dummy patient only: a long dictation and a clinical question. Record time to first sentence (p50 of 10 asks) in Notes. The target is under 3 seconds. It is not a hard gate.

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/ask.ts`, `backend/src/services/liora/stream.ts`, `backend/src/services/liora/stream-format.ts` (or a visit sibling)
- ⚠️ `frontend/lib/clinical-ai/client.ts`, `frontend/components/clinical-ai/ChartSensePanel.tsx`
- ⚠️ `CONTRACTS.md`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Nothing reaches the browser before the server check (CV-3, CV-9)
- Reuse Today's stream reader and the shared chat pieces (AG-14). Do not fork them.

---

## ✅ Acceptance & Verification Criteria

- [x] Visit replies stream sentence by sentence, and the change card follows
- [x] No unchecked sentence is ever sent
- [x] Stop works and is counted

---

## 📝 Notes

28 Nov 2026, dummy visit, ten asks. Time to the first `text` event, milliseconds: 1260, 1335, 1395, 1440, 1517, 1566, 1653, 1906, 2243, 2478. Median about 1.5 seconds. Under the 3 second target. A clinical question streamed the facts line and staged nothing. "Add cough for 2 days." streamed, then the change card showed one complaint. That card was rejected. Stop during "good night" kept the doctor's message and staged nothing.

---

## 🔗 Related Tasks

- [`cai-65`](./task-cai-65-reply-safety-check.md) — the sentence check
- [`cai-66`](./task-cai-66-model-first-turn.md) — the turn this streams

---

**Last Updated:** 2026-11-28
**Pattern:** Today's coach stream and `CoachStreamHold`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
