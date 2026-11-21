# Task soc-44: Hand the card to a real editor

## 📋 Task Overview

**Hand to editor** picks an editor the doctor already created. The Making card shows that person’s current display name. A typed name with no login is not how a new handoff is saved.

**Program / Phase:** social-assist · Phase 15 (the card they were given)
**Batch:** [`plan-p15-social-assist-editor-card-batch.md`](../plan-p15-social-assist-editor-card-batch.md)
**Execution order:** [`EXECUTION-ORDER-p15-social-assist-editor-card.md`](./EXECUTION-ORDER-p15-social-assist-editor-card.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-06. Migration `279` is applied. The gate walked the handoff the same day.

**Change Type:**
- [x] **Update existing** — Making already stores a name and `with_editor`

**Current State:**
- ✅ **What exists:** A text box labeled **Editor name**. Saving it sets the label and the handoff. The board shows `With {name}`. Migration `268` keeps the name and the handoff together. Staff already lists editors this doctor created. The name is not a login.
- ❌ **What's missing:** The handoff does not remember which login it was given to. The text box is still the path.
- ⚠️ **Notes:** This task does not build **Cards with you**. Do not log the display name or the email.

**Scope Guard:**
- Expected files touched: the handoff in the social card service, the Making control, the contract, the schema note, and one new migration
- Do not rewrite migration `268` or `278`
- Do not read or write the thread here
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — which editor a Making card was handed to. The note is not copied.
- [x] **RLS verified?** Y — no new policy. Service role stays the only reader, as it is for cards and staff today.
- [x] **Any PHI in logs?** No. Do not log the name, the email, or the note.
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — deleting the editor does not delete the card

---

## ✅ Task Breakdown

### 1. Remember the person
- [x] 1.1 A new handoff stores which editor login the card was given to, and the handoff stays `with_editor`
- [x] 1.2 The name on the card is that editor’s current display name
- [x] 1.3 A receptionist, an editor of another doctor, a suspended editor, and a typed name that matches nobody are refused
- [x] 1.4 Clearing the handoff, or moving the card off Making, forgets the login and clears the name, as it does today
- [x] 1.5 A card that only has a typed name is left as it is. It is not matched to a login

### 2. The control
- [x] 2.1 **Hand to editor** lists the active editors this doctor created
- [x] 2.2 When there are none, it points to Staff and does not show a text box
- [x] 2.3 After a handoff, the Making card still shows `With {name}`

### 3. Verification
- [x] 3.1 A test hands a card to this doctor’s editor and refuses the other cases in 1.3
- [x] 3.2 A test leaves a typed-name card unmatched
- [x] 3.3 The contract and the schema note match the new handoff. The audit still records the handoff, not the name

---

## 📁 Files to Create/Update

- ⚠️ The social card update path and its tests
- ⚠️ The **Hand to editor** control on Making
- ⚠️ One new migration. Take the next free number after `278`
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) and [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-8. EL-2 and EL-3 still hold: one login, one doctor, no desk capability.
- Do not store the email on the card.
- Do not grant the editor a desk seat so the row will save.
- Existing doctor routes stay closed to the editor role. The editor’s list is `soc-45`.

---

## ✅ Acceptance & Verification Criteria

- [x] The doctor can hand a Making card only to an editor they created
- [x] A typed name is not a new handoff
- [x] The note is not copied, and the name is not logged

---

## 🔗 Related Tasks

- [`task-soc-45-cards-list.md`](./task-soc-45-cards-list.md)
- [`task-soc-31-handoff.md`](../../p12-review/Tasks/task-soc-31-handoff.md)

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
