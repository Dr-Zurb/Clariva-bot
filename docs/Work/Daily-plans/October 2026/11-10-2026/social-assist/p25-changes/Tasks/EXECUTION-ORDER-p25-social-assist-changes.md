# Execution order — p25 the change list

> Sibling document of [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md).

The table comes first. The routes are the only way in. Live updates land before the sheet, so the sheet is born on the live list. The cut and **Mark ready** wait until a row can be seen. The gate walks both sides.

```
Wave 1 (Rows — ~5h, single lane):
  Lane α  ──── soc-85 (M, Grok)

Wave 2 (Routes — ~5h, single lane):
  Lane α  ──── soc-86 (M, Grok)

Wave 3 (Sheet — ~9h, single lane sequential):
  Lane α  ──── soc-87 (S, Grok) → soc-88 (L, Grok)

Wave 4 (Round — ~4h, single lane):
  Lane α  ──── soc-89 (M, Grok)

Wave 5 (Gate — ~1h, single lane):
  Lane α  ──── soc-90 (S, Grok)
```

**Wall-clock:** ~24h. One sheet, so the lanes do not split.
**Agent-time:** ~24h.

**Bottleneck:** `soc-88`. The list has to sit above the messages without pushing the thread off the screen.

### Wave 1 — Rows

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-85 | M | Grok | Migrations `282` and `284`, `editor_can_read_social_card_turn` | Take `285`. No write policy. Close review on the read policy. |

### Wave 2 — Routes

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-86 | M | Grok | `addEditorCardTurn`, `handedCard` | Same Cut gate as a line. The body cannot pick who added the row. |

### Wave 3 — Sheet

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-87 | S | Grok | `watchSocialCardTurns`, migration `282` | Wake on a row change. Do not draw the list yet. |
| 1 | soc-88 | L | Grok | `SocialCardReview.tsx` thread column | The message list stays the scroller. An empty list takes no space. |

### Wave 4 — Round

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-89 | M | Grok | `attachEditorCardFile`, the unread **Mark ready** strip | Only **Next cut** folds. Open rows stay. |

### Wave 5 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-90 | S | Grok | The batch gate | Dummy card and dummy files. Do not post. Walk the doctor and the editor. |
