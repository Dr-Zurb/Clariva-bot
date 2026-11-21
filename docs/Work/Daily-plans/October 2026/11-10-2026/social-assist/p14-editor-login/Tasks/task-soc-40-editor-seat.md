# Task soc-40: An editor seat on the staff link

## 📋 Task Overview

A doctor can have an editor on the same staff link the desk already uses. The editor is not a receptionist and not an assistant. The row does not grant the desk. One login still belongs to one doctor.

**Program / Phase:** social-assist · Phase 14 (editor login)
**Batch:** [`plan-p14-social-assist-editor-login-batch.md`](../plan-p14-social-assist-editor-login-batch.md)
**Execution order:** [`EXECUTION-ORDER-p14-social-assist-editor-login.md`](./EXECUTION-ORDER-p14-social-assist-editor-login.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-06. Migration `278` is applied.

**Change Type:**
- [x] **Update existing** — `clinic_staff` already links one person to one doctor

**Current State:**
- ✅ **What exists:** Migration `200` creates `clinic_staff` with one doctor per staff user. Migration `235` allows `receptionist` and `assistant`, and requires at least one of `front_desk`, `billing`, and `previsit`. `STAFF_ROLES` in `backend/src/auth/staff-roles.ts` is still only `receptionist`. The row is not PHI. RLS is deny-all, service-role only.
- ❌ **What's missing:** A seat whose role is the editor and whose capabilities are not the desk.
- ⚠️ **Notes:** Latest migration file inspected 6 Nov 2026 is `277`. Read the folder and take the next free number. Do not rewrite `200` or `235`. This task does not create the Settings form or the page.

**Scope Guard:**
- Expected files touched: ≤ 8
- Do not add a desk capability to make the row valid
- Do not change who a receptionist can see
- Do not log a name or an email
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — an employment link. Name and email are personal data. The table is not a patient record.
- [x] **RLS verified?** Y — keep the existing deny-all, service-role pattern. No new policy. If patient-table RLS must change, stop.
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — deleting the auth user already removes the link. Say so in the schema note. Do not invent a second delete path.

---

## ✅ Task Breakdown

### 1. The seat
- [x] 1.1 An editor row can be stored for one doctor
- [x] 1.2 The role is not receptionist and not assistant
- [x] 1.3 The row does not count as a front-desk seat or a pre-visit seat
- [x] 1.4 A second editor for the same doctor is allowed. A second doctor for the same login is refused
- [x] 1.5 [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) describes the seat in one sentence

### 2. Verification
- [x] 2.1 A test stores an editor and reads the role back
- [x] 2.2 A test shows the editor does not take the receptionist’s seat
- [x] 2.3 Existing receptionist provision tests still pass

---

## 📁 Files to Create/Update

- ⚠️ The next migration after `277`. Read `200` and `235` first.
- ⚠️ `backend/src/auth/staff-roles.ts` — the routing hint, not a grant of access
- ⚠️ The clinic-staff types and the service that reads a link
- ⚠️ The clinic-staff unit tests
- ⚠️ [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-2 and EL-3.
- The staff row remains the authority. The role hint only routes.
- Do not put the editor on a patient table.

---

## ✅ Acceptance & Verification Criteria

- [x] An editor link exists and does not grant the desk
- [x] One login, one doctor, unchanged
- [x] No new patient-table policy
- [x] Logs do not contain a name or an email

---

## 🔗 Related Tasks

- [`task-soc-41-create-login.md`](./task-soc-41-create-login.md) — the doctor creates this seat
- [`task-soc-42-empty-home.md`](./task-soc-42-empty-home.md) — where the login lands

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
