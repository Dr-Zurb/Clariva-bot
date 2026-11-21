# Execution order — p3 ideas

> Sibling document of [`plan-p3-liora-ideas-batch.md`](../plan-p3-liora-ideas-batch.md).

One lane through the title route. The column and the open idea can then proceed side by side. The gate waits for both.

```
Wave 1 (Titles — ~3h):
  Lane α  ──── lio-14 (M, Grok high)

Wave 2 (Column and note — ~4h, two lanes):
  Lane α  ──── lio-15 (M, Grok)
  Lane β  ──── lio-16 (M, Grok)

Wave 3 (Gate — ~1h):
  Lane α  ──── lio-17 (S, Grok)
```

**Wall-clock:** ~8h.
**Agent-time:** ~12h.

**Bottleneck:** `lio-14`. The column and the note both call it, and neither writes the social card from that route.

**Owner checkpoint:** migration `288` applied 21 Nov 2026. This phase adds no migration. Gate `lio-17` passed 21 Nov 2026.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-14 | M | Grok high | The ask route from `lio-04`, the profile provider from `lio-11` | Same OpenAI client and Halo Sense model. Returns titles only. |
| 1 | lio-15 | M | Grok | The Ideas add control, the card create path | Stack lasts for the sitting. |
| 2 | lio-16 | M | Grok | The panel handoff from `lio-08`, skill match from `lio-03` | Idea page wins over the content kind. |
| 3 | lio-17 | S | Grok | The batch gate | Passed 21 Nov 2026. Cards cleared. |
