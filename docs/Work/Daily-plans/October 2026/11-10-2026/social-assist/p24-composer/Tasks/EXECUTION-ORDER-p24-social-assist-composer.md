# Execution order — p24 the message box

> Sibling document of [`plan-p24-social-assist-composer-batch.md`](../plan-p24-social-assist-composer-batch.md).

The bar comes first, so the old buttons still work while it is drawn. The menu replaces those buttons. The pasted picture is a small follow. The gate walks both sides.

```
Wave 1 (Bar — ~4h, single lane):
  Lane α  ──── soc-81 (M, Grok)

Wave 2 (Add — ~5h, single lane sequential):
  Lane α  ──── soc-82 (M, Grok) → soc-83 (S, Grok)

Wave 3 (Gate — ~1h, single lane):
  Lane α  ──── soc-84 (S, Grok)
```

**Wall-clock:** ~10h. One file, so the lanes do not split.
**Agent-time:** ~10h.

**Bottleneck:** `soc-81`. The bar has to keep time chips inside the sentence.

### Wave 1 — Bar

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-81 | M | Grok | `SocialCardReview.tsx` composer, `reviewCanSend`, the frame row, the resource dropdown | Do not remove the player buttons yet. Words are still required. |

### Wave 2 — Add

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-82 | M | Grok | The three video buttons, the resource dropdown, CH-20 | Remove the old controls in this task. **+** hides when it would be empty. |
| 1 | soc-83 | S | Grok | `onBoxPaste` | Words still paste. A picture does not attach. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-84 | S | Grok | The batch gate | Dummy card and dummy files. Do not post. Walk the doctor and the editor. |
