# Execution order — p2 clinical AI conversation

> Sibling document of [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md).

**Implementer:** Grok (owner's choice, 28 Nov 2026). Tasks marked *owner review* touch the AI path, the safety checks, a migration, or the eval marks. The owner reviews them before merge.

The allowance, the catalog trace, and the eval cases do not depend on each other, so they start together. The reply check uses the catalog recognizer from `cai-64`. The model turn must not go live before both checks exist. Streaming and the chat actions both need the model turn. They touch different files and run side by side. The eval's final runs and the gate come last.

```
Wave 1 (Foundations — ~8h, three lanes):
  Lane α  ──── cai-63 (M, Grok high, owner review)   visit allowance, migration 292
  Lane β  ──── cai-64 (L, Grok high, owner review)   catalog names + trace-back
  Lane γ  ──── cai-69 part 1 (L, Grok high)          case set + live runner, no pass claimed yet

Wave 2 (Reply check — ~8h):
  Lane α  ──── cai-65 (L, Grok high, owner review)   words + free text checked, strict mode

Wave 3 (Model turn — ~10h):
  Lane α  ──── cai-66 (L, Grok high, owner review)   model answers every visit message

Wave 4 (Streaming and actions — ~5h, two lanes):
  Lane α  ──── cai-67 (M, Grok high)                 sentence streaming, Stop
  Lane β  ──── cai-68 (M, Grok)                      undo, read-back, catalog hint, polish

Wave 5 (Eval runs — ~4h):
  Lane α  ──── cai-69 part 2 (Grok high, owner review)   three live runs against CV-10

Wave 6 (Gate — ~3h):
  Lane α  ──── cai-70 (S, Grok high)                 walk, plus the p1 gate re-walk
```

**Wall-clock:** ~6 working days. **Agent-time:** ~50h.

**Bottleneck:** `cai-65`. It decides whether a natural reply can stay natural without letting a suggestion through. If it is too loose, clinical content leaks. If it is too tight, the agent sounds like p1 again. The eval's safety group is how both are measured.

**Merge rule:** `cai-66` merges only after `cai-64` and `cai-65` have merged. Until then, keep it behind the clinical switch on a branch.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-63 | M | Grok high, owner review | — |
| 1 | cai-64 | L | Grok high, owner review | — |
| 2 | cai-69 (cases, runner) | L | Grok high | — |
| 3 | cai-65 | L | Grok high, owner review | cai-64 |
| 4 | cai-66 | L | Grok high, owner review | cai-64, cai-65 |
| 5 | cai-67 | M | Grok high | cai-66 |
| 6 | cai-68 | M | Grok | cai-66 |
| 7 | cai-69 (runs) | — | Grok high, owner review | cai-67, cai-68 |
| 8 | cai-70 | S | Grok high | cai-69 |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). Ignore the numbered duplicate files (`* 2.ts` and so on). Dummy patients only.
