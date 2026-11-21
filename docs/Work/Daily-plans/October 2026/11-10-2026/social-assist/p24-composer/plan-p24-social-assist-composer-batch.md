# Plan p24 — Social: the message box

## 17 Nov 2026 — Batch `social-assist` / `p24-composer` (`soc-81`…`84`)

> **Status:** `soc-81`…`83` coded 17 Nov 2026. Gate `soc-84` not walked. No schema and no API change.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p23-card-in-step/`](../p23-card-in-step/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p24-social-assist-composer.md`](./Tasks/EXECUTION-ORDER-p24-social-assist-composer.md)

---

## Why this phase

The review thread now follows new lines. The box they are typed in is still a tall empty rectangle, with a text **Send**. The things a line can carry sit outside it: three buttons under the player, and a dropdown above the field.

A person expects one bar. The words, the moment, the frame, and a file already on the card belong in that bar. Nothing new is stored. The server still requires words, and it still refuses a frame with no moment.

---

## Decision lock

Inherit CH-1…17, and the 17 Nov scroll: the message list is the scroller, the bar stays put, Send from higher up lands on the latest line, and an unread thread still opens on **New**.

| ID | Decision |
|---|---|
| **CH-18** | The box is one rounded bar at the bottom of the thread. It starts one line tall, grows to about five lines, then scrolls inside itself. |
| **CH-19** | **Send** is a round button on the right of the bar. It is on only when the line has words. A frame or a resource does not send alone. Enter and Shift+Enter stay as CH-16. |
| **CH-20** | **This moment**, **From here** / **To here**, and **This frame** sit under the player, and only when the file is a video. **+** holds **From Resources** when the shelf has a photo or a video. If that list would be empty, **+** is not shown. The resource dropdown above the box is gone. Revised 17 Nov 2026: the video actions stay with the playhead. |
| **CH-21** | Frames sit in a row inside the bar, above the words, each with its time and a way to remove it. The chosen resource sits there as a chip that can be removed. Time chips stay inside the sentence. |
| **CH-22** | Pasting words is unchanged. Pasting a picture does nothing, and one short line says a frame comes from the video. |
| **CH-23** | Leave out a file from the computer, a voice note, a GIF, an emoji panel, reply, react, edit, and delete. The next cut keeps its own button. Patient footage stays on Resources. |

How the box sits, inspected against the code on 17 Nov 2026:

- The field is an editable block in `SocialCardReview.tsx`, so a time can sit in the sentence. Do not swap it for a text field.
- **This moment**, **From here** / **To here**, and **This frame** render only when the file is a video. They sit under the player.
- **From Resources** is a dropdown above the box. It lists photos and videos on the card. One resource can ride with the words.
- Up to six frames can ride with the words. Each frame is a still of this file at a time. The server rejects a still with no moment, and it rejects a line with no words. The limit is 500 characters. The counter shows the characters left from 450.
- A draft for this card stays in memory, including its times, its resource, and its frames (CH-17).
- **Mark ready** sits on the right of the top bar, beside Draft and Review, and only on the doctor’s sheet. The unread question sits under that bar.
- The links that open a file already on the shelf stay. They are not the dropdown.

---

## Acceptance gate

- [ ] On a video card, both sides write in one bar. The moment, the stretch, and the frame sit under the player. **+** offers a resource when the shelf has one.
- [ ] On a photo card, the moment, the stretch, and the frame are absent. **+** is absent when the shelf has no photo or video.
- [ ] A frame and the chosen resource sit inside the bar. Removing the resource chip clears it. Time chips stay in the sentence.
- [ ] **Send** is off with no words, including when a frame or a resource is attached. Enter still sends. Shift+Enter still starts a line.
- [ ] The resource dropdown is gone. **Next cut** stays on the video. **Mark ready** is top right on the doctor’s sheet.
- [ ] Pasting a picture does not attach it. Pasting words still lands in the sentence.
- [ ] A draft still survives Draft ↔ Review and closing the sheet, and it is gone after a reload.
- [ ] The thread still follows a new line when you are at the bottom, and it still stays put when you have scrolled up.

---

## Scope Guard — DO NOT TOUCH

- The database, the API, and `CONTRACTS.md`.
- What a line can contain: words, times, up to six frames of this file, one resource already on the card.
- **Next cut**, **Mark ready**, and the links that open a shelf file.
- Reactions, replies, edit, delete, voice notes, and a file picked from the computer.
- The scroll behavior shipped 17 Nov 2026, except to keep the bar from pushing the thread off the screen.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-81`](./Tasks/task-soc-81-composer-bar.md) | One bar | M | The review sheet as it is |
| [`soc-82`](./Tasks/task-soc-82-add-menu.md) | What you can add | M | soc-81 |
| [`soc-83`](./Tasks/task-soc-83-paste-picture.md) | A pasted picture | S | soc-81 |
| [`soc-84`](./Tasks/task-soc-84-phase-24-gate.md) | Phase 24 gate | S | soc-81…83 |

`soc-82` and `soc-83` both edit `SocialCardReview.tsx`. Run `soc-82` first. `soc-83` can follow in the same sitting.
