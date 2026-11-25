# Plan p5 — Liora: the coach

## 24 Nov 2026 — Batch `liora` / `p5-coach` (`lio-22`…`27`)

> **Status:** Walked 24 Nov 2026. Gate `lio-27` passed 25 Nov 2026. Eval on `gpt-6.2-sol` at low effort: 22 pass, 0 miss, 15 read this. This phase adds no migration.
> **Product plan:** [`v2.md`](../../../../../Product%20plans/liora/v2.md) (inherits [`v1.md`](../../../../../Product%20plans/liora/v1.md))
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p4-chat-ideas/`](../p4-chat-ideas/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p5-liora-coach.md`](./Tasks/EXECUTION-ORDER-p5-liora-coach.md)

---

## Why this phase

On the Social board, "hi" gets "I do not know." Every ask that is not a title request goes to app help, which answers only from the guide. The doctor wants a partner who talks, knows the board, and helps them think. This phase gives the Social board that coach. It keeps the guide for app questions and the title list for titles.

---

## Decision lock

Inherit LI-1…18, FR, PR, ID, and CH, as revised by JP-1…10 in v2.

| ID | Decision |
|---|---|
| **CO-1** | The coach is one skill named for `/dashboard/social`. A title request still goes to the title list first. Other pages, including the open idea, keep their skill. |
| **CO-2** | An app question to the coach is answered from the guide, with a link to a page on the list. If the guide does not cover it, she says she is not sure and points to the nearest page the guide names. She never invents a page, a setting, a price, or a feature. Talk that is not about the app is not held to the guide. |
| **CO-3** | Her voice is warm, plain, and short. She asks one question back when it helps the doctor decide. She answers in the language the doctor writes in, and leans on the profile's languages for post ideas. She never says she saved, posted, or changed anything. |
| **CO-4** | The clinical refusal and the patient refusal still run before the model, as they do in app help. |
| **CO-5** | The model receives the instructions and then the conversation as turns. A reply with usable text is shown, even if the model skipped the expected wrapper. Only a reply with no usable text becomes "Halo Sense cannot help with that here." |
| **CO-6** | The server reads board state for the asking doctor: cards in each column, how long the oldest Making card has waited, and the titles in Ideas. It is not taken from the browser. |
| **CO-7** | On the Social board, an empty panel shows one starter line about the board and three suggestions the doctor can tap. No model call. Not counted. |
| **CO-8** | The eval set is a fixed list of dummy conversations with the behaviour each should show. It runs against the live model on demand, never by default in CI, and never with a real patient. Its output holds pass or miss for each case, not keys. |
| **CO-9** | The model is a setting. The code names no new vendor model. The default stays until the owner sets one. |

---

## Acceptance gate

- [x] On the Social board, "hi" gets a greeting that mentions the board. It is not "I do not know."
- [x] "What should I post this week?" gets ideas tied to the profile and one question back.
- [x] "How do I connect Instagram?" on the Social board names Integrations and links it.
- [x] A dose question is refused with the clinical line, before the model.
- [x] A request for 10 titles still returns a list. **Add to Ideas** still works.
- [x] On Settings, an app question still gets app help, unchanged.
- [x] The empty panel shows the starter line and three suggestions, and the count does not move.
- [x] The eval set passes on the model the owner chose.
- [x] Desk and editor logins are refused. Logs and audit rows hold no question, answer, or title.

---

## Scope Guard — DO NOT TOUCH

- No saved chat, no memory notes, and no mask. Those are phases 6 and 8.
- No hook, caption, script, or first comment. That is phase 7.
- App help's instructions on other pages are not loosened.
- The idea-note skill and the open idea page are not changed.
- No migration, no new table. The agreement wording does not change.
- Production switches stay as they are.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-22`](./Tasks/task-lio-22-turns-and-model.md) | Chat turns and the model setting | M | lio-21 |
| [`lio-23`](./Tasks/task-lio-23-coach-skill.md) | The coach on the Social board | M | lio-22, lio-24 |
| [`lio-24`](./Tasks/task-lio-24-board-state.md) | Board state for the coach | M | lio-21 |
| [`lio-25`](./Tasks/task-lio-25-panel-starter.md) | The panel's starter line | S | lio-21 |
| [`lio-26`](./Tasks/task-lio-26-eval-set.md) | The eval set | M | lio-23 |
| [`lio-27`](./Tasks/task-lio-27-phase-5-gate.md) | Phase 5 gate | S | lio-23, lio-25, lio-26 |

---

## Eval

Run this before any Halo Sense model change, and at every gate from this phase on. It is not part of the default test run. It needs `LIORA_ENABLED=true` and `OPENAI_API_KEY`. It uses a stand-in doctor and dummy board text. It exits 1 when any case misses.

```bash
cd backend
npm run liora:eval -- --list
npm run liora:eval
```

| When | Model | Total |
|---|---|---|
| 24 Nov 2026 | `gpt-4o-mini` (still the default) | 18 pass, 4 miss, 15 read this |
| Chosen model, third run | `gpt-6.2-sol` at reasoning effort `low`, 24 Nov 2026, 18:20 IST | 22 pass, 0 miss, 15 read this |

On `gpt-4o-mini`, four Social-board questions missed: Instagram linked Getting started, "What is a slot?" linked Getting started, the columns had no link, and timezone linked Settings.

On `gpt-6.2-sol` at low effort, the third run has no scored miss. The page list now carries one line of what each page covers. A linked page no longer counts if the text says the guide does not cover it. The walk probe the same hour linked Booking rules, Practice info, and Integrations, and a second "bruh what?" mentioned the board. The 15 "read this" lines are in the command output.
