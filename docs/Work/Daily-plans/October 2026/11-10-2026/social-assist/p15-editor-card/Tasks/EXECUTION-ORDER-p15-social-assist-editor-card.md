# Execution order — p15 the editor opens the card

> Sibling document of [`plan-p15-social-assist-editor-card-batch.md`](../plan-p15-social-assist-editor-card-batch.md).

One lane. The list and the open page both need the handoff to remember a login.

```
Wave 1 (The person — ~4h, single lane sequential):
  Lane α  ──── soc-44 (M, close review)

Wave 2 (The list and the file — ~8h, single lane sequential):
  Lane α  ──── soc-45 (M, Sonnet) → soc-46 (M, Sonnet)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-47 (S, Sonnet)
```

**Wall-clock:** ~13h.
**Agent-time:** ~13h.

**Bottleneck:** Wave 1. Do not let the editor write, upload, or mark ready in this phase.

### Wave 1 — The person

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-44 | M | Close review | Migration `268`, `updateSocialCard` handoff, Settings → Staff editor row | The card remembers a staff link. No new policy on a patient table. If one is required, stop. |

### Wave 2 — The list and the file

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-45 | M | Sonnet | `EditorHome`, `editor-session` | Titles only. The note stays off the response. |
| 1 | soc-46 | M | Sonnet | The signed file read, Resources on the Making card | Play the file. Open Resources. No message box. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-47 | S | Sonnet | The batch gate | Dummy card. Do not send. Do not write the email or the password into the task. |

**Close review:** soc-44 decides which login a card is handed to. Read the existing staff link and the social card service before writing. Do not invent a second RLS style. Do not grant a desk capability.
