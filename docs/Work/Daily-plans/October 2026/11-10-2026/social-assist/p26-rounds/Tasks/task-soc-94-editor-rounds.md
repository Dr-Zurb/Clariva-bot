# Task soc-94: The editor's number

## 📋 Task Overview

The editor sets **Rounds included** on their own login. The doctor can read it and cannot change it.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-18. The editor saves 1–10 or empty. A doctor patch cannot set it. Apply migration `286` before the column exists.

**Change Type:**
- [ ] **Create new** — one editor route, and a field on the editor's home
- [ ] **Update existing** — the editor session and the doctor's staff list return the number

**Current State:**
- ✅ **What exists:** `soc-91` when this task starts. Editor routes under `/api/v1/editor`, behind the editor session, the token, and the editor seat. The editor session route. The doctor's staff list and staff update. The editor home lists cards and has no settings.
- ❌ **What's missing:** Any place the editor sets a number.
- ⚠️ **Notes:** A card already handed keeps the number copied at its handoff. That copy is `soc-92`. Do not log the display name.

**Scope Guard:**
- Expected files touched: the editor routes, the editor card controller, the staff service that writes the editor row, the editor session controller, the doctor's staff controller, the editor home and its page, their tests, `CONTRACTS.md`
- The doctor cannot set the number
- Merge `CONTRACTS.md` with whatever `soc-93` wrote. Do not drop the rounds route

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — one number on the editor's own staff row
- [ ] **RLS verified?** N/A — writes stay on the service role
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The editor's route
- [ ] 1.1 `PATCH /api/v1/editor/settings`, on the same chain as the other editor routes. Zod first: rounds included is a whole number from 1 to 10, or empty. Nothing else
- [ ] 1.2 The save writes only the caller's own staff row
- [ ] 1.3 The editor session returns the saved number

### 2. The doctor's read
- [ ] 2.1 The doctor's staff list returns the number on editor rows
- [ ] 2.2 The doctor's staff update refuses the field

### 3. The editor's home
- [ ] 3.1 One field at the top of **Content cards**: **Rounds you include**. Empty is allowed
- [ ] 3.2 Under it: "Doctors see this before they hand you a card. Cards already with you keep the number they started with."
- [ ] 3.3 A failed save shows the error and leaves the field as it was

### 4. Audit and contract
- [ ] 4.1 Audit the staff row with the field name only. Do not log the display name
- [ ] 4.2 `CONTRACTS.md` — the route, the session field, and the staff-list field

### 5. Verification
- [ ] 5.1 0, 11, and text are refused before the service. Empty clears the number
- [ ] 5.2 An editor cannot write another editor's row
- [ ] 5.3 The doctor's staff update refuses the field
- [ ] 5.4 The home saves, shows the saved number, and shows a failed save

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/routes/api/v1/editor-cards.ts`
- ⚠️ `backend/src/controllers/editor-card-controller.ts`
- ⚠️ `backend/src/controllers/editor-session-controller.ts`
- ⚠️ `backend/src/controllers/doctor-clinic-staff-controller.ts`
- ⚠️ The clinic staff service and its tests
- ⚠️ `frontend/components/editor/EditorHome.tsx` and its test
- ⚠️ `frontend/app/editor/page.tsx`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-35. The app never suggests a number, and never fills one in.

---

## ✅ Acceptance & Verification Criteria

- [ ] Only the editor sets their number
- [ ] Changing it does not change a card already handed

---

## 🔗 Related Tasks

- [`task-soc-91-round-timeline.md`](./task-soc-91-round-timeline.md) — the column
- [`task-soc-97-round-status.md`](./task-soc-97-round-status.md) — the doctor sees the number at handoff

---

**Last Updated:** 2026-11-18
**Pattern:** The editor route chain on the editor card routes.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
