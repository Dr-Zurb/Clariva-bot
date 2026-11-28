# Task cai-59: The visit chat as a conversation

## 📋 Task Overview

Rebuild the inside of the visit's Halo Sense panel on the shared chat pieces, so it reads like a chat: bubbles, a thinking indicator, starter chips, a clean message box, and a retry on the message that failed. The sheet and the pane keep sharing one conversation.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record) · visit chat rework, planned 28 Nov 2026
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-6, §5 rule 8
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-2, AG-4, AG-14, AG-17
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 5 hours
**Status:** ✅ CODED 28 Nov 2026. Visit chat is live on Test Dummy. Failed send, starter wrap at 390 px, and the newest-message scroll were walked the same day.

**Change Type:**
- [x] **Update existing** — the visit chat panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `frontend/components/clinical-ai/ChartSensePanel.tsx` (186 lines) is used by the side sheet (`ChartSenseHost.tsx`) and by the `halo-sense` pane (`frontend/lib/patient-profile/v3/cockpit-tabs.tsx`). Turns live in `frontend/lib/cockpit/chart-chat-store.ts`. The panel sends through `askChartSense` and stages operations through `chart-change-store.ts`. The auto-apply setting is `directChartApplyEnabled` / `setDirectChartApply`: off by default and kept on this browser.
- ❌ **What's missing:**
  - Turns are plain `You:` and `Halo Sense:` lines, and Halo Sense's lines are muted grey.
  - There is no empty state, no starter, and no thinking indicator. The whole box greys out while waiting.
  - A failure is one red line at the bottom, with no retry.
  - The composer has a jargon checkbox above a 3-row box, plus text buttons for Send and "Open as a pane".
  - A disabled box does not say why.
  - No tests cover this panel.
- ⚠️ **Notes:** The 28 Nov 2026 screenshot shows "hey" and "bruh" both answered by the same grey line, with the chart behind dimmed. The overlay is `cai-61`. The line is `cai-62`. The change card is `cai-60`. Until `cai-60` lands, keep the existing Accept all, Review, Reject all, and Undo buttons, placed under the newest Halo Sense reply.

**Scope Guard:**
- No change to what is sent to the server, the request shape, or the chat's lifetime (AG-2: fresh per patient, cleared on leaving, never saved, never the Social chat).
- Out of scope: streaming text, ratings, copy buttons, edit-and-resend, voice (AG-11), saved history.
- Expected files touched: `ChartSensePanel.tsx`, `chart-chat-store.ts` if a failed turn needs marking, new tests under `frontend/components/clinical-ai/__tests__/`. ≤ 5 files.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — display of the open visit only
- [x] **Any PHI in logs?** No. Chat text never goes to the console, analytics, or error reports.
- [x] **External API or AI call?** N — same call as today, with no new fields
- [x] **Retention / deletion impact?** N — the chat stays unsaved

---

## ✅ Task Breakdown

### 1. Conversation
- [x] 1.1 The doctor's messages are right-hand bubbles. Halo Sense's replies are on the left, with the sparkles mark, in normal text colour.
- [x] 1.2 The newest message scrolls into view when it arrives
- [x] 1.3 The thinking indicator shows under the doctor's message while the reply is on its way. The doctor can keep typing, and Send waits.
- [x] 1.4 A failed send marks that message "Didn't send" with **Try again**. Try again sends the same text and does not add a second copy of the message. The red line at the bottom goes.

### 2. Empty state and starters
- [x] 2.1 An empty chat shows one line, "What should I write on this visit?", and three chips: **Same as last time**, **The usual for …**, **Remove the …**
- [x] 2.2 A tap fills the message box and puts the cursor where the doctor types next. A tap never sends.
- [x] 2.3 No chip names a medicine, dose, test, or diagnosis (REG-6, §5 rule 8)
- [x] 2.4 Each chip, once completed, matches a shape the chart eval already covers: `last-visit`, `usual`, `remove-cbc`. If a chip is changed later, its shape must be covered first.

