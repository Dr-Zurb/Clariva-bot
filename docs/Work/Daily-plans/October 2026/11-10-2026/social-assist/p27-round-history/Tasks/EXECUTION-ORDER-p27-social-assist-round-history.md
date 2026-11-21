# Execution order — p27 round history

> Sibling document of [`plan-p27-social-assist-round-history-batch.md`](../plan-p27-social-assist-round-history-batch.md).

The read route first. The thread and the Ready summary can then run side by side. Old times wait until the dividers exist, because a time has to know which round it sits in.

```
Wave 1 (Read — ~3h, single lane):
  Lane α  ──── soc-99 (S, Grok)

Wave 2 (Screens — ~12h, two lanes):
  Lane α  ──── soc-100 (L, Grok) → soc-101 (M, Grok)
  Lane β  ──── soc-102 (M, Grok)

Wave 3 (Gate — ~1h, single lane):
  Lane α  ──── soc-103 (S, Grok)
```

**Wall-clock:** ~16h.
**Agent-time:** ~20h.

**Bottleneck:** `soc-100`. Folding must not break scroll-to-bottom or the unread markers.

### Wave 1 — Read

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-99 | S | Grok | Both `/turns` routes | The editor never receives a staff id. |

### Wave 2 — Screens

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-100 | L | Grok | The review thread and the change list | Keep CH-18…23. |
| 1 | soc-101 | M | Grok | The time chips and frame opening | Do not seek on an older cut. |
| 0 | soc-102 | M | Grok | The Ready sheet | A small component of its own. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-103 | S | Grok | The batch gate | Dummy data. Do not post. |
