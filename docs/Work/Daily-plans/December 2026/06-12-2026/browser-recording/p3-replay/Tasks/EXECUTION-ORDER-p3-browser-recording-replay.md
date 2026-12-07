# Execution order — p3 browser recording replay

> Sibling document of [`plan-p3-browser-recording-replay-batch.md`](../plan-p3-browser-recording-replay-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). Access to patient audio, deletion, and the close gate run at Astra max. Tasks marked *owner review* are reviewed before merge.

Replay comes first, because the players need it. Retention touches different files and runs beside the players. The documents wait until the behaviour is settled. The close gate comes last.

```
Wave 1 (Replay — ~7h):
  Lane α  ──── bvr-16 (L, Astra max, owner review)    replay from our storage

Wave 2 (Players and retention — ~13h, two lanes):
  Lane α  ──── bvr-17 (M, Terra medium, owner review) players, no download
  Lane β  ──── bvr-18 (M, Astra max, owner review)    retention, erasure by hand

Wave 3 (Documents — ~4h):
  Lane α  ──── bvr-19 (M, Astra high, owner review)   legal shelf, compliance, reference docs

Wave 4 (Close — ~4h):
  Lane α  ──── bvr-20 (S, Astra max, owner)           close gate
```

**Wall-clock:** 4 to 5 working days. **Agent-time:** ~28h.

**Bottleneck:** `bvr-16`. Today's replay code checks for Twilio at several steps. Each has to accept our own files without loosening a check.

**Migration rule:** none expected. If `bvr-16` or `bvr-18` finds it needs one, it takes the next free number at the time of writing. The owner applies migrations. Agents do not.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | bvr-16 | L | Astra max, owner review | Phase 2 gate |
| 1 | bvr-17 | M | Terra medium, owner review | bvr-16 |
| 2 | bvr-18 | M | Astra max, owner review | Phase 2 gate |
| 3 | bvr-19 | M | Astra high, owner review | bvr-16, bvr-18, bvr-02 |
| 4 | bvr-20 | S | Astra max, owner | all above, bvr-01 |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). Read [`COMPLIANCE.md`](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) first for anything that plays, logs, or deletes audio. Ignore the numbered duplicate files (`* 2.ts` and so on). Dummy patients and team voices only.
