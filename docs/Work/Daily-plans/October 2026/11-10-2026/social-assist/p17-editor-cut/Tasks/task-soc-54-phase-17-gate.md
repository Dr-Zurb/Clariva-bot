# Task soc-54: Phase 17 gate

## 📋 Task Overview

A signed-in walk. The editor puts a file on a card they were given. The doctor opens Review and that file plays. The card is still in Making. Nothing is posted.

**Program / Phase:** social-assist · Phase 17 (the cut comes back)
**Batch:** [`plan-p17-social-assist-editor-cut-batch.md`](../plan-p17-social-assist-editor-cut-batch.md)
**Execution order:** [`EXECUTION-ORDER-p17-social-assist-editor-cut.md`](./EXECUTION-ORDER-p17-social-assist-editor-cut.md)
**Estimated Time:** 1 hour
**Status:** ✅ **COMPLETED** (2026-11-07)

**Change Type:**
- [x] **Update existing** — confirm `soc-52` and `soc-53`

**Current State:**
- ✅ **What exists:** The editor puts the next file on a handed card. Review plays it. The card stays in Making.
- ✅ **What's missing:** Nothing. The walk is recorded below.
- ⚠️ **Notes:** The password and the email are not in this file. The file was not a patient file. Nothing was posted.

**Scope Guard:**
- Expected files touched: ≤ 2 (the batch plan’s gate checkboxes, and this file)
- Do not call Instagram
- Do not leave the editor signed in
- Remove the dummy editor and the dummy card before leaving
- Leave the existing receptionist row in place

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — one dummy file on a dummy card
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — the dummy editors, their logins, and the dummy card were removed at the end

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 Hand a dummy Making card to an editor created in Staff. The file on it is not a patient file
- [x] 1.2 Sign in as that editor. Put the next file on the card. That page plays it
- [x] 1.3 Sign back in as the doctor. Review plays that file. The card is still in Making
- [x] 1.4 The editor’s page has no **Mark ready**, no caption, and no Post
- [x] 1.5 A second editor of the same doctor cannot put a file on the card
- [x] 1.6 The path is not in the logs. Nothing was sent

### 2. Record
- [x] 2.1 Check the gate boxes on the batch plan
- [x] 2.2 Note any residual here. Do not record the email or the password

No residual. Both dummy editors and the dummy card are gone. The receptionist row was left. The doctor is signed in.

---

## 📁 Files to Create/Update

- ⚠️ [`plan-p17-social-assist-editor-cut-batch.md`](../plan-p17-social-assist-editor-cut-batch.md) — gate checkboxes
- ⚠️ This file — status and the date

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-14 through EL-16.
- Dummy card and dummy editor only.
- Do not send the file. Do not post.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate
- [x] The dummy editor and the dummy card are gone
- [x] The password is not in this file
- [x] The doctor is signed back in

---

## 🔗 Related Tasks

- [`task-soc-52-editor-puts-the-file.md`](./task-soc-52-editor-puts-the-file.md)
- [`task-soc-53-review-plays-the-cut.md`](./task-soc-53-review-plays-the-cut.md)
- [`task-soc-51-phase-16-gate.md`](../../p16-editor-thread/Tasks/task-soc-51-phase-16-gate.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED
