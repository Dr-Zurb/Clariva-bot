# Plan p11 — Liora: streaming replies

## 25 Nov 2026 — Batch `liora` / `p11-streaming` (`lio-51`…`54`)

> **Status:** Planned 25 Nov 2026. Not started. Starts after gate `lio-50`. No migration. One contract change (a streamed ask).
> **Product plan:** [`v3.md`](../../../../../Product%20plans/liora/v3.md) — CX-9
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p10-smart-ideas/`](../p10-smart-ideas/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p11-liora-streaming.md`](./Tasks/EXECUTION-ORDER-p11-liora-streaming.md)

---

## Why this phase

Today the doctor sees three dots until the whole reply exists. On `gpt-6.2-sol` at low effort, a few-hundred-word reply takes several seconds after the first word. Showing words as they are written is the biggest change in how fast she feels.

What makes it careful: the coach replies as JSON today (`skills/coach.ts`: "Reply as JSON only", with `kind`, `text`, `pageKey`, `note`), and the checks run on the whole reply after the model (`finalizeReply`, the coach's `checkReply`, the note checks). The writing skill's never list must see the whole draft. `compression` in `backend/src/index.ts` buffers responses over 1 KB.

---

## Decision lock

Inherit everything through v3. CX-9 applies here.

| ID | Decision |
|---|---|
| **ST-1** | Only coach text streams. App help, the writing skill, title lists, the idea note, and local refusals answer whole, exactly as now. |
| **ST-2** | The doctor never sees JSON or any machinery. The words stream. A link and a note proposal arrive after the words. |
| **ST-3** | The whole reply is still checked after the model. If the checks change it, the final reply replaces the streamed text. If they reject it, the fallback line replaces it. |
| **ST-4** | **Stop**, closing the panel, or a dropped connection ends the model call on the server. An ask is counted once the model is called, as now. |
| **ST-5** | **Sent as** is known before the model runs and arrives first. Asks left and the reset time arrive at the end. |
| **ST-6** | The non-streamed ask keeps working. The eval runner uses it, and the panel falls back to it if a stream cannot start. |
| **ST-7** | Nothing streamed is logged. Audit stays metadata only, with token counts from the finished call. |

---

## Acceptance gate

- [ ] On Render, a coach reply's first words show within about two seconds and the rest fills in.
- [ ] A hook and caption draft, a title list, and an app-help answer still arrive whole.
- [ ] A coach link and a note proposal appear after the words, never as JSON.
- [ ] **Stop** mid-reply ends the server's model call. The message shows **Stopped.**
- [ ] A reply the checks change is replaced on screen.
- [ ] The eval set still passes. Logs and audit hold no words.

---

## Scope Guard — DO NOT TOUCH

- The never list, the mask, the agreement, and counting rules.
- The writing skill, app help, and the title route stay non-streamed.
- No migration.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-51`](./Tasks/task-lio-51-stream-design-and-contract.md) | Stream design and contract | M | lio-50 |
| [`lio-52`](./Tasks/task-lio-52-server-stream.md) | The server streams coach text | L | lio-51 |
| [`lio-53`](./Tasks/task-lio-53-panel-stream.md) | The panel shows the stream | M | lio-51 |
| [`lio-54`](./Tasks/task-lio-54-phase-11-gate.md) | Phase 11 gate | S | lio-52, lio-53 |
