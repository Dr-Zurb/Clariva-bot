# Plan p15 — Social: the editor opens the card

## 6 Nov 2026 — Batch `social-assist` / `p15-editor-card` (`soc-44`…`47`)

> **Status:** soc-44…47 done 6 Nov 2026. Migration `279` is applied. Gate walked. On 7 Nov 2026 a later dummy card played, and its photo opened. That card and that editor were then removed.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior login [`../p14-editor-login/`](../p14-editor-login/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p15-social-assist-editor-card.md`](./Tasks/EXECUTION-ORDER-p15-social-assist-editor-card.md)

The reply is phase 16, walked 7 Nov 2026. The cut coming back is phase 17 (`soc-52`…`54`). The gate was walked 7 Nov 2026.

---

## Why this phase

Phase 14 gives the editor an empty home. This phase fills it with the Making cards the doctor handed them, and lets them open one to watch the file and see Resources.

They still cannot write, upload, or press **Mark ready**.

---

## Decision lock

Inherit EL-1…7. This phase adds:

| ID | Decision |
|---|---|
| **EL-8** | **Hand to editor** picks a person the doctor created. The Making card shows that name. A typed name with no login is not a new path. |
| **EL-9** | **Cards with you** lists only Making cards handed to that editor. Opening one plays the file and shows Resources. |
| **EL-10** | The note, the caption editor, the rest of the board, and **Mark ready** stay with the doctor. |

How the handoff changes, inspected against the code on 6 Nov 2026:

- The picker lists active editors this doctor created. A receptionist is not on it. When the doctor has none, the control points them to Staff and does not offer a text box.
- The card remembers that editor’s staff link. It does not store their email. The name on the card is their current display name.
- A card that only has a typed name stays on the doctor’s board. It is on nobody’s **Cards with you** until the doctor hands it to a login.
- Clearing the handoff, or moving the card off Making, still clears the name. It also forgets the login.
- Deleting the editor does not delete the card. The card leaves every editor’s list. The doctor still sees the name until they clear the handoff or move the card.
- A suspended editor cannot open the list. The card stays on the doctor’s board.
- The editor’s read does not include the note, the caption, visit counts, or the thread. The thread is phase 16.
- A handed card with no file still opens. It says there is no file yet, and Resources still show.
- Resources are the shelf the card already has. The editor can open them. They cannot add or remove them.

---

## What already exists (inspected 6 Nov 2026)

- **Hand to editor** on a Making card is a text box. Saving it sends `editorName`. The service stores that label and sets `handoff` to `with_editor`. The board shows `With {name}`. Migration `268` keeps the name and the handoff together. The name is a label, not a login.
- Moving the card off Making clears the name, the handoff, and that card’s review messages. The note is not copied.
- Resources are the scraps already on the card. The doctor plays the card file through a signed read. A video that the browser cannot play is made playable on that read. Do not build a second player pipeline.
- An editor signs in to `/editor`. The page says **Cards with you** and, with nothing handed over, **Nothing here yet.** `/desk`, `/dashboard`, and `/admin` send them back. Their session is `GET /api/v1/clinic-staff/editor-session`, which returns ready or refuses a suspended or missing link. Doctor card routes stay closed to that role.
- Staff list already returns an editor row, with no desk capability. One login still belongs to one doctor.
- Social card reads use the service role. RLS stays deny-all. Do not add a policy on a patient table. If one is required, stop.
- Latest migration file inspected: `278_clinic_staff_editor.sql`. Take the next free number. Do not rewrite `268` or `278`. Do not widen `277`. That is phase 16.

---

## Acceptance gate

- [x] The doctor hands a Making card to an editor they created. The card shows that person’s name.
- [x] That editor sees the card on **Cards with you**, can play the file, and can open Resources. Walked 7 Nov 2026: the file played, and a photo resource opened.
- [x] Another editor of the same doctor does not see it.
- [x] A card that only has a typed name is not on anyone’s **Cards with you**.
- [x] The editor cannot send a message, upload a file, or mark the card ready.
- [x] The note is not on their page.
- [x] A handed card with no file opens and says there is no file yet.

---

## Scope Guard — DO NOT TOUCH

- The thread’s write path, and reading the thread on the editor’s page. That is phase 16.
- Uploading the cut. That is phase 17.
- Instagram publish.
- The receptionist route to `/desk`, and desk capabilities.
- The chart, Analytics, and patient records.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-44`](./Tasks/task-soc-44-handoff-person.md) | Hand the card to a real editor | M | Phase 14 seat |
| [`soc-45`](./Tasks/task-soc-45-cards-list.md) | Cards with you lists those cards | M | soc-44 |
| [`soc-46`](./Tasks/task-soc-46-open-card.md) | Open the file and Resources | M | soc-44 |
| [`soc-47`](./Tasks/task-soc-47-phase-15-gate.md) | Phase 15 gate | S | soc-44…46 |

`soc-45` and `soc-46` both need the handoff from `soc-44`. The open page is reached from the list, so they stay one lane. The gate walks them together.