### 3. Message box and controls
- [x] 3.1 Use the shared message box from `cai-58`. Keep the current placeholder.
- [x] 3.2 A slim row at the top of the panel, in both the sheet and the pane, holds:
  - [x] 3.2.1 an **Auto-apply** switch, with a one-line explanation: a one-line instruction is applied at once, and Undo stays. Default and storage are unchanged (AG-4, owner decision 4).
  - [x] 3.2.2 one icon button to dock as a pane or open as a sheet, with a label that says which
- [x] 3.3 Remove the checkbox and the "Open as a pane" text button
- [x] 3.4 The privacy line moves under the message box, in small text: "Stays on this visit. Not saved." Add no masking claim to it.
- [x] 3.5 When Halo Sense can't take a message, the box says why in place, using the reason the host already has (for example "Clinical AI is off." or "Agree to clinical AI before asking on a visit.")

### 4. Focus and phone
- [x] 4.1 Opening the chat puts focus in the message box. Closing it returns focus to the button or command that opened it. This closes the focus item left open in `cai-52` 5.1.
- [x] 4.2 At 390 px wide, the chips wrap, the message box stays above the keyboard, and nothing scrolls sideways

### 5. Verification
- [x] 5.1 Tests: empty state and chips (fill, do not send); Enter sends; thinking indicator; Try again without a duplicate; disabled reason; sheet and pane show the same turns; leaving the visit clears the chat
- [x] 5.2 Frontend type-check and lint
- [x] 5.3 Browser, dummy patient only: desktop sheet, docked pane, and 390 px. Send "hey", a fever line, and a failed send (stop the backend), then compare against the 28 Nov screenshot.

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/clinical-ai/ChartSensePanel.tsx` — rebuilt on the shared pieces
- ⚠️ `frontend/lib/cockpit/chart-chat-store.ts` — only if a failed turn needs marking
- ❌ `frontend/components/clinical-ai/__tests__/` — MISSING

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One conversation per patient, whichever host shows it (AG-2)
- No clinical claim in any copy, starter, or empty state (REG-6)
- Follow the shared pieces and tokens from `cai-58`. No second chat style.
- No chat text in logs (COMPLIANCE.md)

---

## ✅ Acceptance & Verification Criteria

- [x] The visit chat reads as a chat: bubbles, thinking indicator, starters, and a clean box
- [x] Starters fill the box and never send, and name no medicine, dose, test, or diagnosis
- [x] A failed send can be retried from the message without a duplicate
- [x] The tests above pass. The browser check is recorded in Notes with the date.

---

## 📝 Notes

28 Nov 2026, Test Dummy visit. Desktop sheet sits beside the chart. "The usual for …" filled the box and did not send. "hey" and "thanks" showed in both the sheet and the pane. The fever line produced a 6-row card. At 390 px the sheet is full screen and modal, the message box sits under the thread, and the page does not scroll sideways. On an empty chat at that width the pane chips wrapped to two rows, and a starter filled the box without sending. Stopping the whole backend unmounted the visit, so the failed send was the next ask only: one "hey", "Didn't send", Try again, then one "hey" and the greeting. Typing stays enabled while a reply is on the way; that was confirmed in the panel test, and the live replies returned before a snapshot could show the thinking dots. The greeting sat inside the thread after it arrived.

---

## 🔗 Related Tasks

- [`cai-58`](./task-cai-58-shared-chat-pieces.md) — shared pieces this task uses
- [`cai-60`](./task-cai-60-change-card-in-chat.md) — replaces the interim buttons with the change card
- [`cai-61`](./task-cai-61-sheet-without-overlay.md) — removes the dark overlay
- `cai-52` — the entry, sheet, and pane this panel sits in

---

**Last Updated:** 2026-11-28
**Pattern:** Today's Halo Sense panel through the shared pieces.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
