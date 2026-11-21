# Task soc-51: Phase 16 gate

## 📋 Task Overview

A signed-in walk. The editor sends one line with a time. The doctor sees it on the other side and answers. The editor sees that answer on their other side. Nothing is posted.

**Program / Phase:** social-assist · Phase 16 (the editor replies)
**Batch:** [`plan-p16-social-assist-editor-thread-batch.md`](../plan-p16-social-assist-editor-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p16-social-assist-editor-thread.md`](./EXECUTION-ORDER-p16-social-assist-editor-thread.md)
**Estimated Time:** 1 hour
**Status:** ✅ **COMPLETED** 2026-11-07. The signed-in walk passed. The dummy editors, their logins, and the dummy card are gone.

**Change Type:**
- [x] **Update existing** — confirm `soc-48` through `soc-50`

**Current State:**
- ✅ **What exists:** The role, the send, and the two sides landed 7 Nov 2026. Migration `280` is applied. The walk on 7 Nov 2026 sent one timed line, a doctor reply, and a failed send on each side.
- ❌ **What's missing:** Nothing in this phase.
- ⚠️ **Notes:** Do not write the password or the email into this file. An unsent line sits on the sender’s side and is marked with that person. The saved editor line is marked editor. Phase 17 was walked 7 Nov 2026.

**Scope Guard:**
- Expected files touched: ≤ 2 (the batch plan’s gate checkboxes, and this file)
- Do not call Instagram
- Do not leave the editor signed in
- Remove the dummy editor and the dummy card before leaving

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — dummy lines from the editor and the doctor, on a card with a file that is not a patient
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — both dummy editors, their logins, and the dummy card were removed

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 Hand a dummy Making card, with a file that is not a patient, to an editor created in Staff
- [x] 1.2 That editor sends one line with a time. It sits on their side, with the time it was saved under it
- [x] 1.3 The doctor sees that line on the other side. The doctor’s own line stays on the doctor’s side
- [x] 1.4 The editor sees the doctor’s line on the other side
- [x] 1.5 A failed send stays unsent. Retry stores it once
- [x] 1.6 There is no **Mark ready**, no caption field, and no upload of the next cut
- [x] 1.7 A second editor of the same doctor cannot read the thread
- [x] 1.8 Remove the dummy editor and the dummy card

### 2. Record
- [x] 2.1 Check the gate boxes on the batch plan
- [x] 2.2 Note any residual here. Do not record the email or the password. An unsent line is on the sender’s side and is marked with that person. A typed-name card had no editor lines. The existing receptionist row was left in place.

---

## 📁 Files to Create/Update

- ⚠️ [`plan-p16-social-assist-editor-thread-batch.md`](../plan-p16-social-assist-editor-thread-batch.md) — gate checkboxes
- ⚠️ This file — status and the date

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-11 through EL-13.
- Dummy card and dummy editor only.
- Do not post. Do not upload the next cut.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate
- [x] The dummy editor and the dummy card are removed
- [x] The password is not in this file

---

## 🔗 Related Tasks

- [`task-soc-48-who-wrote-the-line.md`](./task-soc-48-who-wrote-the-line.md)
- [`task-soc-49-editor-sends.md`](./task-soc-49-editor-sends.md)
- [`task-soc-50-two-sides.md`](./task-soc-50-two-sides.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED 2026-11-07
