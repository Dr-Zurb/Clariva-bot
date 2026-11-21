# Execution order — p23 the card stays in step (optional)

> Sibling document of [`plan-p23-social-assist-card-in-step-batch.md`](../plan-p23-social-assist-card-in-step-batch.md).

The signal table comes first. The sheets follow it. Typing is a separate lane and can be skipped.

```
Wave 1 (Signals — ~4h):
  Lane α  ──── soc-77 (M, Grok + close review)
  Lane β  ──── soc-79 (M, Grok + close review, optional)

Wave 2 (Sheets — ~5h, single lane sequential):
  Lane α  ──── soc-78 (M, Grok)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-80 (S, Grok)
```

**Wall-clock:** ~10h either way. Lane β runs beside wave 1.
**Agent-time:** ~14h with `soc-79`. ~10h without it.

**Bottleneck:** `soc-77`. The handoff-ended signal must reach an editor who can no longer read the card’s lines.

### Wave 1 — Signals

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-77 | M | Grok + close review | `attachSocialCardFile`, `attachEditorCardFile`, `updateSocialCard`, `saveEditorCard`, migration `282`, the nudge job from `soc-74` | No words, no path. Record whose signal it is. Old signals deleted by the nudge job. |
| 0 | soc-79 | M | Grok + close review | Typing and presence in `TextConsultRoom.tsx`, the watcher from `soc-60` | Optional. No words. Decide who may join the channel in close review. |

### Wave 2 — Sheets

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-78 | M | Grok | The review sheet, the Draft fields in `SocialCardPanel.tsx`, the editor’s locked state from phase 18 | Ask the server on a signal. Do not overwrite a field being typed in. Lock the editor’s sheet on handoff end. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-80 | S | Grok | The batch gate | Dummy card and dummy files. Do not post. |

**Close review:** `soc-77` adds a table and a read policy that does not use the `282` function. `soc-79` decides who may join a live channel. Read both before writing.
