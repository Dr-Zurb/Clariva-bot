# Plan p16 — Social: the editor replies

## 7 Nov 2026 — Batch `social-assist` / `p16-editor-thread` (`soc-48`…`51`)

> **Status:** Gate walked 7 Nov 2026. `soc-48`…`51` are in. Migration `280` is applied. Do not rewrite `277`. An unsent line is marked with the person who is sending it. Phase 17 was walked 7 Nov 2026 (`soc-52`…`54`).
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior card [`../p15-editor-card/`](../p15-editor-card/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p16-social-assist-editor-thread.md`](./Tasks/EXECUTION-ORDER-p16-social-assist-editor-thread.md)

The cut coming back is phase 17 (`soc-52`…`54`). The gate was walked 7 Nov 2026.

---

## Why this phase

The doctor can already send a line, and the editor can already open the card. The editor cannot answer. Every saved line is forced to the doctor, and the screen puts every line on the right.

This phase lets the editor answer on the card they were given, in the same box: words, times in the sentence, up to six frames, and one Resource already on the card.

---

## Decision lock

Inherit EL-1…10 and CH-1…7. This phase adds:

| ID | Decision |
|---|---|
| **EL-11** | A line records the editor when they wrote it, and the doctor when the doctor wrote it. The record is that role. It is not their name, email, or staff id. A line saved before this phase stays the doctor’s. |
| **EL-12** | Each person sees their own line on their side. The other person’s line is on the other side. The time it was saved sits under it. Times and frames stay inside the line. |
| **EL-13** | The editor still cannot mark the card ready, edit the caption, upload the next cut, or post. |

How the reply works, inspected against the code on 7 Nov 2026:

- The doctor’s save already refuses a line that names anyone but the doctor, then stores `writer` as `doctor`. The read ignores the stored value and always returns the doctor. Both have to change. The client does not get to pick the role. The route that received the line sets it.
- The editor writes only on a Making card handed to their active login. Another editor, a typed-name card, a suspended login, and a card that has left Making are refused. The same refusal the open page already uses.
- The doctor’s route stays the doctor’s. An editor session still cannot call it. A doctor cannot store a line as the editor by naming that role.
- The box is the one on Review. Times drop in at the cursor. **From here** and **To here** stay. Up to six frames stay. Send still waits for a sentence. One Resource pointer stays. A frame is a JPEG of the file under review. Saving it does not replace the card’s file. Replacing that file is phase 17.
- A send that fails stays unsent, on that person’s screen. Retry stores it once. Nothing is stored until Send succeeds. That behavior is already on Review. The editor uses it. Do not invent a second one.
- Clearing the handoff, or moving the card off Making, still deletes that card’s lines. Deleting the editor does not delete the card. Lines already saved stay, and they still read as the editor’s.
- No live subscription, unread badge, reaction, pin, reply, edit, or delete. No mail.

---

## What already exists (inspected 7 Nov 2026)

- `GET` and `POST /api/v1/social/cards/:id/turns` are the doctor’s. `POST` accepts the words, the times, up to six frames, and one Resource. `writer` may be omitted or `doctor`. Any other value is refused. The insert writes `doctor`. The list maps every row to `doctor`.
- Migration `277` adds `writer` with default `doctor` and a check that allows only `doctor`. Its comment says this phase does not accept anyone else. Application of `277` is still the open note on phase 13. Confirm the column is there before widening the check. If it is missing, stop. Do not rewrite `277`.
- Review lists lines under “With” the editor’s name. Each line carries `data-review-side`, and every line is still aligned to the right. The saved time is under the line. An unsent line has Retry. **Mark ready** is on this screen.
- The editor’s open page plays the file and lists Resources. It has no message box. It does not read the thread. The note is not on that page.
- A frame JPEG is minted through the doctor’s card upload and then named on the line. That mint does not set the card’s file. Attaching a file is a different call. The editor cannot call the doctor’s upload today.
- Social card reads use the service role. There is no editor policy on the turn table. Do not add one. If a policy on a patient table is required, stop.
- Latest migration file inspected: `279_social_card_editor_staff.sql`. Take `280`. Do not rewrite `268`, `277`, `278`, or `279`.

---

## Acceptance gate

- [x] The editor sends one line with a time on a card handed to them. It appears on their side, with the time it was saved under it.
- [x] The doctor sees that line on the other side. The doctor’s own lines stay on the doctor’s side.
- [x] The doctor’s line appears on the editor’s other side.
- [x] A failed send stays unsent and can be retried, on both sides. Retry stores it once.
- [x] The editor cannot mark ready, edit the caption, upload the next cut, or post.
- [x] Another editor of the same doctor cannot read or write the thread. A card that only has a typed name has no editor lines.
- [x] The message text is not logged. The line does not store a name or an email.

---

## Scope Guard — DO NOT TOUCH

- Uploading the next cut, and anything that sets the card’s file. That is phase 17.
- Instagram publish.
- The note, the caption, visit counts, and the rest of the board.
- Mail, voice notes, calls, reactions, and one login across several doctors.
- The receptionist route to `/desk`.
- Phase 15’s open box. A file that can be played, and a Resource that can be opened, stay where they are.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-48`](./Tasks/task-soc-48-who-wrote-the-line.md) | A line can record the editor | S | Phase 15 seat, phase 13 `writer` |
| [`soc-49`](./Tasks/task-soc-49-editor-sends.md) | The editor sends on the card they were given | M | soc-48 |
| [`soc-50`](./Tasks/task-soc-50-two-sides.md) | Each person sees their own side | M | soc-49 |
| [`soc-51`](./Tasks/task-soc-51-phase-16-gate.md) | Phase 16 gate | S | soc-48…50 |

`soc-49` is the only new write. The screen in `soc-50` uses it. The gate walks them together.
