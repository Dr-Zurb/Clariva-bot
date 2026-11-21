# Execution order — p4 chat ideas

> Sibling document of [`plan-p4-liora-chat-ideas-batch.md`](../plan-p4-liora-chat-ideas-batch.md).

The label and the longer list do not depend on each other. The chat button needs both. The gate is last.

`lio-18`, `lio-19`, and `lio-20` are coded 21 Nov 2026. `lio-21` passed 21 Nov 2026.

```
Wave 1 (Label and list — ~3h, two lanes):
  Lane α  ──── lio-18 (S, Grok)
  Lane β  ──── lio-19 (M, Grok high)

Wave 2 (Chat button — ~4h):
  Lane α  ──── lio-20 (M, Grok high)

Wave 3 (Gate — ~1h):
  Lane α  ──── lio-21 (S, Grok)
```

**Wall-clock:** ~8h.
**Agent-time:** ~9h.

**Bottleneck:** `lio-19`. The button cannot show a list longer than 5 until that route allows it.

**Owner checkpoint:** none. This phase adds no migration. Gates `lio-13`, `lio-17`, and `lio-21` passed 21 Nov 2026.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-18 | S | Grok | The Ideas control from `lio-15` | Words only. Count stays 1 to 5. |
| 1 | lio-19 | M | Grok high | The title route from `lio-14` | Ceiling 20. Recent chat lines. Still returns titles only. |
| 2 | lio-20 | M | Grok high | The panel from `lio-07`, the stack from `lio-15` | App help stays on the Social board. Add to Ideas uses the card add. |
| 3 | lio-21 | S | Grok | The batch gate | Passed 21 Nov 2026. Cards cleared. |
