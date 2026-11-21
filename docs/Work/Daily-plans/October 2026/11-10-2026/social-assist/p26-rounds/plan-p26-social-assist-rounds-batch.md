# Plan p26 — Social: rounds

## 18 Nov 2026 — Batch `social-assist` / `p26-rounds` (`soc-91`…`98`)

> **Status:** Coded 18 Nov 2026 through `soc-97`. The browser gate `soc-98` is not walked. Apply migration `286` before trying this on a card.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p25-changes/`](../p25-changes/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p26-social-assist-rounds.md`](./Tasks/EXECUTION-ORDER-p26-social-assist-rounds.md)

---

## Why this phase

Editors include a set number of review rounds. Today the card cannot tell a round from a chat line. Nobody can see whose turn it is, how many rounds were used, or that a round went past the agreed number. When the card is marked Ready, every trace is deleted.

A round starts when the doctor presses **Send changes** and ends when the editor uploads the next cut. The app records it, says who has the card, and asks the doctor once past the editor's number. It does not block, price, or suggest.

---

## Decision lock

Inherit CH-1…30. CH-26, CH-27, and CH-29 are revised below.

| ID | Decision |
|---|---|
| **CH-31** | A round is counted when the doctor presses **Send changes**. The editor's next cut answers it. The brief is Round 0 and Cut 1 answers it. Round 0 is not counted. |
| **CH-32** | The card is with the editor after the handoff and after a Send. It is with the doctor after any editor cut. Both sheets, the doctor's board, and the editor's list say who has it and since when. |
| **CH-33** | **Send changes** is the doctor's, only while the card is with the doctor, and needs at least one open row on the current list. Sent rows cannot be reworded or removed. Either side can still tick them. |
| **CH-34** | A row added while the card is with the editor joins the round being cut, tagged **Added after sending** (**Added to the brief** in Round 0). A row added while the card is with the doctor is a draft for the next round, shown on both sheets as **Not sent yet**. You can reword or remove only your own draft rows (revises CH-26). Open rows from an answered round stay on the list as **From Round N** and go out again with the next Send. |
| **CH-35** | The editor sets **Rounds included** (1–10, or empty) on their own login. It is copied onto the card at handoff and does not change for that card. Empty means the app counts and never asks. |
| **CH-36** | Past the copied number, **Send changes** asks first in the existing strip. Confirm saves the round as extra, with the time. The server refuses an extra round the client did not confirm. |
| **CH-37** | An editor cut uploaded while the card is with the doctor is **No changes requested**. It gets a cut number and uses no round. A file the doctor uploads during a handoff is the doctor's file: no cut number, no round. |
| **CH-38** | Cut numbers run per card. Rounds run per handoff. A new handoff, to the same or another editor, starts at Round 0 with that editor's number. **Next cut** still folds done rows, numbered from the timeline, so a cut with no done rows still has its number (revises CH-27). |
| **CH-39** | **Mark ready** while the card is with the editor asks first, in the same strip, naming the round. That round ends as ended by **Mark ready**. |
| **CH-40** | The timeline keeps each step per card: handed, cut, sent, doctor's file, ready, taken back. Who, which number, and when. No words, no frames, no file paths. It survives **Mark ready** and the end of a handoff. It goes when the card is deleted. Messages, frames, reads, and rows are still cleared as today. |
| **CH-41** | Each new message stores the cut that was on the card when it was sent. Phase 27 shows it. |
| **CH-42** | At most 30 rows in one round, drafts counted together. At most 150 on a card (revises CH-29). |
| **CH-43** | **Send changes** sends no email in this phase. The other sheet updates live. The editor's list shows **Changes sent**. Phase 22 still emails unread lines only. |
| **CH-44** | Leave out prices, invoices, deadlines, reminders, blocking, an editor history page after Ready, keeping older cut files, and AI. |

How the card sits, inspected against the code on 18 Nov 2026:

- `social_cards.handoff` is `with_editor` or empty, with `editor_staff_id` and `editor_name`. The doctor hands over with `editorStaffId` on the card update.
- Ending the handoff, by taking the card back or moving it out of Making (**Mark ready** included), clears the review. It deletes the lines, their frames, the read times, and the change rows. Nothing about the review survives.
- The editor's file save deletes the previous file at once. Done rows are then stamped with the highest stamped cut plus one, and nothing is stamped when no row is done. A cut with no done rows gets no number.
- Lines do not record which cut was on the card.
- The change list caps 30 rows per card (migration `285`).
- Editor checks live on the staff row (migration `281`). The editor has a card list and a card page, and no settings. The session is the editor session route.
- The doctor picks an editor from the active editors on their staff list.
- The board chip says **With Priya**. The editor's list shows the title and how many lines are new.
- The open sheet wakes on lines and change rows.
- **Mark ready** asks in one strip when lines are unread or rows are open.
- The latest migration is `285`.

---

## Acceptance gate

- [ ] The handoff picker shows the editor's number. A handed card starts at **First cut** on both sides.
- [ ] Cut 1 gives the card to the doctor. **Send changes** needs an open row, locks the sent rows, and gives the card to the editor as Round 1.
- [ ] A row added while the editor is cutting joins that round, tagged. A row added while the doctor reviews shows as **Not sent yet** on both sheets.
- [ ] Past the editor's number, **Send changes** asks. Confirm saves an extra round. The server refuses one that was not confirmed.
- [ ] An editor cut while the card is with the doctor uses no round. A doctor's file is not a cut.
- [ ] **Mark ready** while the editor is cutting asks first.
- [ ] The board, the editor's list, and both sheets say who has the card. The other sheet updates without a reload.
- [ ] After **Mark ready** the timeline is still there and holds no words. Messages and rows are gone as before.
- [ ] New lines carry the cut they were written on.

---

## Scope Guard — DO NOT TOUCH

- No prices, invoices, deadlines, reminders, or blocking.
- No new email. Phase 22 stays as it is.
- Do not keep older cut files. Do not change the 100 MB cap.
- Do not change what a line can contain, the message bar, or frame drawing.
- The editor still cannot press **Mark ready**, connect Instagram, or post.
- Dividers, folded rounds, old times, and the Ready summary are phase 27.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-91`](./Tasks/task-soc-91-round-timeline.md) | The timeline and the round fields | L | `soc-90` walked |
| [`soc-92`](./Tasks/task-soc-92-round-steps.md) | The steps are written | L | soc-91 |
| [`soc-93`](./Tasks/task-soc-93-send-changes.md) | Send changes | M | soc-92 |
| [`soc-94`](./Tasks/task-soc-94-editor-rounds.md) | The editor's number | M | soc-91 |
| [`soc-95`](./Tasks/task-soc-95-round-live.md) | Both sheets stay current | S | soc-92 |
| [`soc-96`](./Tasks/task-soc-96-round-sheet.md) | Rounds on the review sheet | L | soc-93, soc-95 |
| [`soc-97`](./Tasks/task-soc-97-round-status.md) | Who has the card, everywhere else | M | soc-92, soc-94 |
| [`soc-98`](./Tasks/task-soc-98-phase-26-gate.md) | Phase 26 gate | S | soc-91…97 |

Residuals carried in: a step written after a file save is not in the same save as the file, as the fold is today. A locked editor without Cut does not get live updates.
