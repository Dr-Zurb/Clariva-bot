# Plan p18 — Social: what the editor may do

## 11 Nov 2026 — Batch `social-assist` / `p18-editor-powers` (`soc-55`…`59`)

> **Status:** Coded 11 Nov 2026. Gate not walked. Apply migration `281` before the walk.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior cut [`../p17-editor-cut/`](../p17-editor-cut/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p18-social-assist-editor-powers.md`](./Tasks/EXECUTION-ORDER-p18-social-assist-editor-powers.md)

---

## Why this phase

A doctor hires one person and then holds a few buttons back. The hire might only write the script, only cut the reel, or also line up the week. The login is still one editor. The card is still the same sheet.

The checks sit on that login, on the Staff page, the way Vitals and Reception already sit on a desk login. They are not desk jobs. An editor row is kept off those seats on purpose.

---

## Decision lock

Inherit EL-1…16. The doctor is still the only approver (DL-12).

| ID | Decision |
|---|---|
| **EL-17** | An editor login has three checks: **Write**, **Cut**, and **Schedule**. They stack. At least one is on. |
| **EL-18** | An editor row that already has an empty job list means **Cut**. A new editor starts with **Cut** on. |
| **EL-19** | **Write** may change the script fields the Making sheet already has. **Cut** may see the file, the shelf, and the thread, and may put the next cut on the card. **Schedule** may change the phone caption and propose the time the post would go out. |
| **EL-20** | A check that is off locks that control on the same sheet, and the API refuses the action. No file address is sent without **Cut**. |
| **EL-21** | **Mark ready** and **Post** are never a check. A proposed time does not move the card and does not send. The publish scan already takes only Ready cards. Leave that scan as it is. |

How the checks sit, inspected against the code on 11 Nov 2026:

- Staff already saves a job list on `clinic_staff`. Desk jobs are registration, vitals, the health record, internal labs, and patient files. One active login per desk job. The editor is a different role. Creating an editor writes an empty job list so the row takes none of those seats. A second editor for the same doctor is already allowed.
- The check on that column, from migration `278`, allows an editor row only when the list is empty. Desk rows cannot hold an empty list. Putting the three checks in that list requires the next migration after `280`. It widens the editor arm only. It does not rewrite `278`. It does not add a policy. `clinic_staff` is not a patient table.
- The staff read that turns a row into a login currently drops an editor’s job list. Until that read keeps the three checks, the Staff page cannot show them.
- The editor sheet is the doctor’s card. It already refuses save, **Mark ready**, **Post**, and handing the card on again. **Cut** is the part that already works: the file, the shelf, the thread, and the next cut. The locks in this phase are per check, not a second page.
- The script fields and the phone caption already live on the card. Do not add a column for them. The note stays readable and stays uneditable. A thought can name a patient.
- The publish job selects Ready cards whose time has arrived. A time written while the card is still Making does not enter that scan. Do not change the scan.
- The doctor’s card routes stay closed to an editor session. An editor still cannot call them to get around a lock.

---

## What already exists (inspected 11 Nov 2026)

- Add editor is on the Staff page, under the desk form. It asks for an email and a display name. The row is a pill that says Editor. Edit is hidden on that row. Suspend and delete are there.
- The editor signs in and opens Content cards. A handed Making card opens the same sheet as the doctor: Draft, Resources, and Review. **Next cut** is on that sheet. **Mark ready**, **Post**, and **Hand to editor** are not.
- The editor can already play the file, open a scrap, open a frame, send a review line, and replace the file. Those routes check that the card is handed to that login. They do not check a finer power.
- The note, the script, and the caption are words already on the card. The post time is the time the doctor sets on Ready. This phase does not add a field.

---

## Acceptance gate

- [ ] On Staff, an editor login shows **Write**, **Cut**, and **Schedule**. Saving with none of them on is refused. A desk login cannot be given these checks.
- [ ] An editor row that already has an empty list still cuts. The file, the thread, and **Next cut** still work.
- [ ] **Write** without **Cut** can change the script and cannot open the file.
- [ ] **Schedule** can set the caption and a time. The card stays in Making. Nothing is sent.
- [ ] **Mark ready** and **Post** stay with the doctor for every combination.
- [ ] The file path, the note, the caption, and the script are not logged.

---

## Scope Guard — DO NOT TOUCH

- A fourth check for **Mark ready** or **Post**.
- The Instagram login, and connecting Instagram.
- The publish scan. It already ignores a card that is not Ready.
- The chart, Analytics, the queue, and the desk.
- One login across several doctors.
- A second sheet, a second board, or a new column.
- Rewriting migration `278`, `279`, or `280`. The next migration after `280` only widens the editor arm of the existing check.
- A new RLS policy. Social card writes stay on the service role. The editor is allowed only when the card is handed to that login and the check is on.
- The receptionist row. Do not change its jobs.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-55`](./Tasks/task-soc-55-editor-powers.md) | The three checks on the editor login | M | The editor seat from phase 14 |
| [`soc-56`](./Tasks/task-soc-56-staff-checks.md) | Staff shows the checks | S | soc-55 |
| [`soc-57`](./Tasks/task-soc-57-card-refuses.md) | The card refuses what the check left off | M | soc-55 |
| [`soc-58`](./Tasks/task-soc-58-sheet-locks.md) | The sheet locks the control | M | soc-56, soc-57 |
| [`soc-59`](./Tasks/task-soc-59-phase-18-gate.md) | Phase 18 gate | S | soc-55…58 |

`soc-55` is the only schema change. `soc-56` and `soc-57` can proceed once it is in. The sheet waits until the API refuses the action. The gate walks them together.
