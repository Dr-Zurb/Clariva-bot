# Execution order — p26 rounds

> Sibling document of [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md).

The table first. Then the server writes every step. **Send changes** and the editor's number can run side by side. The sheet waits for the route and the live wake. The board and the editor's list wait for the number.

```
Wave 1 (Timeline — ~6h, single lane):
  Lane α  ──── soc-91 (L, Grok)

Wave 2 (Steps — ~7h, single lane):
  Lane α  ──── soc-92 (L, Grok)

Wave 3 (Routes — ~5h, two lanes):
  Lane α  ──── soc-93 (M, Grok)
  Lane β  ──── soc-94 (M, Grok)

Wave 4 (Screens — ~10h, two lanes):
  Lane α  ──── soc-95 (S, Grok) → soc-96 (L, Grok)
  Lane β  ──── soc-97 (M, Grok)

Wave 5 (Gate — ~1.5h, single lane):
  Lane α  ──── soc-98 (S, Grok)
```

**Wall-clock:** ~29.5h.
**Agent-time:** ~38.5h.

**Bottleneck:** `soc-96`. The header, the button, the labels, and the question all land on the review sheet without breaking the message bar or the scroll.

### Wave 1 — Timeline

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-91 | L | Grok | Migrations `281`, `282`, `285` | Take `286`. No write policy. No words in the timeline. |

### Wave 2 — Steps

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-92 | L | Grok | The handoff save, the review clear, the editor file attach, the fold, both line saves | The clear must not touch the timeline. |

### Wave 3 — Routes

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-93 | M | Grok | The doctor's change routes | Doctor only. The server enforces the extra question. |
| 0 | soc-94 | M | Grok | The editor routes, the editor session, the doctor's staff list | The editor writes only their own row. Merge the contract with soc-93. |

### Wave 4 — Screens

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-95 | S | Grok | The open-sheet watch | Wake reason `rounds`. Do not forward the row. |
| 1 | soc-96 | L | Grok | The review header, list, and confirm strip | One strip. Keep CH-18…23. |
| 0 | soc-97 | M | Grok | The board chip, the handoff picker, the editor's list | Place the picker text only. Do not grow the card sheet. |

### Wave 5 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-98 | S | Grok | The batch gate | Dummy card and files. Do not post. Walk both sides. |
