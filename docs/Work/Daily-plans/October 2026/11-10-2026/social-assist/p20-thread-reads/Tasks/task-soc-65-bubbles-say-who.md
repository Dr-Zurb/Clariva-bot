# Task soc-65: Lines that say who wrote them

## 📋 Task Overview

Your own lines sit on the right in a light tint of the primary color. The other person’s sit on the left in grey. Lines from one person within 5 minutes form a group, with the other person’s name above it and one time under the last line. The editor’s sheet gets a header saying who they are working with. A screen reader hears that a new line arrived, without the words.

**Program / Phase:** social-assist · Phase 20 (the thread reads like a chat)
**Batch:** [`plan-p20-social-assist-thread-reads-batch.md`](../plan-p20-social-assist-thread-reads-batch.md)
**Execution order:** [`EXECUTION-ORDER-p20-social-assist-thread-reads.md`](./EXECUTION-ORDER-p20-social-assist-thread-reads.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-12. Own lines use a light primary tint. The other person’s lines stay grey, with their name above the group and one time under the last line. The editor’s header says “With the doctor”. A new line is announced once, without the words.

**Change Type:**
- [x] **Update existing** — the thread list on the review sheet

**Current State:**
- ✅ **What exists:** Lines are placed by `data-review-side`: yours on the right, the other person’s on the left. Both use `bg-muted`. An unsent line has a red border and Retry. The time under each line comes from `formatTime`. The doctor’s header says “With” the editor’s name. A new line from the other person raises the count on **Latest**.
- ❌ **What's missing:** A different look for each side. Groups. A name above the other person’s lines. A header on the editor’s sheet. An announcement for screen readers.
- ⚠️ **Notes:** The editor’s card response does not carry the doctor’s name. Show “With the doctor” unless the name is already in that response. If it needs a field, stop and raise it.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx`, `review-thread.ts`, and their tests
- No API change
- Times, frames, and the Resource pointer inside a line stay as they are

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **RLS verified?** N/A — screen only
- [x] **Any PHI in logs?** No. The announcement does not read the words
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Two sides
- [ ] 1.1 Your own saved lines: right, a light primary tint
- [ ] 1.2 The other person’s lines: left, grey
- [ ] 1.3 An unsent line stays on your side with its red border and Retry
- [ ] 1.4 Both look right in light and dark, and pass contrast

### 2. Groups
- [ ] 2.1 Lines from the same person, less than 5 minutes apart and on the same day, form a group
- [ ] 2.2 Lines inside a group sit closer together
- [ ] 2.3 One time sits under the last line of a group
- [ ] 2.4 The other person’s name sits above their group. Your own groups have no name
- [ ] 2.5 The grouping rule is a pure function in `review-thread.ts`

### 3. Header and announcement
- [ ] 3.1 The editor’s sheet has a header: “With the doctor”, or the doctor’s name if the card response already has it
- [ ] 3.2 A new line from the other person is announced as “New message from” their name, once, without the words

### 4. Verification
- [ ] 4.1 A test of the grouping rule: 4 minutes apart groups, 6 minutes apart does not, a writer change breaks the group, midnight breaks the group
- [ ] 4.2 A sheet test sees your line on the right and the other person’s on the left, with different classes
- [ ] 4.3 A sheet test sees one time per group
- [ ] 4.4 A sheet test sees the editor’s header

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/review-thread.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__/review-thread.test.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-13 and CH-14.
- Use the theme tokens. No new color.
- Keep `data-review-side`. Tests and the gate use it.

---

## ✅ Acceptance & Verification Criteria

- [ ] At a glance, a person can tell their lines from the other person’s
- [ ] A run of short lines reads as one group

---

## 🔗 Related Tasks

- [`task-soc-66-day-lines.md`](./task-soc-66-day-lines.md) — day lines between groups
- [Phase 16](../../p16-editor-thread/) — the two sides

---

**Last Updated:** 2026-11-12
**Pattern:** The thread list already on the sheet
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
