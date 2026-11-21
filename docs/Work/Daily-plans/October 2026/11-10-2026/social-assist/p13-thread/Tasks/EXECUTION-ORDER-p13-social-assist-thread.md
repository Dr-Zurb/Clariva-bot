# Execution order — p13 thread

> Sibling document of [`plan-p13-social-assist-thread-batch.md`](../plan-p13-social-assist-thread-batch.md).

One lane. The list reads who wrote the line, so the screen does not start before that fact is on the row.

```
Wave 1 (The side — ~2h, single lane sequential):
  Lane α  ──── soc-36 (S, Sonnet)

Wave 2 (The list — ~8h, single lane sequential):
  Lane α  ──── soc-37 (M, Sonnet) → soc-38 (M, Sonnet)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-39 (S, Sonnet)
```

**Wall-clock:** ~11h.
**Agent-time:** ~11h.

**Bottleneck:** Wave 1. Do not add a live subscription, an editor route, or a second chat table in this phase.

### Wave 1 — The side

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-36 | S | Sonnet | Migrations through `276`, the turn RLS from phase 12 | Doctor only. Existing lines count as the doctor’s. No new policy. |

### Wave 2 — The list

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-37 | M | Sonnet | `SocialCardReview`, soc-36 | Bubbles and the clock. The box stays. |
| 1 | soc-38 | M | Sonnet | soc-37 | Unsent line, retry, discard. One stored line. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-39 | S | Sonnet | The batch gate | Signed-in walk. Dummy title. Nothing sent. |

**Close review:** soc-36 adds a fact to a doctor-owned table. Read the existing turn policy before writing. Do not invent a second RLS style. If the change needs a new policy or a new role, stop.
