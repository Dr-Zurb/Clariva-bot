# Plan p4 — Liora: ideas from the chat

## 21 Nov 2026 — Batch `liora` / `p4-chat-ideas` (`lio-18`…`21`)

> **Status:** Walked 21 Nov 2026. `lio-18`, `lio-19`, and `lio-20` are coded. Gate `lio-21` passed. Gates `lio-13` and `lio-17` passed the same day. This phase adds no migration.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/liora/v1.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p3-ideas/`](../p3-ideas/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p4-liora-chat-ideas.md`](./Tasks/EXECUTION-ORDER-p4-liora-chat-ideas.md)

---

## Why this phase

The quick control is a count and a topic. A doctor who wants to talk first needs the chat. They discuss, then name the set: 3, 5, or 10. Those titles land in Ideas only after they press **Add to Ideas**.

The cap of 5 stays on the quick control. The chat is not that form.

---

## Decision lock

Inherit LI-1…18, FR-1…8, PR-1…7, and ID-1…8.

| ID | Decision |
|---|---|
| **CH-1** | The Ideas control is labeled **Add quick ideas**. The optional line is labeled **Topic**. The count stays 1 to 5. Generate, the stack, Refresh, and Undo stay as phase 3. |
| **CH-2** | On the Social board, a question about the app still gets app help. A question that asks her to suggest post titles gets a list in the chat. The panel does not keep its own list of phrases. The server decides. Revised 24 Nov 2026 by JP-1 (`lio-23`): the coach answers on the Social board, including an app question from the guide. A title request still returns a list. |
| **CH-3** | The list is the confirm. **Add to Ideas** creates exactly those titles as idea cards, through the existing card add. She does not create, edit, or delete a card. Chosen is still a drag. |
| **CH-4** | The doctor names the count in the chat. One reply holds at most **20** titles. Asking for more returns 20, and the reply says another ask can do the rest. One list is one ask. Creating the cards is not an ask. |
| **CH-5** | She reads the profile, the titles already in Ideas, and the recent lines of this chat. She does not read notes, files, patients, or visit counts. A failed profile read still returns titles. |
| **CH-6** | Cards added from the chat join the same sitting stack as a quick batch. Refresh and Undo follow phase 3. After a reload the titles remain and the stack is gone. |
| **CH-7** | An open idea still drafts the note. The title list is for the Social board, when no idea sheet is open. Close the sheet to ask for a batch. |
| **CH-8** | Social's "no AI" rule stays everywhere else. This phase adds one exception: a title list in the chat that the doctor adds to Ideas. Revised 25 Nov 2026 by JP-7: an open Making or Ready card can also take a hook and a caption draft. The doctor inserts it. Script and first comment stay out. |

The model stays `OPENAI_LIORA_MODEL`. Same agreement, switch, redaction, and audit. No title, topic, or chat line is logged or stored in the audit.

---

## Acceptance gate

- [x] **Add quick ideas** still offers 1 to 5, and the topic line is labeled **Topic**.
- [x] A chat on the Social board can return 10 titles. **Add to Ideas** creates those 10 in Ideas. Chosen is unchanged.
- [x] Asking for more than 20 returns 20. An app question on the Social board still gets app help, and that ask does not receive the profile.
- [x] The new cards can be refreshed and undone like a quick batch. An opened card stays.
- [x] Desk and editor logins are refused. Logs and audit rows hold no title or chat line.

---

## Scope Guard — DO NOT TOUCH

- No card on Chosen, Making, or Ready from **Add to Ideas**.
- No hook, caption, script, or first comment. No note on each new card.
- The title route does not write a social card.
- No new table and no new column on the card.
- App help's instructions are not rewritten. Production switches stay off.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-18`](./Tasks/task-lio-18-quick-ideas-label.md) | Quick ideas label | S | lio-15 |
| [`lio-19`](./Tasks/task-lio-19-chat-title-list.md) | A longer title list | M | lio-14 |
| [`lio-20`](./Tasks/task-lio-20-add-from-chat.md) | Add to Ideas from the chat | M | lio-18, lio-19 |
| [`lio-21`](./Tasks/task-lio-21-phase-4-gate.md) | Phase 4 gate | S | lio-20 |
