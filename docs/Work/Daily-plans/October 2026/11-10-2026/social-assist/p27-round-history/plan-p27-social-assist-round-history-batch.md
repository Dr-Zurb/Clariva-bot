# Plan p27 — Social: round history

## 18 Nov 2026 — Batch `social-assist` / `p27-round-history` (`soc-99`…`103`)

> **Status:** Coded 18 Nov 2026 through `soc-102`. The browser gate `soc-103` is not walked. Apply migration `286` first.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p26-rounds/`](../p26-rounds/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p27-social-assist-round-history.md`](./Tasks/EXECUTION-ORDER-p27-social-assist-round-history.md)

---

## Why this phase

Phase 26 records every round. The thread still reads as one long list. A time in an old message jumps on the current video. After Ready the doctor cannot see how the card went.

---

## Decision lock

Inherit CH-1…44.

| ID | Decision |
|---|---|
| **CH-45** | The thread shows a divider for each step in this handoff: **Cut 2 · 14 Nov**, **Round 1 sent · 5 changes**, **Round 3 sent · extra**, **Cut 5 · no changes requested**, and **Your file** or **The doctor's file**. |
| **CH-46** | Rounds before the current one fold into one line: **Round 1 · 5 changes · 12 messages**. Tap opens it. The current round stays open. A folded round with unread lines opens itself. The change list folds by round the same way: **Round 1 · 4 of 5 done**. |
| **CH-47** | A time in a message from an older cut does not move the current video. It opens that message's frame when there is one. Otherwise it says **This was Cut 1. Only the latest cut is kept.** Older cut files stay deleted. Messages from before phase 26 have no cut and keep today's behavior. |
| **CH-48** | A Ready or Posted card that had a handoff shows the doctor one line from the timeline: the editor, cuts, rounds, extra rounds, and days with each side. The editor does not see it. |
| **CH-49** | Days with the editor run from a handoff or a Send to the next cut. Days with the doctor run from a cut to the next Send, **Mark ready**, or take-back. |
| **CH-50** | Leave out comparing two cuts, keeping old files, an editor history page, export, and AI summaries. |

How the card sits after phase 26:

- The timeline holds every step and survives **Mark ready**.
- Lines carry their cut from migration `286`. Lines from before have none.
- Replacing a file deletes the previous file at once. Only the current cut can play.
- Ending the handoff clears the editor's name. The timeline keeps the editor login.

---

## Acceptance gate

- [ ] Both sheets show dividers in order, and the other sheet gets a new divider without a reload.
- [ ] Older rounds fold. The current round is open. A round with unread lines opens.
- [ ] A time on an older cut opens its frame or says the cut is not kept.
- [ ] The Ready card's line matches the walk. The editor cannot see it.

---

## Scope Guard — DO NOT TOUCH

- No schema. No new email. Do not keep older files.
- The message bar, the scroll rules, and frame drawing stay.
- Do not grow `SocialCardPanel.tsx` beyond placing the summary.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-99`](./Tasks/task-soc-99-timeline-routes.md) | Reading the timeline | S | soc-98 |
| [`soc-100`](./Tasks/task-soc-100-round-dividers.md) | Dividers and folded rounds | L | soc-99 |
| [`soc-101`](./Tasks/task-soc-101-old-times.md) | Old times on old cuts | M | soc-100 |
| [`soc-102`](./Tasks/task-soc-102-ready-summary.md) | How the card went | M | soc-99 |
| [`soc-103`](./Tasks/task-soc-103-phase-27-gate.md) | Phase 27 gate | S | soc-99…102 |
