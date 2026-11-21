# Plan p23 — Social: the card stays in step (optional)

## 12 Nov 2026 — Batch `social-assist` / `p23-card-in-step` (`soc-77`…`80`)

> **Status:** `soc-77` and `soc-78` coded 13 Nov 2026. Migration `284` is applied. `soc-79` is skipped: the presence channel would be public. Gate `soc-80` is not walked.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p22-thread-alerts/`](../p22-thread-alerts/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p23-social-assist-card-in-step.md`](./Tasks/EXECUTION-ORDER-p23-social-assist-card-in-step.md)

---

## Why this phase

After phase 19 the thread moves live, but the rest of the card does not. When the editor puts up the next cut, the doctor’s open Review keeps playing the old file until a refresh. When the doctor ends the handoff, the editor’s sheet stays open, and their next send fails. When one side changes the script, the other still sees the old words.

This phase sends a small signal when the card changes, so open sheets follow it. Typing and an online dot are the last, optional task.

---

## Decision lock

Inherit EL-1…21 and CH-1…27.

| ID | Decision |
|---|---|
| **CH-28** | The server writes a small change signal when the file changes, the script or caption is saved, the handoff changes, or the card changes stage. It says what kind of change and when. No words, no path. |
| **CH-29** | An open sheet that hears a signal asks the server for the card. A new cut with no times in the box loads on its own, with **New cut** on the player. With times in the box, it shows **New cut · Load** instead, because a time belongs to the file that was playing. A field the person is typing in is not overwritten. They see that the other person changed it, with **Load**. |
| **CH-30** | When the handoff ends or the card leaves Making, the editor’s sheet locks: “This card is back with the doctor.” Send turns off. The unsent draft stays visible so it can be copied. A thread reload that comes back not found locks it too. |
| **CH-31** | Typing and an online dot are optional. If built, “typing…” lasts at most 5 seconds after the last key, the dot shows while the other person’s sheet is open on this card, and no words cross. |

How the card sits, inspected against the code on 12 Nov 2026:

- The file changes in `attachSocialCardFile` (doctor) and `attachEditorCardFile` (editor). The words change in `updateSocialCard` (doctor) and `saveEditorCard` (editor, with Write or Schedule). The handoff and the stage change in `updateSocialCard`.
- `social_cards` is not in the live publication, and the editor cannot read it under row-level security. Publishing it would push the note and the caption to the doctor on every save. A separate table with no content is the smaller change.
- After the handoff ends, `editor_can_read_social_card_turn` returns false for that editor. A signal readable only through that function would never reach the editor whose sheet must lock. The signal row has to record whose it is when it is written.
- Text consult already sends typing and an online dot: `TYPING_IDLE_MS`, `TYPING_VISIBILITY_CAP_MS`, and `PRESENCE_CHANNEL_PREFIX` in `TextConsultRoom.tsx`. Copy that pattern. Who may join that channel is a close-review question.
- Latest migration after phase 21: `283`. Take `284`.

---

## Acceptance gate

- [ ] The editor puts up cut 2. The doctor’s open Review shows **New cut** and plays cut 2 within 3 seconds. A draft in the box stays.
- [ ] With a time already in the doctor’s box, cut 2 waits behind **New cut · Load**.
- [ ] The editor saves the script with Write on. The doctor’s open Draft shows it within 3 seconds. If the doctor is typing in that field, it is not overwritten.
- [ ] The doctor clears the handoff. The editor’s sheet locks within 3 seconds with the notice. Send is off. The draft is still visible.
- [ ] The signal carries no words and no path. Check the WS frame.
- [ ] Only the doctor and the editor the signal was written for can read it.
- [ ] If `soc-79` is built: “typing…” shows within 1 second and clears 5 seconds after the last key. No words cross.

---

## Scope Guard — DO NOT TOUCH

- Two people editing the script at the same time with merged changes. Last save wins, with the notice in CH-29.
- Watching the video together. The product note leaves it out.
- Publishing `social_cards`.
- A new column on the board.
- Changing what the editor may do. That is phase 18.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-77`](./Tasks/task-soc-77-change-signals.md) | Change signals on the card | M | Phase 22 gate |
| [`soc-78`](./Tasks/task-soc-78-sheets-follow.md) | Open sheets follow the card | M | soc-77 |
| [`soc-79`](./Tasks/task-soc-79-typing-online.md) | Typing and the online dot (optional) | M | Phase 19 gate |
| [`soc-80`](./Tasks/task-soc-80-phase-23-gate.md) | Phase 23 gate | S | soc-77, soc-78, and soc-79 if built |

`soc-77` is the only schema change. `soc-78` uses it. `soc-79` is separate and can be skipped. The gate walks what was built.
