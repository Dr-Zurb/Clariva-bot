# Task soc-43: Phase 14 gate

## 📋 Task Overview

A signed-in walk. The doctor creates an editor with a dummy email. That person sees **Cards with you** and cannot open the desk or the board. Nothing is handed over and nothing is sent.

**Program / Phase:** social-assist · Phase 14 (editor login)
**Batch:** [`plan-p14-social-assist-editor-login-batch.md`](../plan-p14-social-assist-editor-login-batch.md)
**Execution order:** [`EXECUTION-ORDER-p14-social-assist-editor-login.md`](./EXECUTION-ORDER-p14-social-assist-editor-login.md)
**Estimated Time:** 1 hour
**Status:** ✅ **COMPLETED** 2026-11-06. The dummy editor was suspended, refused, then deleted. The receptionist reached Check-in on 7 Nov 2026, and the doctor was signed back in. That desk row is still active.

**Change Type:**
- [x] **Update existing** — confirm `soc-40` through `soc-42`

**Current State:**
- ✅ **What exists:** The seat, the create form, and the empty page, once those tasks have landed.
- ❌ **What's missing:** One walk in the browser.
- ⚠️ **Notes:** Do not mark this done from unit tests alone. Do not write the password or the email into this file.

**Scope Guard:**
- Expected files touched: ≤ 2 (the batch plan’s gate checkboxes, and this file)
- Do not call Instagram
- Do not leave the editor signed in on a shared machine

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy staff login in the doctor’s own practice
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — the dummy editor was suspended, then deleted

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 From Staff, create an editor with a dummy email. The password appears once
- [x] 1.2 Sign in as that editor. The page is **Cards with you** and it says there is nothing there yet
- [x] 1.3 Open the desk and the board. Both return to that page
- [x] 1.4 Sign back in as the doctor. The receptionist path to the desk still works
- [x] 1.5 Suspend or delete the dummy editor. They can no longer stay on the page

### 2. Record
- [x] 2.1 Check the gate boxes on the batch plan
- [x] 2.2 Note any residual here. Do not record the email or the password

On 7 Nov 2026 the receptionist signed in and stayed on Check-in. The doctor was signed back in afterward. The receptionist row is still active and was not edited. After suspend, the editor session was refused and returned to login. The login was then deleted. A later sign-in says there is no account. Admin conversion and a second practice are covered by the unit tests, not by this walk. No card was handed over. Nothing was sent.

---

## 📁 Files to Create/Update

- ⚠️ [`plan-p14-social-assist-editor-login-batch.md`](../plan-p14-social-assist-editor-login-batch.md) — gate checkboxes
- ⚠️ This file — status and the date

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-1 through EL-7.
- Dummy email only. Do not use a real person’s inbox.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate. Admin conversion and a used email stay the unit tests.
- [x] The dummy editor is suspended or deleted
- [x] The password is not in this file

---

## 🔗 Related Tasks

- [`task-soc-40-editor-seat.md`](./task-soc-40-editor-seat.md)
- [`task-soc-41-create-login.md`](./task-soc-41-create-login.md)
- [`task-soc-42-empty-home.md`](./task-soc-42-empty-home.md)

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
