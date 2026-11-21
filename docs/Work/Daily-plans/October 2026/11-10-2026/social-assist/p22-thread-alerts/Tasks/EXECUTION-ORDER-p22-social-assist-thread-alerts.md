# Execution order — p22 the other person hears about it

> Sibling document of [`plan-p22-social-assist-thread-alerts-batch.md`](../plan-p22-social-assist-thread-alerts-batch.md).

Two lanes. The email is server only. The alert is screen only.

```
Wave 1 (Email and alert — ~5h, two lanes):
  Lane α  ──── soc-74 (M, Grok + close review)
  Lane β  ──── soc-75 (M, Grok)

Wave 2 (Gate — ~1h plus waits, single lane sequential):
  Lane α  ──── soc-76 (S, Grok)
```

**Wall-clock:** ~6h if wave 1 runs together, plus the 10-minute and 1-hour waits in the gate.
**Agent-time:** ~10h.

**Bottleneck:** `soc-74`. It sends mail outside the app. The words must never leave.

### Wave 1 — Email and alert

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-74 | M | Grok + close review | `config/email.ts`, `getDoctorEmail`, `social-card-publish-cron.ts`, `routes/cron.ts`, `283` | 10 minutes unread. One per card per person per hour. No words, no title. Quiet logs. |
| 0 | soc-75 | M | Grok | The watcher from `soc-60`, `app/dashboard/layout.tsx`, `app/editor/layout.tsx`, `ActionToast.tsx` | One connection per tab. Names who and the card. Never the words. |

### Wave 2 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-76 | S | Grok | The batch gate | A dummy editor with an inbox you control. Do not post. Do not write the address into the task. |

**Close review:** `soc-74` sends email to a person outside the app. Check the subject and body for words from the line, the card title, and names. Check logs for the address.
