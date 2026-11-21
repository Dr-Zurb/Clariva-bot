# Task soc-47: Phase 15 gate

## 📋 Task Overview

A signed-in walk. The doctor hands one Making card to an editor they created. That person sees it, plays the file, and opens Resources. Another editor does not see it. Nothing is sent.

**Program / Phase:** social-assist · Phase 15 (the card they were given)
**Batch:** [`plan-p15-social-assist-editor-card-batch.md`](../plan-p15-social-assist-editor-card-batch.md)
**Execution order:** [`EXECUTION-ORDER-p15-social-assist-editor-card.md`](./EXECUTION-ORDER-p15-social-assist-editor-card.md)
**Estimated Time:** 1 hour
**Status:** ✅ **COMPLETED** 2026-11-06. Walked on the running app after migration `279`.

**Change Type:**
- [x] **Update existing** — confirm `soc-44` through `soc-46`

**Current State:**
- ✅ **What exists:** The handoff, the list, and the open page, once those tasks have landed.
- ❌ **What's missing:** One walk in the browser.
- ⚠️ **Notes:** Do not mark this done from unit tests alone. Do not write the password or the email into this file. Use a dummy card, not a real patient file.

**Scope Guard:**
- Expected files touched: ≤ 2 (the batch plan’s gate checkboxes, and this file)
- Do not call Instagram
- Do not leave the editor signed in
- Clear the handoff, or delete the dummy editor, before leaving

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — one dummy Making card handed to a dummy editor
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — both dummy editors removed, and the dummy card deleted

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 From Making, hand a dummy card to an editor created in Staff. The card shows that name
- [x] 1.2 Sign in as that editor. The card is on **Cards with you**
- [x] 1.3 Open it. The file plays, or the page says there is no file yet. Resources open. The note is absent
- [x] 1.4 There is no message box, no upload, and no **Mark ready**
- [x] 1.5 A second editor of the same doctor does not see the card
- [x] 1.6 Clear the handoff or remove the dummy editor. The card leaves **Cards with you**

### 2. Record
- [x] 2.1 Check the gate boxes on the batch plan
- [x] 2.2 Note any residual here. Do not record the email or the password

The dummy card had no file and no resources. The open page said there is no file yet, and Resources said there were none. The note was not on the page. The second editor’s list was empty, and the same address said the card is not with them. A Making card that only had a typed name was on neither list.

Both dummy editors were removed from Staff, and their logins were deleted. A later sign-in did not get in. The dummy card was deleted, then removed from the bin. No editor was left signed in. Nothing was sent.

The dev server had to be restarted before the handoff was accepted.

On 7 Nov 2026 a later dummy card had a non-patient file and one photo. The editor’s list showed it, the file played, and the photo opened. That card and that editor were then removed.

---

## 📁 Files to Create/Update

- ⚠️ [`plan-p15-social-assist-editor-card-batch.md`](../plan-p15-social-assist-editor-card-batch.md) — gate checkboxes
- ⚠️ This file — status and the date

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-8 through EL-10.
- Dummy card and dummy editor only.
- Do not send a review message. Do not post.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate. On 7 Nov 2026 a later dummy file played, and a photo resource opened.
- [x] The dummy handoff is cleared, or the dummy editor is removed
- [x] The password is not in this file

---

## 🔗 Related Tasks

- [`task-soc-44-handoff-person.md`](./task-soc-44-handoff-person.md)
- [`task-soc-45-cards-list.md`](./task-soc-45-cards-list.md)
- [`task-soc-46-open-card.md`](./task-soc-46-open-card.md)

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
