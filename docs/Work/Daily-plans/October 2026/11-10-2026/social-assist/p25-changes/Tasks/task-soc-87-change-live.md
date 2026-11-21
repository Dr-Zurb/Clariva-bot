# Task soc-87: Both sheets stay current

## 📋 Task Overview

A row added or ticked on one sheet shows on the other without a reload. This task wires the wake. It does not draw the list.

**Program / Phase:** social-assist · Phase 25 (the change list)
**Batch:** [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md)
**Execution order:** [`EXECUTION-ORDER-p25-social-assist-changes.md`](./EXECUTION-ORDER-p25-social-assist-changes.md)
**Estimated Time:** 3 hours
**Status:** ✅ **COMPLETED** 2026-11-17. A change wakes the open sheet. A new line still loads lines only.

**Change Type:**
- [x] **Update existing** — the review sheet’s live watch, and the client calls for the list

**Current State:**
- ✅ **What exists:** `soc-86` when this task starts. `watchSocialCardTurns` listens to inserts and updates on `social_card_turns` and wakes the open sheet. The publication from `282` is what makes that listen possible. `soc-85` adds the change table to that publication.
- ❌ **What's missing:** A client listen for change rows, and the list and write calls.
- ⚠️ **Notes:** Do not render the strip. `soc-88` does that. A wake refetches the list. It does not carry the words in the live payload.

**Scope Guard:**
- Expected files touched: `social-cards.ts`, the review sheet’s watch, and their tests
- Do not change how lines arrive
- Do not log the text

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — the client reads rows the routes already return
- [x] **RLS verified?** N/A — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The calls
- [ ] 1.1 The doctor and the editor each have list, add, reword, tick, and remove calls, on the routes from `soc-86`
- [ ] 1.2 The review sheet uses the editor calls when the viewer is the editor

### 2. The wake
- [ ] 2.1 The open review listens for a change on this card’s rows, the same way it listens for a line
- [ ] 2.2 A change refetches the list. A line still refetches lines only
- [ ] 2.3 While a tick or a reword from this sheet is in flight, a stale refetch does not put the old row back

### 3. Verification
- [ ] 3.1 A client test: an update wake asks for the list again, and an insert of a line still asks for lines
- [ ] 3.2 The words of a row are not passed into the listen payload

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/social-cards.ts`
- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/watch-turns.test.ts` or a sibling test for the change wake
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialClient.test.tsx` if its partial mock must export the new calls

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-24. Both sheets see one list.
- Follow the existing wake: the publication carries the row, and the client refetches through the API.
- Do not subscribe from the board. Only an open review.

---

## ✅ Acceptance & Verification Criteria

- [ ] One side’s add or tick reaches the other open sheet without a reload
- [ ] A new chat line does not refetch the change list, and a change row does not refetch the lines

---

## 🔗 Related Tasks

- [`task-soc-86-change-routes.md`](./task-soc-86-change-routes.md) — the routes this calls
- [`task-soc-88-change-list.md`](./task-soc-88-change-list.md) — the strip that shows the list

---

**Last Updated:** 2026-11-17
**Pattern:** `watchSocialCardTurns`. Wake, then refetch.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
