# Plan p3 — Liora: idea titles

## 20 Nov 2026 — Batch `liora` / `p3-ideas` (`lio-14`…`17`)

> **Status:** Walked 21 Nov 2026. `lio-14` through `lio-16` have unit tests. Migration `288` applied 21 Nov 2026. Gate `lio-17` passed. The doctor used the column Move control. A pointer drag was not used.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/liora/v1.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p2-profile/`](../p2-profile/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p3-liora-ideas.md`](./Tasks/EXECUTION-ORDER-p3-liora-ideas.md)

---

## Why this phase

The doctor wants titles in the Ideas column, then a note on the one card they open. Ideas stays the dump. Chosen stays "I will make this," and it still has no date.

Halo Sense already calls OpenAI through her own model setting. This phase uses that same client and that same model. It does not add a provider or a key.

---

## Decision lock

Inherit LI-1…18, FR-1…8, and PR-1…7.

| ID | Decision |
|---|---|
| **ID-1** | Titles land in Ideas. Chosen still means the doctor will make the post. It still has no day and no time. |
| **ID-2** | **Add with Halo Sense** sits beside **Add to Ideas**, on Ideas only. The doctor picks a count from 1 to 5 and may type one short steer line. **Generate** adds the cards. There is no picker. |
| **ID-3** | The new cards sit in a stack at the top of Ideas for this sitting. **Refresh** rewrites one title. **Undo** removes only the cards in the stack the doctor has not opened. Opening a card, typing in the note, or dragging it takes it out of the stack. After a reload the titles remain and the stack is gone. |
| **ID-4** | She reads the profile and the titles already in Ideas, plus the steer. She does not read notes, files, patients, or visit counts. |
| **ID-5** | A batch is one ask. Each refresh is one ask. The daily limit of 50 still applies. |
| **ID-6** | The title action is its own doctor route. It returns titles and does not create, edit, or delete a card. The column uses the existing card add, update, and delete. The note is a draft in the panel. **Insert** fills the note. The sheet saves as it already does. |
| **ID-7** | While an idea sheet is open, the panel is on the idea page. A skill that names that page is chosen before a skill that only names the page kind. App help still answers on the Social board. |
| **ID-8** | Social's "no AI" rule stays everywhere else. This phase's exception is titles on Ideas, and a note draft on an open idea. Hook, caption, and script wait. |

The model is the existing Halo Sense model, `OPENAI_LIORA_MODEL`, default `gpt-4o-mini`. Same account as the panel. Same agreement, switch, redaction, and audit. No title, steer, or note is logged or stored in the audit.

---

## Acceptance gate

- [x] Generate adds the chosen count of title-only cards to Ideas. Chosen is unchanged.
- [x] Refresh rewrites one untouched title. Undo removes the other untouched cards from that batch. A card the doctor opened stays.
- [x] On an open idea, a draft inserts into the note. The Social board still answers an app question, and that ask does not receive the profile.
- [x] Desk and editor logins are refused. Logs and audit rows hold no title, steer, or note.

---

## Scope Guard — DO NOT TOUCH

- No card on Chosen, Making, or Ready. No hook, caption, script, or first comment.
- No "more like this." No ideas from visit counts. No look at a file.
- The title route does not write a social card.
- No new table and no new column on the card.
- App help is not retuned. Production switches stay off.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-14`](./Tasks/task-lio-14-idea-titles.md) | Idea titles | M | lio-11 |
| [`lio-15`](./Tasks/task-lio-15-ideas-column.md) | Add with Halo Sense | M | lio-14 |
| [`lio-16`](./Tasks/task-lio-16-idea-note.md) | The note on an open idea | M | lio-14 |
| [`lio-17`](./Tasks/task-lio-17-phase-3-gate.md) | Phase 3 gate | S | lio-15, lio-16 |
