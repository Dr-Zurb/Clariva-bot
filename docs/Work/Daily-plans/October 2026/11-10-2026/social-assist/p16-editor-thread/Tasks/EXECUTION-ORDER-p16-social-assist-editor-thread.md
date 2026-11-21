# Execution order — p16 the editor replies

> Sibling document of [`plan-p16-social-assist-editor-thread-batch.md`](../plan-p16-social-assist-editor-thread-batch.md).

One lane. The screen needs the write, and the write needs the role to be allowed.

```
Wave 1 (Who wrote it — ~2h, single lane sequential):
  Lane α  ──── soc-48 (S, close review)

Wave 2 (The send and the two sides — ~8h, single lane sequential):
  Lane α  ──── soc-49 (M, close review) → soc-50 (M, Sonnet)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-51 (S, Sonnet)
```

**Wall-clock:** ~11h.
**Agent-time:** ~11h.

**Bottleneck:** Wave 1. Do not let the editor replace the card’s file in this phase.

### Wave 1 — Who wrote it

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-48 | S | Close review | Migration `277`, the doctor turn save | Confirm `277` is applied. Widen the check. Do not rewrite `277`. No new policy. |

### Wave 2 — The send and the two sides

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-49 | M | Close review | The editor card read, the doctor turn save, the still mint | The route sets the role. A frame JPEG does not become the card file. |
| 1 | soc-50 | M | Sonnet | `SocialCardReview`, the editor open page | Reuse the box. Hide **Mark ready** for the editor. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-51 | S | Sonnet | The batch gate | Dummy card with a file that is not a patient. Do not post. Do not write the email or the password into the task. |

**Close review:** soc-48 and soc-49 decide who may write a line. Read the existing turn save and the editor seat before writing. Do not invent a second RLS style. Do not grant a desk capability.
