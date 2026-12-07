# Execution order — p3 Prescribe pad, finish

> Sibling document of [`plan-p3-prescribe-pad-finish-batch.md`](../plan-p3-prescribe-pad-finish-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). The close gate, and the default change if it is a migration, run at Astra max. Tasks marked *owner review* are looked at before merge.

Search and commands change where a jump lands on the page, and the phone and keyboard work checks the page after that, so they run in that order. The guide and the documents describe what the first two tasks leave behind. The close gate comes last and ends with the owner's yes.

```
Wave 1 (Around the page — ~11h):
  Lane α  ──── pad-12 (M, Astra high) ──> pad-13 (M, Terra medium, owner review)

Wave 2 (Default and documents — ~4h):
  Lane α  ──── pad-14 (S, Astra high; Astra max for the default change, owner review)

Wave 3 (Close gate — ~4h):
  Lane α  ──── pad-15 (S, Astra max, owner review)        full walk, both modes, then the owner's yes
```

**Wall-clock:** 3 to 4 working days. **Agent-time:** ~19h. Both are estimates.

**Bottleneck:** `pad-12`. Three features were built around the names of the four SOAP tabs: field search and its jump, the `/` command bar, and the describe-the-visit box. Each has to work in both modes without changing in SOAP mode.

**Migration rule:** `pad-14` may need one small migration to change the default mode for new accounts. It is written in `pad-14` and applied by the owner only after `pad-15` passes. Agents do not apply migrations.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | pad-12 | M | Astra high | Phase 2 gate |
| 1 | pad-13 | M | Terra medium, owner review | pad-12 |
| 2 | pad-14 | S | Astra high; Astra max for the default change | pad-12, pad-13 |
| 3 | pad-15 | S | Astra max, owner review | all above |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md), and the frontend docs listed in the batch plan. Ignore the numbered duplicate files (`* 2.ts` and so on). A test doctor and dummy patients only.
