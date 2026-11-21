# Task soc-72: The “New” divider and the Mark ready check

## 📋 Task Overview

Opening a card with unread lines lands on a “New” divider above the first unread line, not at the bottom. **Mark ready** with unread editor lines asks once before the card moves.

**Program / Phase:** social-assist · Phase 21 (seen and unread)
**Batch:** [`plan-p21-social-assist-thread-seen-batch.md`](../plan-p21-social-assist-thread-seen-batch.md)
**Execution order:** [`EXECUTION-ORDER-p21-social-assist-thread-seen.md`](./EXECUTION-ORDER-p21-social-assist-thread-seen.md)
**Estimated Time:** 3 hours
**Status:** ✅ **COMPLETED** 2026-11-12. Opening a card with unread lines lands on New and stays there until the sheet closes. Mark ready asks once when the editor’s lines are unread. Confirm moves the card. Cancel leaves it in Making. Gate `soc-73` is not walked.

**Change Type:**
- [x] **Update existing** — the review sheet, and **Mark ready**

**Current State:**
- ✅ **What exists:** Opening Review starts at the latest line (CH-3). The read times arrive with the list (`soc-69`). The sheet marks lines read at the bottom (`soc-70`). **Mark ready** is on Draft and on Review.
- ❌ **What's missing:** A divider, a landing spot above it, and a check before **Mark ready**.
- ⚠️ **Notes:** The divider uses the read time from when the sheet opened, so it stays put while the person reads.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx`, the **Mark ready** handler in `SocialCardPanel.tsx`, and their tests
- **Mark ready** keeps doing exactly what it does today after the person confirms
- The editor still has no **Mark ready**

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **RLS verified?** N/A — screen only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — **Mark ready** still clears what it clears today

---

## ✅ Task Breakdown

### 1. The divider
- [ ] 1.1 Opening a card with unread lines shows a “New” line above the first one
- [ ] 1.2 The sheet lands there, not at the bottom
- [ ] 1.3 The divider stays until the sheet closes
- [ ] 1.4 With nothing unread, the sheet opens at the latest line, as today

### 2. Mark ready
- [ ] 2.1 With unread editor lines, **Mark ready** asks once: the editor sent lines the doctor has not read. Mark ready anyway?
- [ ] 2.2 Confirming marks the card ready. Cancelling leaves it in Making
- [ ] 2.3 With nothing unread, **Mark ready** works as today, with no question

### 3. Verification
- [ ] 3.1 A test: unread lines land on the divider
- [ ] 3.2 A test: no unread lines land at the bottom with no divider
- [ ] 3.3 A test: **Mark ready** asks when there are unread editor lines, and not otherwise

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/SocialCardPanel.tsx` — the **Mark ready** handler only
- ⚠️ Their tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-21 and CH-23.
- Reuse the confirm pattern the sheet already uses. Do not add a new dialog component.
- `SocialCardPanel.tsx` is already very large. Add only the check.

---

## ✅ Acceptance & Verification Criteria

- [ ] A person returning to a card starts at what they have not read
- [ ] The doctor does not mark a card ready past an unread editor line by accident

---

## 🔗 Related Tasks

- [`task-soc-70-seen.md`](./task-soc-70-seen.md)

---

**Last Updated:** 2026-11-12
**Pattern:** The unread divider in a messaging app
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
