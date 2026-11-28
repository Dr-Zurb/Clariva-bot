# Task cai-58: Shared chat pieces for Halo Sense

## 📋 Task Overview

Today's Halo Sense and the visit chat should look like one product. Move the thinking dots, the message rows, the message box, and the starter chip row out of Today's panel into shared pieces that both chats use. Today's chat looks and behaves exactly as it does now.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record) · visit chat rework, planned 28 Nov 2026
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-14
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 3 hours
**Status:** ✅ CODED 28 Nov 2026. Shared pieces are in use. Today's Halo Sense was walked the same day.

**Change Type:**
- [x] **Update existing** — Today's panel moves to shared pieces. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `frontend/components/liora/HaloSensePanel.tsx` (1,283 lines) draws its own thinking dots (`ThinkingDots`), the doctor's right-hand bubble, Halo Sense's left-hand reply column, the starter suggestion buttons, follow-up pills, and the rounded message box with a round send and stop button. Seven test files in `frontend/components/liora/__tests__/` cover that panel.
- ❌ **What's missing:** None of these pieces is shared. `frontend/components/clinical-ai/ChartSensePanel.tsx` draws plain `You:` and `Halo Sense:` lines instead.
- ⚠️ **Notes:** `cai-52` said to reuse the panel's conversation UI in the record and not fork it. The build forked a bare panel. This task makes reuse possible. It does not touch the visit chat. `cai-59` does that.

**Scope Guard:**
- Presentational pieces only. No change to Today's sending, streaming, stop, edit-last, rating, memory, limits, or agreement.
- Expected files touched: `HaloSensePanel.tsx`, new shared files beside it under `frontend/components/liora/`, their tests. ≤ 5 files.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — display only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — no change to what is sent
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Shared pieces
- [x] 1.1 Thinking indicator: three dots, still when the doctor prefers less motion, and announced as "Halo Sense is thinking"
- [x] 1.2 Message rows: the doctor's message as a bubble on the right; Halo Sense's reply on the left with the sparkles mark. The caller supplies what goes inside each row.
- [x] 1.3 Message box: rounded, starts one line high, grows to a set height, round send button inside. Enter sends and Shift+Enter starts a new line. It can show a disabled state with a reason. The caller can add a stop state and extra keys (Today uses Arrow Up to edit the last message).
- [x] 1.4 Starter chip row: pill buttons that wrap. The caller decides what a tap does.

### 2. Today's panel uses them
- [x] 2.1 Today's panel replaces its own copies with the shared pieces
- [x] 2.2 No visible change on Today. The existing liora tests pass without changing what they expect.

### 3. Verification
- [x] 3.1 Frontend type-check, lint, and `components/liora/__tests__`
- [x] 3.2 New tests for the shared pieces: Enter and Shift+Enter, disabled with a reason, reduced motion, screen-reader labels
- [x] 3.3 Browser: on Today, send, stop, edit the last message, tap a starter, and rate a reply. Each looks and works as before.

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSensePanel.tsx` — uses the shared pieces
- ❌ Shared chat pieces under `frontend/components/liora/` — MISSING
- ❌ Tests for the shared pieces — MISSING

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the existing `components/ui` primitives and tokens. No new colours.
- The pieces know nothing about a patient, a chart, or the social board. They render what the caller passes.
- Keyboard and screen reader behaviour must match or beat Today's current panel.

---

## ✅ Acceptance & Verification Criteria

- [x] Today's chat is unchanged to the doctor
- [x] Existing liora tests pass with their expectations unchanged
- [x] The shared pieces have their own tests
- [x] No chat text reaches the console or analytics

---

## 📝 Notes

28 Nov 2026. Shared pieces live in `frontend/components/liora/chat-pieces.tsx`. Today's panel uses them. Focused Vitest: 14 files, 83 tests passed, including the liora folder, with no expectation changes. ESLint is clean on the touched files. `tsc` is clean on the new pieces. `HaloSensePanel.tsx` still has one pre-existing `Set` spread error at the title picker (already in HEAD).

Today's Halo Sense, same day: the fee starter sent, Stop showed "Stopped." and Try again, Edit message replaced it with the invoices question, the reply was "Your invoices are in Settings → Billing.", and Thumbs up stayed pressed. "That thumb was not saved." did not appear.

## 🔗 Related Tasks

- `cai-52` — asked for one conversation UI and no fork
- [`cai-59`](./task-cai-59-visit-chat-conversation.md) — the visit chat moves onto these pieces

---

**Last Updated:** 2026-11-28
**Pattern:** Today's Halo Sense panel (`components/liora/HaloSensePanel.tsx`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
