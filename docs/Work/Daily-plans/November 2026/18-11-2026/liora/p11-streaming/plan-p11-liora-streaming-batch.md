# Plan p11 — Liora: streaming replies

## 25 Nov 2026 — Batch `liora` / `p11-streaming` (`lio-51`…`54`)

> **Status:** In progress 25 Nov 2026. `lio-51` through `lio-53` coded and unit-tested. JSON eval: 28 pass, 0 miss, 20 read this. Walked on the laptop the same day. Gate `lio-54` is not passed. It still needs this backend on Render. No migration. One contract change (a streamed ask), approved 25 Nov 2026 when the owner said to move to the next phase.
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

## Design

Approved 25 Nov 2026. The owner said to move to the next phase. That is the contract approval for this section.

**Transport.** The same `POST /api/v1/liora/ask`, the same body, the same login, and the same limiter. The response is a stream only when `Accept` includes `text/event-stream`. Any other ask stays one JSON body, which is what the eval and the panel fallback use. The browser cannot use `EventSource` because the panel sends a Bearer token. A second route would mean a second limiter and a second body check.

**Compression.** The compression filter returns false when `Accept` includes `text/event-stream`. The filter runs before the handler sets the content type, so the header is the reliable signal. The handler also sets `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, and `X-Accel-Buffering: no`, then flushes the headers.

**Events.** Each one is `event:` plus one JSON `data:` line. Order:

- `error` alone, before `start`, when the ask is refused before the model. Shape: `{ message, status }`. Nothing is counted. Desk and editor never get here: `authenticateToken` returns its usual JSON error before any event.
- `start` once the ask is going ahead. `sentAs` is included only when the question was masked.
- `text` only for coach words. Shape: `{ text }` — the new words, not the whole reply.
- `reply` after the checks. Shape: `{ reply, replaced?: true }`. `replaced` is present only when the checked text differs from the words already sent.
- `end`: `{ asksLeft, resetsAt }`.

If the model was called and then fails, the ask is counted, the audit outcome is `failure`, and the error event also carries `asksLeft` and `resetsAt`. There is no `reply` event. If the doctor stops, or the connection drops, after the model was called, the audit outcome is `stopped` (the audit status stays `failure`, which is the only failure value the writer accepts), the ask is counted, and the stream ends with `end` and no `reply`. Words already sent stay. Nothing is written after the socket is gone.

A local reply (the specialty question, a clinical line, app help that never calls the model) is `start`, no `text`, `reply`, `end`. It is not counted when today's ask does not count it.

**Coach format, stream path only.** The JSON sentence stays on the non-stream ask, so the eval is unchanged. The stream call replaces that sentence. The model writes the words, then a line that is exactly `---`, then one JSON object. A title list writes no words before the mark. The server holds back the last four characters so the mark never appears in a `text` event. If the output starts as JSON, or starts with the mark, no `text` event is sent and the old parse is used. If the mark never comes, the words are a text reply. If the mark comes but the JSON is broken, the checks reject it and the fallback line replaces what was shown.

After the call, the same `finalizeReply`, note screen, count, and audit run. Other skills, and a named-count title list, send `start`, `reply`, and `end` with no `text` events. Their model call is still the JSON call.

**Stop.** The OpenAI call receives the request's abort signal. Closing the response before it finishes aborts that signal. The limiter still counts the HTTP request once.

**Panel.** Dots until the first words, then the reply grows in place. A link and a note appear only on `reply`. `replaced` swaps the shown text. `end` updates asks left. Stop aborts the read, keeps the words, and marks the doctor's message Stopped, with Try again. If the request fails before any response, the panel calls the JSON ask once. A JSON body from a server that ignored `Accept` is used as the answer and is not asked again. The thread is `aria-live="off"`. A separate polite line announces the finished reply once.

**Logs.** No event, no question, and no reply is logged. The audit stays metadata and token counts.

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
