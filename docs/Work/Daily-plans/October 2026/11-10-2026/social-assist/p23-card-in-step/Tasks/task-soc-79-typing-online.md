# Task soc-79: Typing and the online dot (optional)

## 📋 Task Overview

While both sheets are open on the same card, each side sees a dot when the other person is there, and “typing…” while they type. Typing clears 5 seconds after the last key. No words cross. This task is optional and can be skipped.

**Program / Phase:** social-assist · Phase 23 (the card stays in step, optional)
**Batch:** [`plan-p23-social-assist-card-in-step-batch.md`](../plan-p23-social-assist-card-in-step-batch.md)
**Execution order:** [`EXECUTION-ORDER-p23-social-assist-card-in-step.md`](./EXECUTION-ORDER-p23-social-assist-card-in-step.md)
**Estimated Time:** 4 hours
**Status:** ⏸ **SKIPPED** 2026-11-13. Not built.

**Decision:** Text consult’s presence channel is public (`text-presence:{sessionId}`, no private flag). Anyone with the anon key and the topic can join. A card id is in the editor URL and the doctor’s link, so copying that channel would show who is on the card. A private channel needs Realtime Authorization, which this repo treats as a hard stop. Typing and the online dot stay out.

**Change Type:**
- [x] **Update existing** — the review sheet and the live watcher

**Current State:**
- ✅ **What exists:** Text consult sends typing and presence: `TYPING_IDLE_MS` (3 seconds), `TYPING_BROADCAST_THROTTLE_MS` (1 second), `TYPING_VISIBILITY_CAP_MS` (5 seconds), and `PRESENCE_CHANNEL_PREFIX` in `TextConsultRoom.tsx`. The review watcher sets the login and joins again (`soc-60`).
- ❌ **What's missing:** Typing and presence on the review sheet.
- ⚠️ **Notes:** Before writing, find out who may join text consult’s presence channel. If anyone with the public key and the channel name can join, decide in close review whether the card channel copies that or needs a private channel with its own access rule. A private channel adds a policy. Record the decision here.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx`, `social-cards.ts`, their tests, and a migration only if close review chooses a private channel
- No words in any signal
- No “last seen” time stored anywhere

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — nothing stored, unless close review chooses a private channel policy
- [x] **RLS verified?** Y — close review decides who may join the channel
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Decide
- [ ] 1.1 Record who may join text consult’s presence channel today
- [ ] 1.2 Close review picks the channel for the card. Record the decision here

### 2. Presence
- [ ] 2.1 A dot near the header while the other person’s sheet is open on this card
- [ ] 2.2 It goes when their sheet closes or their tab is hidden for a while

### 3. Typing
- [ ] 3.1 “typing…” under the thread while the other person types
- [ ] 3.2 Sent at most once a second. Cleared 3 seconds after the last key. Hidden after 5 seconds with no update
- [ ] 3.3 Sending a line clears it at once

### 4. Verification
- [ ] 4.1 A test: typing sends at most once a second
- [ ] 4.2 A test: the indicator hides after 5 seconds with no update
- [ ] 4.3 A test: no signal carries the words

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts`
- ⚠️ Their tests
- ❌ The next migration only if close review chooses a private channel

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-31.
- Copy text consult’s timing. Do not invent new numbers.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each side knows when the other is there and typing
- [ ] No words cross

---

## 🔗 Related Tasks

- [`task-soc-60-live-carries-login.md`](../../p19-thread-live/Tasks/task-soc-60-live-carries-login.md)

---

**Last Updated:** 2026-11-13
**Pattern:** Typing and presence in `TextConsultRoom.tsx`
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
