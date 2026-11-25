# Plan p9 — Liora: chat feel

## 25 Nov 2026 — Batch `liora` / `p9-chat-feel` (`lio-41`…`46`)

> **Status:** Passed 25 Nov 2026. `lio-41` through `lio-45` are coded. Gate `lio-46` passed. The numbered list and bold were seen on the walk. The image string was not written by the model; the panel test shows that reply as text and creates no image. Frontend only. No migration, no contract change.
> **Product plan:** [`v3.md`](../../../../../Product%20plans/liora/v3.md) — CX-1…CX-5
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p8-memory/`](../p8-memory/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p9-liora-chat-feel.md`](./Tasks/EXECUTION-ORDER-p9-liora-chat-feel.md)

---

## Why this phase

The panel now sends like a real chat (see v3, **Already done**). It still loses the chat when it closes, shows lists as plain text, makes the doctor type every follow-up, adds a whole title list or nothing, and jumps to the bottom while the doctor is reading. This phase fixes those five, in the browser only.

---

## Decision lock

Inherit everything through v3. CX-1…CX-5 apply here.

| ID | Decision |
|---|---|
| **CF-1** | The conversation moves out of `HaloSensePanel` into state that outlives the panel, held by the shell next to the draft. It is memory only. No `localStorage`, `sessionStorage`, IndexedDB, or server call holds it. |
| **CF-2** | What clears the chat: a reload, a one-patient page, signing out, **New chat**, and turning her off. Closing the panel and moving between offered pages do not. An answer in flight when the panel closes is dropped, and its message shows **Stopped.** |
| **CF-3** | The formatter is a small, owned renderer or a vetted library with raw HTML off. It handles paragraphs, line breaks, `**bold**`, `*italics*`, `-` and `1.` lists. Anything else shows as typed. Doctor messages stay plain text. |
| **CF-4** | Follow-up buttons show only under the latest reply, and only when nothing is in flight. Text: none for refusals and app-help links. Titles: **More like these**, **In Hindi**, **Shorter titles**. Draft: **Shorter**, **In Hinglish**, **Another version**. Coach text: none in this phase. The owner can change the wording before the gate. |
| **CF-5** | A title list renders from `reply.titles` as tick boxes, all ticked. The button reads **Add 5 to Ideas**, with the ticked count. After adding, the list shows which were added. |
| **CF-6** | Following new messages pauses when the doctor scrolls more than about one line above the bottom. **Jump to latest** brings it back. Sending a message always jumps to the bottom. |
| **CF-7** | On screens at least `lg` wide, a widen button switches the panel between its current width and a wider one. The choice is remembered under its own browser key, like open or closed. On phones the panel stays full screen. |

---

## Acceptance gate

- [x] Ask, close the panel, reopen: the chat is there. Go to Settings and back to Social: still there. Reload: gone.
- [x] Open a one-patient page with a chat going: the chat is gone when she is next opened.
- [x] A reply with a numbered list and bold shows as a list and bold. A reply containing `<img src=x onerror=alert(1)>` shows that text and no image.
- [x] Under a title list: three follow-up buttons. Tapping **More like these** sends that ask. Older replies show no buttons.
- [x] Untick two of five titles: **Add 3 to Ideas** creates three cards.
- [x] Scroll up during a reply: the view stays. **Jump to latest** shows and works.
- [x] Widen the panel on a laptop, reload: still wide. On a phone width: full screen, no widen button.
- [x] No chat text in `localStorage`, `sessionStorage`, or the console. All Halo Sense tests pass.

Walk, 25 Nov 2026: the numbered list and bold held. The image string showed as text in the doctor's message and created no image. Asked again to write that line, she refused. Closed the same day on the panel test, which feeds that reply and checks the text with no image. Storage held no questions, the follow-up asks logged nothing, and 64 frontend Halo Sense tests passed. **Ask again** resent a short ask after the laptop limit was raised to 100. Record: [`task-lio-46-phase-9-gate.md`](./Tasks/task-lio-46-phase-9-gate.md).

---

## Scope Guard — DO NOT TOUCH

- No backend, contract, or migration change.
- Do not undo the 25 Nov send behaviour: instant message, edit, Stop, Try again, Ask again, Copy.
- The agreement card, the profile screen, and the note proposal keep their behaviour.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-41`](./Tasks/task-lio-41-chat-stays-in-tab.md) | The chat stays in the tab | M | lio-40 |
| [`lio-42`](./Tasks/task-lio-42-formatted-replies.md) | Formatted replies | M | lio-40 |
| [`lio-43`](./Tasks/task-lio-43-follow-up-buttons.md) | Follow-up buttons | S | lio-41 |
| [`lio-44`](./Tasks/task-lio-44-pick-titles.md) | Pick which titles to add | S | lio-40 |
| [`lio-45`](./Tasks/task-lio-45-scroll-and-width.md) | Scrolling and a wider panel | S | lio-41 |
| [`lio-46`](./Tasks/task-lio-46-phase-9-gate.md) | Phase 9 gate | S | lio-41…45 |
