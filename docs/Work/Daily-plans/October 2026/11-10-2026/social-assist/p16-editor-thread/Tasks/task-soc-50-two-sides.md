# Task soc-50: Each person sees their own side

## 📋 Task Overview

The editor answers in the same box the doctor already uses. Their line sits on their side. The doctor’s line sits on the other side. The same is true when the doctor is looking.

**Program / Phase:** social-assist · Phase 16 (the editor replies)
**Batch:** [`plan-p16-social-assist-editor-thread-batch.md`](../plan-p16-social-assist-editor-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p16-social-assist-editor-thread.md`](./EXECUTION-ORDER-p16-social-assist-editor-thread.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-07. The editor’s page reuses Review. Their line is on their side. Mark ready stays off that page.

**Change Type:**
- [x] **Update existing** — Review already lists lines, and the editor already opens the card

**Current State:**
- ✅ **What exists:** Review shows the words, the times, the frames, a Resource pointer, and the time the line was saved. An unsent line can be retried. Every line is aligned to the right. The editor’s page has the file and Resources, and no message box.
- ❌ **What's missing:** The two sides, and that box on the editor’s page.
- ⚠️ **Notes:** Reuse Review. Do not build a second chat. Hide **Mark ready** when the viewer is the editor. The note stays off their page.

**Scope Guard:**
- Expected files touched: Review’s alignment, the editor’s open page, and their tests
- Do not add a caption field, an upload of the next cut, or **Mark ready** for the editor
- Do not log the message text
- `/desk`, `/dashboard`, and `/admin` still send an editor back to `/editor`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — this task shows lines `soc-49` already stores
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The two sides
- [x] 1.1 On the doctor’s Review, the doctor’s line stays on their side and the editor’s line is on the other side
- [x] 1.2 On the editor’s page, the editor’s line is on their side and the doctor’s line is on the other side
- [x] 1.3 The time the line was saved sits under it. The words, the times, the frames, and a Resource pointer stay inside the line

### 2. The editor’s box
- [x] 2.1 The editor uses the same box: times at the cursor, **From here**, **To here**, up to six frames, and one Resource already on the card
- [x] 2.2 A failed send stays unsent. Retry stores it once. Discard puts it back in the box
- [x] 2.3 There is no **Mark ready**, no caption field, and no upload of the next cut
- [x] 2.4 The note is not on the page. The page stays under `/editor`

### 3. Verification
- [x] 3.1 A test places an editor line on the other side for the doctor, and on their own side for the editor
- [x] 3.2 A test renders the editor’s box and finds no **Mark ready**, caption field, or cut upload
- [x] 3.3 A test keeps an unsent editor line and retries it once

---

## 📁 Files to Create/Update

- ⚠️ Review, so the side follows who wrote the line and who is looking
- ⚠️ The editor’s open page, reusing that screen
- ⚠️ Tests for the two sides and the hidden actions

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-12 and EL-13. CH-1 and CH-4 stay.
- Do not mount the board or the Making sheet for the editor.
- Do not add mail, a live subscription, or an unread badge.

---

## ✅ Acceptance & Verification Criteria

- [x] Each person sees their own line on their side
- [x] The editor can send from the same box
- [x] **Mark ready**, the caption, and the next cut stay off the editor’s page

---

## 🔗 Related Tasks

- [`task-soc-49-editor-sends.md`](./task-soc-49-editor-sends.md)
- [`task-soc-37-sent-lines.md`](../../p13-thread/Tasks/task-soc-37-sent-lines.md)
- [`task-soc-51-phase-16-gate.md`](./task-soc-51-phase-16-gate.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED
