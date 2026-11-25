# Task lio-53: The panel shows the stream

## 📋 Task Overview

The panel reads the stream from `lio-51` and fills in her reply as it arrives. The dots show until the first words. **Stop** ends it. If a stream cannot start, the panel asks the old way.

**Program / Phase:** liora · Phase 11 (streaming)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-9
**Batch:** [`plan-p11-liora-streaming-batch.md`](../plan-p11-liora-streaming-batch.md) — ST-2, ST-3, ST-4, ST-6
**Execution order:** [`EXECUTION-ORDER-p11-liora-streaming.md`](./EXECUTION-ORDER-p11-liora-streaming.md)
**Estimated Time:** 4 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — the panel and the API client. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Since 25 Nov, `send` in `HaloSensePanel.tsx` adds the doctor's message at once, shows `ThinkingDots`, and adds the reply when `askHaloSense` resolves. **Stop** aborts the fetch and marks the message **Stopped.** After phase 9, the chat lives in the shell, replies are formatted (`lio-42`), and the view follows only at the bottom (`lio-45`).
- ❌ **What's missing:** Reading events, a reply that grows, replacement when the final text differs, and the fallback.
- ⚠️ **Notes:** The thread is `aria-live="polite"`. A screen reader must not read every piece. Announce the reply once it is done.

**Scope Guard:**
- Expected files touched: `frontend/lib/liora/api.ts`, `HaloSensePanel.tsx`, tests
- The 25 Nov send behaviour and the phase 9 behaviour keep working

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the stream from `lio-51`
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the reply, in memory
- [ ] **RLS verified?** N/A — the same login
- [ ] **Any PHI in logs?** No. No piece is logged to the console
- [ ] **External API or AI call?** Y — the same ask, streamed
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Reading
- [ ] 1.1 A client in `api.ts` reads the events with the Bearer token and an abort signal
- [ ] 1.2 **Sent as** shows under the doctor's message when the first event carries it

### 2. Showing
- [ ] 2.1 Dots until the first words. Then the reply grows in place, formatted as it grows
- [ ] 2.2 The final reply replaces the streamed text when it differs. A link and a note proposal appear after the words
- [ ] 2.3 Asks left updates from the end event

### 3. Stopping and failing
- [ ] 3.1 **Stop** aborts the read. Words already shown stay, marked **Stopped.**, with **Try again**
- [ ] 3.2 If a stream cannot start, the panel asks the non-streamed way once
- [ ] 3.3 An error event marks the message as today, with **Try again**

### 4. Accessibility
- [ ] 4.1 The reply is announced once, when done, not piece by piece

### 5. Tests
- [ ] 5.1 A fake stream fills the reply in order
- [ ] 5.2 A different final text replaces the streamed one
- [ ] 5.3 Stop mid-stream keeps the words and marks the message
- [ ] 5.4 A stream that fails to start falls back to the whole reply

---

## 📁 Files to Create/Update

- ⚠️ `frontend/lib/liora/api.ts`
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Consume the event shapes from `CONTRACTS.md` only.

---

## ✅ Acceptance & Verification Criteria

- [ ] A coach reply fills in locally, and Stop keeps what was shown

---

## 🔗 Related Tasks

- [`task-lio-45-scroll-and-width.md`](../../p9-chat-feel/Tasks/task-lio-45-scroll-and-width.md) — the follow rule
- [`task-lio-52-server-stream.md`](./task-lio-52-server-stream.md)

---

**Last Updated:** 2026-11-25
**Pattern:** `send` in `HaloSensePanel.tsx`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
