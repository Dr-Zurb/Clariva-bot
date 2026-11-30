# Execution order — p1 WhatsApp send

> Sibling document of [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). Migrations, consent, webhooks, and PHI fields run at Astra max. Pattern-following work runs at Terra medium. Tasks marked *owner review* are reviewed before merge.

The sender, the opt-in record, and the message record do not depend on each other, so they start together. Opt-in capture needs the opt-in record. The webhook and the channel order both need all three. They touch different files and run side by side. The gate comes last.

```
Wave 1 (Foundations — ~8h, three lanes):
  Lane α  ──── wam-04 (M, Terra medium, owner review)  template sender + phone format
  Lane β  ──── wam-05 (M, Astra max, owner review)     opt-in record, migration
  Lane γ  ──── wam-07 (M, Astra max, owner review)     message record, migration

Wave 2 (Capture — ~4h):
  Lane β  ──── wam-06 (M, Terra medium, owner review)  booking page + desk opt-in

Wave 3 (Webhook and order — ~10h, two lanes):
  Lane α  ──── wam-08 (L, Astra max, owner review)     webhook: statuses, STOP, auto-reply
  Lane β  ──── wam-09 (M, Astra high, owner review)    channel order, SMS fallback, copy fixes

Wave 4 (Gate — ~3h):
  Lane α  ──── wam-10 (S, Astra high)                  browser + phone walk
```

**Wall-clock:** ~5 working days. **Agent-time:** ~25h.

**Bottleneck:** `wam-08`. Signature checks, idempotency, and keeping patient text out of every log all live there.

**Migration rule:** `wam-05` and `wam-07` each add one migration. Take the next free numbers at the time of writing (`293` was free on 29 Nov 2026). Whichever merges second renumbers if needed. The owner applies migrations. Agents do not.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | wam-04 | M | Terra medium, owner review | wam-02 step 2 |
| 1 | wam-05 | M | Astra max, owner review | — |
| 2 | wam-07 | M | Astra max, owner review | — |
| 3 | wam-06 | M | Terra medium, owner review | wam-05 |
| 4 | wam-08 | L | Astra max, owner review | wam-04, wam-05, wam-07 |
| 5 | wam-09 | M | Astra high, owner review | wam-04, wam-05, wam-07 |
| 6 | wam-10 | S | Astra high | all above |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). Ignore the numbered duplicate files (`* 2.ts` and so on). Dummy patients and team phones only.
