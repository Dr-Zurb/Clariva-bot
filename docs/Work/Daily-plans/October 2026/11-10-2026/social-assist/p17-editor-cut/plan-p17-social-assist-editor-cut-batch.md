# Plan p17 — Social: the cut comes back

## 7 Nov 2026 — Batch `social-assist` / `p17-editor-cut` (`soc-52`…`54`)

> **Status:** Gate walked 7 Nov 2026. `soc-52`…`54` are in. No new migration.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior thread [`../p16-editor-thread/`](../p16-editor-thread/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p17-social-assist-editor-cut.md`](./Tasks/EXECUTION-ORDER-p17-social-assist-editor-cut.md)

---

## Why this phase

The editor can see the file and talk about it. They cannot put the next cut on the card. The frame upload is a JPEG of a moment, and it leaves the card’s file alone.

This phase is how the next cut lands on the card they were given. The doctor watches it in Review. **Mark ready** is still the doctor’s.

---

## Decision lock

Inherit EL-1…13.

| ID | Decision |
|---|---|
| **EL-14** | The editor uploads the next file onto the card they were given. It becomes the file under review. |
| **EL-15** | The upload does not post, does not schedule, and does not change the caption. |
| **EL-16** | The doctor sees the new file in Review without a second board. |

How the cut lands, inspected against the code on 7 Nov 2026:

- The doctor already has two steps: mint an upload for the card, then attach that object as the card’s file. The editor uses those same two steps, and only after the card is a Making card handed to their active login. The client does not send a storage path the seat has not just minted for that card.
- The file is one a Making card can already hold and later mark ready: JPEG, PNG, WebP, MP4, or MOV. A video stays under the 100 MB cap the board already enforces. A photo stays under 10 MB. WebM, and anything else that check already refuses, stays refused.
- The frame mint stays a JPEG of a moment. It still does not set the card’s file. This phase does not reuse that route for the cut.
- The card stays in Making. The caption, the schedule, the handoff, the review lines, and Resources stay. The previous object is removed the way the doctor’s attach already removes it. Keeping an older cut is the product note’s later line, and it is not this phase.
- Review already plays the card’s file. The next time the doctor opens that card, Review plays the new file. The editor’s page plays it too, including when a file was already there. No second board. No live subscription.
- Another editor, a typed-name card, a suspended login, and a card that has left Making are refused. The same refusal the open page already uses.
- The doctor’s file routes stay the doctor’s. An editor session still cannot call them.
- The audit field is the upload or the file field. The path is not logged. Nothing is sent to Instagram.

---

## What already exists (inspected 7 Nov 2026)

- `POST /api/v1/social/cards/:id/file/upload` mints an upload for a card the doctor owns. `POST /api/v1/social/cards/:id/file` attaches that object, replaces `file_path`, and removes the previous object. It does not change the stage, the caption, or the schedule. The audit names the field `file_path`.
- A Making card in a post, reel, or story format accepts a JPEG, PNG, WebP, MP4, or MOV as the file that can later be marked ready. The video cap is 100 MB. The photo cap is 10 MB.
- `POST /api/v1/editor/cards/:id/stills` mints one JPEG for a review frame. It does not set `file_path`. `GET /api/v1/editor/cards/:id/file` plays the current file for a card handed to that login.
- The editor’s open page plays that file and hosts the review box. It has no control for the next cut. **Mark ready** is hidden there. The doctor’s Review plays the same card file and still has **Mark ready**.
- Social card writes use the service role. There is no editor policy on the card table. Do not add one.
- `file_path` already exists. Do not take migration `281`. Do not rewrite `268`, `277`, `278`, `279`, or `280`.

---

## Acceptance gate

- [x] The editor uploads a file on a card handed to them. Review plays that file.
- [x] The card stays in Making. **Mark ready** is still only the doctor’s.
- [x] Nothing is sent to Instagram.
- [x] The file path is not logged.

---

## Scope Guard — DO NOT TOUCH

- Keeping an older cut beside the new one. The product note names that later. This phase replaces the file.
- A new file store, and raising the 100 MB cap.
- Mail when it is the other person’s turn.
- One login across several doctors.
- The editor posting, scheduling, editing the caption, or connecting Instagram.
- The note, visit counts, and the rest of the board. Do not grow `SocialCardPanel.tsx` for this control.
- The receptionist route to `/desk`.
- A live subscription, an unread badge, or a second board.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-52`](./Tasks/task-soc-52-editor-puts-the-file.md) | The editor puts the next file on the card | M | Phase 16 seat, the doctor’s attach |
| [`soc-53`](./Tasks/task-soc-53-review-plays-the-cut.md) | Review plays the new file | M | soc-52 |
| [`soc-54`](./Tasks/task-soc-54-phase-17-gate.md) | Phase 17 gate | S | soc-52…53 |

`soc-52` is the only new write. The screen in `soc-53` uses it. The gate walks them together.
