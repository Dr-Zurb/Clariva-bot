# Task soc-64: Phase 19 gate

## 📋 Task Overview

Walk the thread with a dummy doctor and a dummy editor in two browsers side by side. Confirm every line arrives within 2 seconds, that a network drop loses nothing, and that a reload does not download the pictures again.

**Program / Phase:** social-assist · Phase 19 (every line arrives)
**Batch:** [`plan-p19-social-assist-thread-live-batch.md`](../plan-p19-social-assist-thread-live-batch.md)
**Execution order:** [`EXECUTION-ORDER-p19-social-assist-thread-live.md`](./EXECUTION-ORDER-p19-social-assist-thread-live.md)
**Estimated Time:** 1 hour, plus one hour with both sheets left open
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** Phases 16–18 let the doctor and the editor write on one card.
- ❌ **What's missing:** A walk with both windows visible and neither clicked.
- ⚠️ **Notes:** Dummy card only. Do not post. Do not write an email, a password, or a token into this file. Migration `282` must be applied. 13 Nov 2026: the API was down, then it came back. `/dashboard/social` opened on the sign-in page. No lines were sent. This gate stays pending.

**Scope Guard:**
- Do not click Empty bin
- Do not connect Instagram
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy editor, a dummy card, and its lines. No patient record
- [x] **RLS verified?** Y — `282` only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — clear the dummy card’s handoff after the walk so its lines go

---

## ✅ Task Breakdown

### 1. Live
- [ ] 1.1 Doctor in one browser, editor in another, both sheets on Review, side by side
- [ ] 1.2 The editor’s `phx_join` for `social-card-turns` carries `access_token`
- [ ] 1.3 Ten lines each way, neither window clicked. Each appears within 2 seconds, once
- [ ] 1.4 A line with a time and a frame arrives the same way

### 2. Drops
- [ ] 2.1 The editor goes offline for 30 seconds. The doctor sends two lines. Both appear within 5 seconds of the network coming back
- [ ] 2.2 “Reconnecting…” appears during the drop and clears after
- [ ] 2.3 Both sheets stay open for more than an hour. A line still arrives live, and the pictures still show

### 3. Cost
- [ ] 3.1 During ten checks, Network shows no second download of a picture already on screen

### 4. Close
- [ ] 4.1 Clear the dummy card’s handoff
- [ ] 4.2 Mark this task, the batch gate, and the program index with the date of the walk
- [ ] 4.3 Do not write the email, the password, or a token here

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, and the program index — the date of the walk, after it passes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-8…12.
- A failed step stays unchecked. Do not mark the gate from the unit tests alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate is checked only after this walk
- [ ] Nothing was sent to Instagram

---

## 🔗 Related Tasks

- [`task-soc-60-live-carries-login.md`](./task-soc-60-live-carries-login.md)
- [`task-soc-61-catch-up.md`](./task-soc-61-catch-up.md)
- [`task-soc-62-only-new-lines.md`](./task-soc-62-only-new-lines.md)
- [`task-soc-63-reconnecting-line.md`](./task-soc-63-reconnecting-line.md)

---

**Last Updated:** 2026-11-13
**Pattern:** The phase 18 gate, for delivery
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
