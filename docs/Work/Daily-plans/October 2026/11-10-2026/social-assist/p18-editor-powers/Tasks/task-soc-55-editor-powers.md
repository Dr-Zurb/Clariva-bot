# Task soc-55: The three checks on the editor login

## 📋 Task Overview

An editor login stores **Write**, **Cut**, and **Schedule**. They stack. At least one is on. A row that already has an empty list means **Cut**. A new editor starts with **Cut** on. Desk jobs stay on desk logins.

**Program / Phase:** social-assist · Phase 18 (what the editor may do)
**Batch:** [`plan-p18-social-assist-editor-powers-batch.md`](../plan-p18-social-assist-editor-powers-batch.md)
**Execution order:** [`EXECUTION-ORDER-p18-social-assist-editor-powers.md`](./EXECUTION-ORDER-p18-social-assist-editor-powers.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-11. The three checks save on the editor login. An empty list still reads as Cut. A desk job is refused. Migration `281` is written and not applied.

**Change Type:**
- [x] **Update existing** — the editor link, the staff read, and the check from migration `278`

**Current State:**
- ✅ **What exists:** Creating an editor writes an empty job list so the row takes no desk seat. A second editor for the same doctor is allowed. One login still belongs to one doctor. The staff read drops that empty list. Migration `278` allows an editor row only when the list is empty, and a desk row only when it holds desk jobs. The highest migration is `280`.
- ❌ **What's missing:** The three checks, a read that returns them, and a save that accepts them. The Staff screen is `soc-56`. The card lock is `soc-57`.
- ⚠️ **Notes:** The next migration after `280` widens the editor arm only. Do not rewrite `278`. Do not add a policy. An empty list stays valid and means **Cut**.

**Scope Guard:**
- Expected files touched: the editor link, the staff read the doctor already uses, the editor session the page already loads, the next migration after `280`, and their tests
- The screen is `soc-56`
- Do not put these checks on a desk login
- Do not give an editor a desk seat
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the job list on an editor login. `clinic_staff` is not a patient table
- [x] **RLS verified?** Y — no new policy. The existing staff write stays as it is
- [x] **Any PHI in logs?** No. Do not log the display name, the email, or the note
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — deleting the auth user still removes the link, as it does today

---

## ✅ Task Breakdown

### 1. The list
- [ ] 1.1 The next migration after `280` lets an editor row hold only **Write**, **Cut**, and **Schedule**
- [ ] 1.2 A desk row still cannot hold those three, and still cannot be empty
- [ ] 1.3 An editor row still cannot hold a desk job
- [ ] 1.4 An empty editor list stays valid

### 2. The save and the read
- [ ] 2.1 Saving an editor accepts any mix of the three, including all of them
- [ ] 2.2 Saving with none of them on is refused
- [ ] 2.3 A new editor is saved with **Cut** on
- [ ] 2.4 A row that is already empty is read as **Cut**. The row is not rewritten just to show that
- [ ] 2.5 The doctor’s staff list and the editor’s session both return the three checks
- [ ] 2.6 A second editor for the same doctor is still allowed. One login still belongs to one doctor

### 3. Verification
- [ ] 3.1 A test saves each mix, and refuses none
- [ ] 3.2 A test reads an empty editor list as **Cut**
- [ ] 3.3 A test refuses a desk job on an editor, and refuses these three checks on a desk login

---

## 📁 Files to Create/Update

- ⚠️ The editor link that currently writes an empty list
- ⚠️ The staff read that currently drops an editor’s list
- ⚠️ The editor session that currently only says the login is ready
- ❌ The next migration after `280` — widen the editor arm of the existing check. Do not rewrite `278`
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the staff row and the editor session return the three checks

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-17 and EL-18.
- Reuse the job list the editor row already has. Do not add a column.
- Desk normalisation still drops anything that is not a desk job. The editor path is separate, so these three checks survive a save.
- The screen is `soc-56`. The card is `soc-57`.

---

## ✅ Acceptance & Verification Criteria

- [ ] An editor can be saved with any non-empty mix of the three checks
- [ ] An existing empty editor still means **Cut**
- [ ] A desk login is unchanged
- [ ] Logs contain no display name, email, or note

---

## 📝 Notes

Do not name the three stored words in a way that collides with a desk job. The labels the doctor sees are **Write**, **Cut**, and **Schedule**.

---

## 🔗 Related Tasks

- [`task-soc-56-staff-checks.md`](./task-soc-56-staff-checks.md) — the checks on the Staff page
- [`task-soc-57-card-refuses.md`](./task-soc-57-card-refuses.md) — the card uses the same checks
- [Phase 14](../../p14-editor-login/) — the editor seat this builds on

---

**Last Updated:** 2026-11-11
**Pattern:** The existing staff job list, with a wider editor arm
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
