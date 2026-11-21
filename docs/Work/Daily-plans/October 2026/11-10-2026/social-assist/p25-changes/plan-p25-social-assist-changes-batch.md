# Plan p25 — Social: the change list

## 17 Nov 2026 — Batch `social-assist` / `p25-changes` (`soc-85`…`90`)

> **Status:** `soc-85`…`89` coded 17 Nov 2026. Gate `soc-90` not walked. Apply migration `285`.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p24-composer/`](../p24-composer/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p25-social-assist-changes.md`](./Tasks/EXECUTION-ORDER-p25-social-assist-changes.md)

---

## Why this phase

The doctor and the editor agree on fixes inside a long thread. The agreements sit in separate messages, next to times and frames, and neither person has one place that says what this round is supposed to change.

The change list is that place. It stays above the messages. Each row is one agreed fix. Either person can tick it. A new cut folds the done rows and keeps the open ones.

---

## Decision lock

Inherit CH-1…23, including the 17 Nov bar: video actions stay under the player, **+** is From Resources only, and **Mark ready** stays on the right of the doctor’s top bar.

| ID | Decision |
|---|---|
| **CH-24** | A handed Making card has one change list, above the messages, on both sheets. It is not a message. Adding a row does not send a line. |
| **CH-25** | A row is one line of 1–200 characters. It can point at one message already in the thread. The server copies that message’s time, and which frame, when the row is added. The row does not follow later edits, because a message cannot be edited. A row typed in the list has no time and no frame. |
| **CH-26** | Either side can add a row. You can reword or remove only a row you added, and only while it is still on the current list. Either side can tick a current row, or open it again. The tick stores who and when. |
| **CH-27** | **Next cut** replacing the file folds every row that is already done under the cut that just ended. The first file is Cut 1. The first **Next cut** folds done rows under Cut 1, and the new file is Cut 2. Open rows stay on the current list. Folded rows can be read. They cannot be reworded, removed, ticked, or opened. |
| **CH-28** | **Mark ready** asks first when any current row is still open, in the same strip as the unread question. The doctor can still mark ready. Cancel leaves the card in Making. |
| **CH-29** | At most 30 rows on a card, folded ones included. A 31st row is refused. The list clears when the card’s review lines clear, and when the card is deleted. |
| **CH-30** | Leave out a free-text session note, AI drafting, due dates, assigning a row, comments on a row, and dragging rows into a new order. Disagree in the chat. |

How the thread sits, inspected against the code on 17 Nov 2026:

- The review sheet is `SocialCardReview.tsx`, shared by the doctor and the editor. The list belongs there. Do not grow `SocialCardPanel.tsx` for it.
- A line is saved on `social_card_turns`. The latest migration is `284`. There is no change list.
- The editor sends a line, and uploads **Next cut**, only with the Cut check, through `handedCard(..., 'cut')`. **Next cut** lands in `attachEditorCardFile`.
- **Mark ready** is the doctor’s, on the right of the Draft / Review bar. The unread question is a strip under that bar: “The editor sent lines you have not read. Mark ready anyway?”
- Live lines use the publication from migration `282`. A new table joins that publication the same way.
- The editor reads a handed card through `editor_can_read_social_card_turn(card_id)`. Writes stay on the service role, as they do for read times.

---

## Acceptance gate

- [ ] On a handed Making card, both sheets show the same list above the messages. An empty list does not take the thread’s space.
- [ ] Either side can add a row by typing, and from a message. A row taken from a message keeps that message’s time and frame.
- [ ] Tapping the time moves the playhead. Tapping the frame opens that frame.
- [ ] A person can reword or remove only their own current row. Either side can tick a current row, and the tick shows who.
- [ ] **Next cut** folds the done rows under the cut that ended. Open rows stay. Folded rows cannot be changed.
- [ ] A card with an open row asks before **Mark ready**. Cancel stays in Making.
- [ ] The other sheet shows a new row and a tick without a reload.
- [ ] A 31st row is refused. The words of a row are not in the logs.
- [ ] Leaving Making clears the list with the review lines.

---

## Scope Guard — DO NOT TOUCH

- The message bar, the scroll, and what a line can contain.
- Drawings on a frame, and who may move a mark.
- A doctor replacing the card file. Only the editor’s **Next cut** folds the list.
- AI drafting. That waits for the AI launch work.
- Instagram, posting, and the email in phase 22.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-85`](./Tasks/task-soc-85-change-rows.md) | The rows | M | Migration `284` |
| [`soc-86`](./Tasks/task-soc-86-change-routes.md) | The routes | M | soc-85 |
| [`soc-87`](./Tasks/task-soc-87-change-live.md) | Both sheets stay current | S | soc-86 |
| [`soc-88`](./Tasks/task-soc-88-change-list.md) | The list on the sheet | L | soc-86 |
| [`soc-89`](./Tasks/task-soc-89-change-rounds.md) | The next cut, and Mark ready | M | soc-86, soc-88 |
| [`soc-90`](./Tasks/task-soc-90-phase-25-gate.md) | Phase 25 gate | S | soc-85…89 |

`soc-87` and `soc-88` both end in `SocialCardReview.tsx`. Run `soc-87` first.
