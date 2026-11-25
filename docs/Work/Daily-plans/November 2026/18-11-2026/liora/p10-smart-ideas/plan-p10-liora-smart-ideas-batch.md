# Plan p10 — Liora: smart ideas

## 25 Nov 2026 — Batch `liora` / `p10-smart-ideas` (`lio-47`…`50`)

> **Status:** Passed 25 Nov 2026. `lio-47` through `lio-49` are coded. The owner approved the `shown` wording the same day. Gate `lio-50` passed. Eval: 28 pass, 0 miss, 20 read this. No migration.
> **Product plan:** [`v3.md`](../../../../../Product%20plans/liora/v3.md) — CX-6, CX-7, CX-8
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p9-chat-feel/`](../p9-chat-feel/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p10-liora-smart-ideas.md`](./Tasks/EXECUTION-ORDER-p10-liora-smart-ideas.md)

---

## Why this phase

Walked 25 Nov 2026 on the Social board. "i m out of ideas suggest somethign" matched the phrase rule and went straight to the title route: five general health topics, no question back. "umm okay, i need more" then went to the coach, which cannot return a list. A partner keeps the thread: she offers ideas when ideas help, keeps going when asked for more, and fits them to the doctor.

Today the choice is made in `backend/src/services/liora/answer.ts`: on `/dashboard/social`, `questionWantsIdeaTitles` (in `skills/idea-titles.ts`) sends a question to `suggestIdeaTitles` when it mentions ideas, titles, or posts and asks to write, suggest, or give, or holds a number. Everything else goes to the coach (`skills/coach.ts`), whose reply kinds are text and link.

---

## Decision lock

Inherit everything through v3. CX-6…CX-8 apply here.

| ID | Decision |
|---|---|
| **SI-1** | On the Social board, the coach can answer with a title list. She decides from the conversation, not from a phrase rule. A list from the coach is the same `titles` reply the panel already shows, with **Add to Ideas**. |
| **SI-2** | One ask is one ask. A coach answer that holds a list counts once, whether it takes one model call or two. |
| **SI-3** | Every title list, from the coach or the route, keeps the title rules: at most 20, no clinical steer, no title already in Ideas, no title already shown in this chat. One set of title checks serves both. |
| **SI-4** | The ask request carries the titles already shown in this chat, bounded like the Ideas list. `CONTRACTS.md` documents it. |
| **SI-5** | "More", "5 more", "different ones", "in Hindi", **More like these**, and **Shorter titles** after a list continue it. Hindi or another language follows the request, else the profile's languages. |
| **SI-6** | Titles use the specialty, city, languages, notes, and board state. With no specialty, she asks once what the doctor practises and links the page where it is set. The answer is used for the rest of the chat. |
| **SI-7** | The quick control (**Add quick ideas**) and `POST /liora/idea-titles` keep their behaviour and limits (1 to 5). |

---

## Acceptance gate

- [x] "i m out of ideas suggest something" gets a short line, then titles that fit the specialty, or one question when that helps more.
- [x] "i need more" right after gives new titles. None repeats a title shown or already in Ideas.
- [x] "in Hindi" gives the next titles in Hindi.
- [x] A test doctor with no specialty is asked once, with a link to where it is set.
- [x] "Give me 10 ideas" still returns 10. The quick control still offers 1 to 5.
- [x] An app question on the Social board still links the right page. A dose question is still refused before the model.
- [x] The eval set passes, with the new title cases.
- [x] One ask counted per answer. The API log held no title or question. Audit rows were not opened.

---

## Scope Guard — DO NOT TOUCH

- No migration. No change to the quick control or its route.
- The writing skill and the idea note are not changed.
- App help on other pages is not changed.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-47`](./Tasks/task-lio-47-coach-lists-titles.md) | The coach can answer with titles | M | lio-46 |
| [`lio-48`](./Tasks/task-lio-48-more-continues.md) | "More" continues the list | M | lio-47 |
| [`lio-49`](./Tasks/task-lio-49-titles-fit-the-doctor.md) | Titles fit the doctor | M | lio-47 |
| [`lio-50`](./Tasks/task-lio-50-phase-10-gate.md) | Phase 10 gate | S | lio-48, lio-49 |
