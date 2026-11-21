# Plan p13 — Social: the doctor’s messages look like a chat

## 5 Nov 2026 — Batch `social-assist` / `p13-thread` (`soc-36`…`39`)

> **Status:** `soc-36`…`38` coded 5 Nov 2026. Gate `soc-39` not walked. Apply migration `277`. Doctor side only.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior review phase [`../p12-review/`](../p12-review/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p13-social-assist-thread.md`](./Tasks/EXECUTION-ORDER-p13-social-assist-thread.md)

Phases 9–11 stay the analytics plan. This phase does not take their numbers. The editor’s page is still the step after this one.

---

## Why this phase

Review already saves an instruction: words, times in the sentence, up to six frames, and one Resource. Those lines sit in a plain list. The doctor cannot see when a line was sent, a failed send is only an error string, and a later reply from the editor would have nowhere to sit.

This phase makes the saved lines a chat. The box under them stays the box that already exists.

Text consult in the EHR is the pattern for a message list: your line on your side, the time under it, the list on the latest line, a failed send that can be tried again. That room is a live clinical chat. This phase borrows the list. It does not mount that room, and it does not copy reactions, pins, replies, editing, dictation, or a paperclip.

---

## Decision lock

Inherit DL-1…26 and ED-1…10. This phase adds the following. Do not re-litigate the board or the message box.

| ID | Decision |
|---|---|
| **CH-1** | The message box stays. Times drop in at the cursor. **From here** and **To here** stay. Up to six frames stay above the words, and **This frame** still opens the drawing tools. Send still waits for a sentence. One Resource pointer stays. **Mark ready** stays. |
| **CH-2** | A saved line is the doctor’s. It sits on the doctor’s side. The time it was saved sits under it. The words, the times in the sentence, the frames, and the Resource stay inside that line. |
| **CH-3** | Opening Review starts at the latest line. A new line keeps you there when you are already at the bottom. Scrolling up does not jump you. A control brings you back to the latest line. |
| **CH-4** | A send that does not succeed stays in the list as unsent. Retry sends that same instruction once, and the thread gains one saved line. Discard puts the words, the times, and the frames back in the box. Nothing is stored until Send succeeds. |
| **CH-5** | Every saved line records that the doctor wrote it. Lines already on the card count as the doctor’s. This phase does not accept a line from anyone else. |
| **CH-6** | No live subscription, unread badge, reaction, pin, reply, edit, or delete. |
| **CH-7** | No editor page, private link, login, or mail. |

---

## What already exists (inspected 5 Nov 2026)

- `SocialCardReview` is the Review screen. The right side lists turns under “With” the editor’s name. Each line shows the words, the times in the sentence, the frame thumbnails, and a Resource when the line points at one. The lines are not bubbles. The list does not show when the line was saved, and it does not scroll itself to the latest line.
- The turn the client already reads includes `createdAt`. The screen does not show it. Use that time. Do not add a second clock.
- The turn row does not say who wrote it. Only the doctor can write, through the doctor API. Another doctor gets nothing.
- Send clears the box only after the line is saved. A failure sets “Could not send” and leaves the box as it was. The thread does not keep an unsent line, and there is no retry.
- The player, the time buttons, the frame editor, and the layout that follows the file are already in this component. They are not this phase.
- Text consult is `TextConsultRoom` on `consultation_messages`. Leave it alone.
- Latest migration file inspected: `276_social_card_turn_still_frames_comment.sql`. `273` through `276` are comments. Do not rewrite `272`. Read the folder and take the next free number.
- Leaving Making still deletes the handoff and its messages. Deleting the card still deletes them.

---

## Scope Guard — DO NOT TOUCH

- The message box, the time chips, **This moment**, **From here**, **To here**, **This frame**, the drawing tools, and the frame limit of six.
- The player, the frame shape, and **Mark ready**.
- `TextConsultRoom` and `consultation_messages`.
- The editor’s page, a token, mail, and an account for that person.
- Instagram publish.
- Ideas, Chosen, Ready, Schedule, Analytics, and phases 9–11.
- `SocialCardPanel.tsx`, except a line that is already required to mount Review. Do not move the thread into that file.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-36`](./Tasks/task-soc-36-who-wrote-it.md) | A saved line records that the doctor wrote it | S | The review messages from phase 12 |
| [`soc-37`](./Tasks/task-soc-37-sent-lines.md) | Saved lines sit as the doctor’s messages | M | soc-36 |
| [`soc-38`](./Tasks/task-soc-38-failed-send.md) | A failed send stays and can be retried | M | soc-37 |
| [`soc-39`](./Tasks/task-soc-39-phase-13-gate.md) | Phase 13 gate | S | soc-36…38 |

---

## Acceptance gate

- [ ] A saved instruction sits on the doctor’s side, with the time it was saved under it.
- [ ] The words, the times in the sentence, the frames, and a Resource pointer still show inside that line. Opening a frame after Send is still only to look.
- [ ] The box is unchanged: times at the cursor, up to six frames, drawing tools, Send waiting for a sentence.
- [ ] Opening Review shows the latest line. Scrolling up leaves you there until you ask to go to the latest.
- [ ] A failed send stays unsent. Retry stores it once. Discard puts it back in the box. The thread does not gain a line until Send succeeds.
- [ ] A line saved before this phase still reads as the doctor’s.
- [ ] Nothing is sent to an editor, and nothing is sent to Instagram.
- [ ] The message text is not logged.
