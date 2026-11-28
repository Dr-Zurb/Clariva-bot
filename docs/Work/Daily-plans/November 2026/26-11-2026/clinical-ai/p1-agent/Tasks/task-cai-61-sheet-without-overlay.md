# Task cai-61: Halo Sense sheet without the dark overlay

## 📋 Task Overview

On a desktop, the Halo Sense sheet sits beside the chart with no dark overlay. The chart stays visible, scrolls, and takes clicks and typing while the chat is open, so the doctor sees accepted changes land. Every other side sheet keeps the overlay.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record) · visit chat rework, planned 28 Nov 2026
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-1, AG-16
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 3 hours
**Status:** ✅ CODED 28 Nov 2026. Desktop Halo Sense has no overlay. The chart scrolled and took text with the sheet open. Previous Rx stays modal. Phone Halo Sense is full screen.

**Change Type:**
- [x] **Update existing** — the shared side sheet gains an opt-in mode. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `frontend/components/patient-profile/SideSheetHost.tsx` shows one sheet at a time, at a fixed width. It adds a dark blurred backdrop and marks the sheet as a modal dialog. Esc anywhere closes it, a backdrop click closes it, and page scroll is locked. This is DL-4 from the cockpit side-sheet work (`cv2-09`, `cce-01`).
  - `frontend/lib/patient-profile/aux-surfaces.ts` defines `SideSheetDefinition`, with `canDock` reserved and ignored.
  - `frontend/components/clinical-ai/ChartSenseHost.tsx` opens Halo Sense at 480 px, and full width at 640 px or less.
- ❌ **What's missing:** A sheet cannot be opened without the overlay. With Halo Sense open, the chart is dark and cannot be used.
- ⚠️ **Notes:** This is an exception to DL-4 for one sheet. Previous Rx and every other sheet stay modal. The sheet still covers the right 480 px. The docked pane stays the way to see the chat with nothing covered. Pushing the chart aside is not in this task.

**Scope Guard:**
- Other sheets' behaviour is unchanged
- Expected files touched: `SideSheetHost.tsx`, `aux-surfaces.ts`, `ChartSenseHost.tsx`, `docs/Reference/product/cockpit/COCKPIT.md`, and tests. ≤ 5 files plus tests.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md) — side sheet host

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Opt-in mode on the shared sheet
- [x] 1.1 A sheet can ask to open without the overlay. A sheet that does not ask behaves exactly as today.
- [x] 1.2 In that mode:
  - [x] 1.2.1 There is no backdrop, and the chart is not dimmed or blurred
  - [x] 1.2.2 Page scroll is not locked
  - [x] 1.2.3 A click on the chart does not close the sheet
  - [x] 1.2.4 Esc closes the sheet only when focus is inside it. Esc in the chart still does what it does in the chart.
  - [x] 1.2.5 The sheet is a labelled region, not a modal dialog, and Tab can move between the chart and the chat
- [x] 1.3 The header close button still closes it

### 2. Halo Sense uses it
- [x] 2.1 On a desktop, Halo Sense opens in this mode
- [x] 2.2 At 640 px or less it stays full screen and modal, as today
- [x] 2.3 Closing it returns focus to the button or command that opened it

### 3. Docs
- [x] 3.1 Note the Halo Sense exception in the side-sheet part of `docs/Reference/product/cockpit/COCKPIT.md`, linked to AG-16

### 4. Verification
- [x] 4.1 Tests: a default sheet still has the backdrop, closes on Esc and on an outside click, and locks scroll. The Halo Sense desktop sheet has none of these and closes on Esc only from inside.
- [x] 4.2 Frontend type-check and lint
- [x] 4.3 Browser, dummy patient only: with Halo Sense open on a desktop, scroll the chart, type in a section, and accept a change. Watch it land. Open Previous Rx and confirm it still has the overlay.

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/patient-profile/SideSheetHost.tsx`
- ⚠️ `frontend/lib/patient-profile/aux-surfaces.ts`
- ⚠️ `frontend/components/clinical-ai/ChartSenseHost.tsx`
- ⚠️ `docs/Reference/product/cockpit/COCKPIT.md`
- ⚠️ Side sheet tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Default sheet behaviour (DL-4) must not change for any existing caller
- Keyboard and screen reader use must work in both modes (FRONTEND_STANDARDS.md)

---

## ✅ Acceptance & Verification Criteria

- [x] On a desktop, the chart stays visible and usable with Halo Sense open
- [x] Every other sheet still has the overlay
- [x] On a phone, Halo Sense is full screen as before
- [x] COCKPIT.md records the exception

---

## 📝 Notes

28 Nov 2026, Test Dummy, desktop width 1440. The sheet was a region with no backdrop. The describe box took text while the sheet stayed open. Esc inside the sheet closed it and returned focus to the Halo Sense toolbar button. Esc in the describe box left the sheet open. Previous Rx opened as a dialog with the dark overlay. At 390 px, reopening Halo Sense made a full-screen dialog with a backdrop. The dashboard shell already sets body overflow to hidden, so the sheet is not what locks the page. Subjective scrolled from 0 to 200 with the sheet open, and the describe box took "chart still types" and was cleared. Accepting the metformin change from the card wrote 500 mg BID on Plan while Halo Sense stayed open. The page then read Saved.

---

## 🔗 Related Tasks

- `cai-52` — the sheet and the pane
- [`cai-59`](./task-cai-59-visit-chat-conversation.md) — the panel inside this sheet

---

**Last Updated:** 2026-11-28
**Pattern:** `SideSheetHost` (DL-4), with an opt-in exception.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
