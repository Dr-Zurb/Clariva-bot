# Execution order — p14 editor login

> Sibling document of [`plan-p14-social-assist-editor-login-batch.md`](../plan-p14-social-assist-editor-login-batch.md).

One lane. The login and the empty page both need the seat.

```
Wave 1 (The seat — ~4h, single lane sequential):
  Lane α  ──── soc-40 (M, close review)

Wave 2 (The login and the page — ~8h, single lane sequential):
  Lane α  ──── soc-41 (M, Sonnet) → soc-42 (M, Sonnet)

Wave 3 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-43 (S, Sonnet)
```

**Wall-clock:** ~13h.
**Agent-time:** ~13h.

**Bottleneck:** Wave 1. Do not hand over a card, open a file, or add a desk capability in this phase.

### Wave 1 — The seat

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-40 | M | Close review | Migrations `200`, `235`, and the latest file in the folder | New role. No new policy on patient tables. If one is required, stop. |

### Wave 2 — The login and the page

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-41 | M | Sonnet | `provisionClinicStaff`, Settings → Staff | Password once. Do not log it. |
| 1 | soc-42 | M | Sonnet | `destinationAfterAuth`, the middleware gate tests | Empty page. Receptionist still goes to `/desk`. |

### Wave 3 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-43 | S | Sonnet | The batch gate | Dummy email. Do not write the password into the task. |

**Close review:** soc-40 changes who can sign in. Read the existing staff policy before writing. Do not invent a second RLS style. Do not grant the editor a desk capability to make the row valid.
