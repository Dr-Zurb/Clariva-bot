# Execution order — p17 the cut comes back

> Sibling document of [`plan-p17-social-assist-editor-cut-batch.md`](../plan-p17-social-assist-editor-cut-batch.md).

One lane. The screen needs the write. The write uses the doctor’s attach. It does not add a column.

```
Wave 1 (The file — ~4h, single lane sequential):
  Lane α  ──── soc-52 (M, close review)

Wave 2 (The screen — ~4h, single lane sequential):
  Lane α  ──── soc-53 (M, Sonnet)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-54 (S, Sonnet)
```

**Wall-clock:** ~9h.
**Agent-time:** ~9h.

**Bottleneck:** Wave 1. The card stays in Making. The frame mint still does not set the file.

### Wave 1 — The file

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-52 | M | Close review | The doctor’s file attach, the editor seat, the still mint | Same two steps as the doctor. JPEG, PNG, WebP, MP4, or MOV. No new migration. Do not log the path. |

### Wave 2 — The screen

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-53 | M | Sonnet | `EditorCard`, the doctor’s Review player | The control sits on the editor’s page. Review plays the new file the next time it loads. Hide **Mark ready** for the editor. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-54 | S | Sonnet | The batch gate | Dummy card and a file that is not a patient. Do not post. Do not write the email or the password into the task. |

**Close review:** soc-52 is the write that replaces the card’s file. Read the existing attach and the editor seat before writing. Do not invent a second store. Do not add a policy.
