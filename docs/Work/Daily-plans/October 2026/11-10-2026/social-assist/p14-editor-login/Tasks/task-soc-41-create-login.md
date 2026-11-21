# Task soc-41: The doctor creates the login

## 📋 Task Overview

From Settings → Staff, the doctor adds an editor with an email and a display name. **Create login** makes the account and shows the password once. An existing doctor, admin, or someone already linked to another practice is refused.

**Program / Phase:** social-assist · Phase 14 (editor login)
**Batch:** [`plan-p14-social-assist-editor-login-batch.md`](../plan-p14-social-assist-editor-login-batch.md)
**Execution order:** [`EXECUTION-ORDER-p14-social-assist-editor-login.md`](./EXECUTION-ORDER-p14-social-assist-editor-login.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-06. A live create from Staff succeeded after migration `278`. The dummy login was removed in `soc-43`.

**Change Type:**
- [x] **Update existing** — Staff already creates a login and shows a password once

**Current State:**
- ✅ **What exists:** `provisionClinicStaff` creates a receptionist, refuses an admin, and refuses an email linked to another practice. Settings → Staff is `/dashboard/settings/front-desk` (`FrontDeskStaffClient`). The password is shown once and is not logged. `soc-40` is the editor seat.
- ❌ **What's missing:** A way to create an editor from that page without ticking a desk job.
- ⚠️ **Notes:** Do not reuse the desk capability checkboxes for this form. Do not log the email, the name, or the password.

**Scope Guard:**
- Expected files touched: ≤ 8
- Do not convert a doctor account or an admin account
- Do not change Create login for a receptionist
- The password is shown once and is not written to a log or a task note

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — email, display name, and a one-time password. Personal data. Not a patient record.
- [x] **RLS verified?** Y — the doctor calls their own API. The staff row stays service-role, as today. No new policy.
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — the auth admin API is the one Staff already uses
- [x] **Retention / deletion impact?** N — owned by the staff link that already exists

---

## ✅ Task Breakdown

### 1. Create
- [x] 1.1 Staff shows **Add editor** beside the desk form: email, display name, **Create login**
- [x] 1.2 Success shows the password once, then it is gone
- [x] 1.3 The new row is an editor for this doctor, with no desk capability
- [x] 1.4 The doctor can see the editor in the list, and can suspend or delete them the way they can a receptionist

### 2. Refusals
- [x] 2.1 An email already linked to another practice is refused
- [x] 2.2 An admin account is not converted
- [x] 2.3 A doctor account is not converted
- [x] 2.4 Email, name, and password are absent from logs
- [x] 2.5 [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) describes the call in one sentence

### 3. Verification
- [x] 3.1 A test creates an editor and returns the password once
- [x] 3.2 A test refuses another practice, an admin, and a doctor account
- [x] 3.3 A test shows the audit record does not contain the email, the name, or the password

---

## 📁 Files to Create/Update

- ⚠️ The doctor staff controller and service, or a sibling that calls the same provision rules
- ⚠️ `frontend/components/settings/FrontDeskStaffClient.tsx` — a separate editor form
- ⚠️ `frontend/lib/api.ts` — the client call
- ⚠️ The provision and controller tests
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-1, EL-3, EL-6.
- Validate the body with Zod in the controller before the service.
- The password is returned once on create. It is not on the list.

---

## ✅ Acceptance & Verification Criteria

- [x] The doctor can create, list, suspend, and delete an editor
- [x] Desk logins are unchanged
- [x] Logs do not contain email, name, or password

---

## 🔗 Related Tasks

- [`task-soc-40-editor-seat.md`](./task-soc-40-editor-seat.md)
- [`task-soc-42-empty-home.md`](./task-soc-42-empty-home.md)

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
