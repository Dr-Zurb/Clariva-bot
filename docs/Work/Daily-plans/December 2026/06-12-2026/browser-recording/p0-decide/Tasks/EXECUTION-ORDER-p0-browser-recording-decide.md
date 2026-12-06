# Execution order — p0 browser recording decide

> Sibling document of [`plan-p0-browser-recording-decide-batch.md`](../plan-p0-browser-recording-decide-batch.md).

**Implementer:** the owner decides `bvr-01` and `bvr-02`. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md).

The three tasks do not depend on each other. They start together.

```
Wave 1 (Decide — three lanes):
  Lane α  ──── bvr-01 (S, owner, Astra high drafts)   questions for counsel
  Lane β  ──── bvr-02 (S, owner, Astra high drafts)   patient notice + doctor attestation
  Lane γ  ──── bvr-03 (M, Astra high)                 trial in real browsers
```

**Wall-clock:** 1 working day, plus however long counsel takes. **Agent-time:** ~8h. **Owner time:** ~2h, plus two devices for the trial.

**Bottleneck:** `bvr-03`. It needs real devices in hand: a computer, an Android phone, and an iPhone.

**Migration rule:** none in this phase.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | bvr-01 | S | owner, Astra high drafts | — |
| 1 | bvr-02 | S | owner, Astra high drafts | — |
| 2 | bvr-03 | M | Astra high | — |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md) and [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md). Team voices only.
