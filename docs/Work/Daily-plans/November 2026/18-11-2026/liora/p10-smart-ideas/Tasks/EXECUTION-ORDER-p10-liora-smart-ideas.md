# Execution order — p10 smart ideas

> Sibling document of [`plan-p10-liora-smart-ideas-batch.md`](../plan-p10-liora-smart-ideas-batch.md).

The coach must be able to return titles before "more" can continue them or the titles can be tuned. The last two can run side by side. The gate is last.

**Implementer:** Grok (owner's choice, 25 Nov 2026).

```
Wave 1 (Coach lists — ~4h):
  Lane α  ──── lio-47 (M, Grok high)

Wave 2 (Continue and fit — ~5h, two lanes):
  Lane α  ──── lio-48 (M, Grok high)
  Lane β  ──── lio-49 (M, Grok)

Wave 3 (Gate — ~1.5h):
  Lane α  ──── lio-50 (S, Grok high)
```

**Wall-clock:** ~10h.
**Agent-time:** ~12h.

**Bottleneck:** `lio-47`. It decides how the coach and the title rules share one path.

**Owner checkpoint:** before `lio-50`, read the eval output for the title cases.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-47 | M | Grok high | `answer.ts`, `ask.ts`, `rules.ts`, `skills/coach.ts`, `skills/idea-titles.ts`, `idea-titles.ts`, CONTRACTS Halo Sense | One title rule set. One ask counted. |
| 1 | lio-48 | M | Grok high | `lio-47`, the panel's ask request in `frontend/lib/liora/api.ts` | Contract change: titles shown in the chat. |
| 2 | lio-49 | M | Grok | `profile.ts`, `notes.ts`, the board provider from `lio-24`, the title prompt | Record why the 25 Nov list was generic. |
| 3 | lio-50 | S | Grok high | The batch gate, `npm run liora:eval` | Walk plus eval. |
