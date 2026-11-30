# Execution order — p2 WhatsApp visits

> Sibling document of [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). Tasks marked *owner review* are reviewed before merge.

All five build tasks sit on Phase 1's sender, record, and order, and each touches a different moment. They can run side by side. `wam-11`, `wam-13`, and `wam-14` all edit `notification-service.ts`, in different functions. Merge them one at a time and rebase. The gate and go-live come last, and also wait for counsel's answer (`wam-01`).

```
Wave 1 (Moments — ~10h, three lanes):
  Lane α  ──── wam-11 (M, Terra medium)                  check-in, starting now, text consult ready
  Lane β  ──── wam-13 (S, Terra medium)                  public + desk booking confirmation
  Lane γ  ──── wam-14 (M, Astra high, owner review)      prescription: link mode, PDF mode switch

Wave 2 (Patient and doctor — ~8h, two lanes):
  Lane α  ──── wam-12 (M, Astra max, owner review)       Confirm tap, migration, visit page contact
  Lane β  ──── wam-15 (M, Terra medium)                  doctor's delivery view

Wave 3 (Gate — ~3h, plus waiting on counsel):
  Lane α  ──── wam-16 (S, Astra max, owner review)       walk, then go-live on the owner's word
```

**Wall-clock:** ~5 working days of build. Go-live also waits on counsel. **Agent-time:** ~21h.

**Bottleneck:** counsel's answer (`wam-01`). Everything can be built and walked on the test number without it. Real patients cannot get WhatsApp until it is recorded.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | wam-11 | M | Terra medium | wam-10 |
| 1 | wam-13 | S | Terra medium | wam-10 |
| 2 | wam-14 | M | Astra high, owner review | wam-10 |
| 3 | wam-12 | M | Astra max, owner review | wam-10 |
| 4 | wam-15 | M | Terra medium | wam-10 |
| 5 | wam-16 | S | Astra max, owner review | all above, wam-01 answer |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). Ignore the numbered duplicate files. Dummy patients and team phones only until `wam-16` says otherwise.
