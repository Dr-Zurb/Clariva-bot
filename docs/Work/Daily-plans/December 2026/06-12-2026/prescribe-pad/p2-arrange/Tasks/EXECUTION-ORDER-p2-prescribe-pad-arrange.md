# Execution order — p2 Prescribe pad, arrange

> Sibling document of [`plan-p2-prescribe-pad-arrange-batch.md`](../plan-p2-prescribe-pad-arrange-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). Tasks marked *owner review* are looked at in the browser before merge.

Every task in this phase edits the Prescribe page, so they run one after another. Moving a section and the menu both need the saved order. Custom sections are listed in the menu, so they follow it. The gate comes last.

```
Wave 1 (Order, move, menu — ~17h):
  Lane α  ──── pad-07 (M, Terra medium) ──> pad-08 (M, Terra medium) ──> pad-09 (M, Terra medium, owner review)

Wave 2 (Custom sections — ~7h):
  Lane α  ──── pad-10 (M, Astra high, owner review)      audit, the owner's answer, then build

Wave 3 (Gate — ~3h):
  Lane α  ──── pad-11 (S, Astra high)                    browser walk, the page and the tabs stay independent
```

**Wall-clock:** 4 to 5 working days, plus the wait for the owner's answer in `pad-10`. **Agent-time:** ~27h. Both are estimates.

**Bottleneck:** `pad-10`. Custom sections exist in four kinds, one per tab, and the task cannot build the "new section" part until the owner says where a new one is stored. The audit and the "show an existing one" part do not wait.

**Migration rule:** none expected. The settings came with `pad-01`. If a task finds it needs one, stop and say so. The owner applies migrations. Agents do not.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | pad-07 | M | Terra medium | Phase 1 gate |
| 1 | pad-08 | M | Terra medium | pad-07 |
| 2 | pad-09 | M | Terra medium, owner review | pad-07, pad-08 |
| 3 | pad-10 | M | Astra high, owner review | pad-09, the owner's answer |
| 4 | pad-11 | S | Astra high | all above |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md), and the frontend docs listed in the batch plan. Ignore the numbered duplicate files (`* 2.ts` and so on). A test doctor and dummy patients only.
