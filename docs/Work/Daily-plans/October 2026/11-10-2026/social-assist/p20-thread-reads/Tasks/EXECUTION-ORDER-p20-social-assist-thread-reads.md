# Execution order — p20 the thread reads like a chat

> Sibling document of [`plan-p20-social-assist-thread-reads-batch.md`](../plan-p20-social-assist-thread-reads-batch.md).

One lane. Every build task changes the review sheet. Nothing here touches the server.

```
Wave 1 (The lines — ~4h, single lane sequential):
  Lane α  ──── soc-65 (M, Grok)

Wave 2 (Days and the box — ~6h, single lane sequential):
  Lane α  ──── soc-66 (S, Grok) ──── soc-67 (M, Grok)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-68 (S, Grok)
```

**Wall-clock:** ~11h.
**Agent-time:** ~11h.

**Bottleneck:** `soc-67`. The box is an editable block with time chips inside it. A new line and Enter must not break a chip.

### Wave 1 — The lines

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-65 | M | Grok | The thread list in `SocialCardReview.tsx`, `review-thread.ts`, the theme tokens | Own lines right and tinted. Groups within 5 minutes. A name above. The editor’s header. |

### Wave 2 — Days and the box

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-66 | S | Grok | `formatTime` in `lib/format-date`, the grouping from soc-65 | Today, Yesterday, then a date. The browser’s time zone. |
| 1 | soc-67 | M | Grok | `onBoxKeyDown`, `trimOverflow`, the send path, the draft state | Enter sends. Not while an IME is composing. Draft kept per card in memory. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-68 | S | Grok | The batch gate | Dummy card. Light and dark. Keyboard only. A screen reader. |

**Close review:** none. If the doctor’s name on the editor side needs a field, stop and raise it. That is a contract change.
