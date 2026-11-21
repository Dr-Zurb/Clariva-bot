# Execution order — p18 what the editor may do

> Sibling document of [`plan-p18-social-assist-editor-powers-batch.md`](../plan-p18-social-assist-editor-powers-batch.md).

One lane. The screen waits until a refused action is real. The checks are not desk jobs.

```
Wave 1 (The login — ~4h, single lane sequential):
  Lane α  ──── soc-55 (M, close review)

Wave 2 (Staff and the card — ~6h, two lanes after wave 1):
  Lane α  ──── soc-56 (S, Sonnet)
  Lane β  ──── soc-57 (M, close review)

Wave 3 (The sheet — ~4h, single lane sequential):
  Lane α  ──── soc-58 (M, Sonnet)

Wave 4 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-59 (S, Sonnet)
```

**Wall-clock:** ~13h if wave 2 runs together, ~15h if it does not.
**Agent-time:** ~15h.

**Bottleneck:** Wave 1. The editor arm of the existing check is empty-only. The next migration after `280` widens that arm. Do not rewrite `278`.

### Wave 1 — The login

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-55 | M | Close review | Migration `278`, the editor link, the staff read that clears an editor’s job list | Three checks. Empty still means Cut. Desk seats stay desk seats. No new policy. |

### Wave 2 — Staff and the card

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-56 | S | Sonnet | The Add editor form, the editor row | Checks on add and on edit. A desk login does not show them. |
| 0 | soc-57 | M | Close review | The editor file, scrap, frame, thread, and next-cut routes. The publish scan | Refuse the action the check left off. A time on Making does not send. Do not change the scan. |

### Wave 3 — The sheet

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-58 | M | Sonnet | The editor sheet, the powers from soc-55 | Same sheet. A missing check locks that control. No file address without Cut. |

### Wave 4 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-59 | S | Sonnet | The batch gate | Dummy card. Do not post. Do not write an email or a password into the task. Leave the receptionist row alone. |

**Close review:** soc-55 widens who an editor login is. soc-57 is the lock that makes a missing check real. Read `278` and the publish scan before writing. Do not add a policy. Do not let a time send.
