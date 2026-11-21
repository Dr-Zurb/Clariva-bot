# Execution order — p21 seen and unread

> Sibling document of [`plan-p21-social-assist-thread-seen-batch.md`](../plan-p21-social-assist-thread-seen-batch.md).

The table comes first. The sheet and the lists then run in two lanes.

```
Wave 1 (Read times — ~5h, single lane sequential):
  Lane α  ──── soc-69 (M, Grok + close review)

Wave 2 (Seen and counts — ~5h, two lanes after wave 1):
  Lane α  ──── soc-70 (M, Grok)
  Lane β  ──── soc-71 (M, Grok)

Wave 3 (Divider — ~3h, single lane sequential):
  Lane α  ──── soc-72 (S, Grok)

Wave 4 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-73 (S, Grok)
```

**Wall-clock:** ~14h if wave 2 runs together. ~18h if it does not.
**Agent-time:** ~18h.

**Bottleneck:** Wave 1. A new table with a read policy. Apply `283` before wave 2.

### Wave 1 — Read times

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-69 | M | Grok + close review | Migration `282`, `clearSocialCardTurns`, both turn list routes | Server writes only. Forward only. Clamp to the newest line. Same read rule as the lines. |

### Wave 2 — Seen and counts

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-70 | M | Grok | The watcher from `soc-60`, the sheet’s scroll state | Mark read only when open, visible, and at the bottom. “Seen” on your newest line only. |
| 0 | soc-71 | M | Grok | `listEditorCards`, `listSocialCards`, `EditorHome.tsx`, `SocialBoard.tsx`, `Sidebar.tsx` | Counts, not words. No query per card. |

### Wave 3 — Divider

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-72 | S | Grok | The sheet after `soc-70`, **Mark ready** on Draft and Review | Land on “New”. Ask once before Mark ready with unread editor lines. |

### Wave 4 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-73 | S | Grok | The batch gate | Two dummy editors. Do not post. Do not write an email or a password into the task. |

**Close review:** `soc-69` adds a table and a read policy, and new write routes. Read `282` first. No write policy. The row holds no words.
