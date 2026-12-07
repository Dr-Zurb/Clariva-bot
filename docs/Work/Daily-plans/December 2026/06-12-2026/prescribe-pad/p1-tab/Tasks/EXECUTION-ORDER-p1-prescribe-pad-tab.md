# Execution order — p1 Prescribe pad, the tab

> Sibling document of [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). The migration runs at Astra max. Tasks marked *owner review* are looked at in the browser before merge.

The account settings and the section work touch different files and start together: one is the backend and the settings client, the other is the four tab files. The page needs sections from all four tabs, so it follows both section tasks. The switch needs the saved mode and the page, so it comes after both lanes. The gate comes last.

```
Wave 1 (Foundations — ~16h, two lanes):
  Lane α  ──── pad-02 (L, Astra xhigh) ──> pad-03 (M, Astra high)     sections can sit outside their tab
  Lane β  ──── pad-01 (M, Astra max, owner review)                     mode and page settings, migration

Wave 2 (The page and the switch — ~15h):
  Lane α  ──── pad-04 (M, Astra high, owner review) ──> pad-05 (L, Astra high, owner review)

Wave 3 (Gate — ~3h):
  Lane α  ──── pad-06 (S, Astra high)                                  browser walk, same saved visit in both modes
```

**Wall-clock:** 5 to 6 working days. **Agent-time:** ~38h. Both are estimates made before any code was written.

**Bottleneck:** `pad-02`. Nothing today lets a section show outside the tab that owns it, and each tab file holds its sections' open and closed state, drag state, and focus. It is the one task whose size is uncertain. If it cannot be done within PT-1 and PP-5, stop and bring the choice back to the owner before `pad-03` starts.

**Migration rule:** `pad-01` adds one migration with all three settings (PT-3). Take the next free number at the time of writing (`296` was the latest on 6 Dec 2026). The owner applies migrations. Agents do not.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | pad-02 | L | Astra xhigh | — |
| 1 | pad-01 | M | Astra max, owner review | — |
| 2 | pad-03 | M | Astra high | pad-02 |
| 3 | pad-04 | M | Astra high, owner review | pad-02, pad-03 |
| 4 | pad-05 | L | Astra high, owner review | pad-01, pad-04 |
| 5 | pad-06 | S | Astra high | all above |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). For frontend tasks also read the three frontend docs listed in the batch plan. Ignore the numbered duplicate files (`* 2.ts` and so on). A test doctor and dummy patients only.
