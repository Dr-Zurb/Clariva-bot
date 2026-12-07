# Execution order — p2 browser recording capture

> Sibling document of [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). Migrations, patient audio, the audit trail, and deletion run at Astra max. Tasks marked *owner review* are reviewed before merge.

The storage record and the recorder do not depend on each other. The recorder is built against a stand-in for the upload calls and wired to the real ones in `bvr-11`. The upload path needs the storage record. Wiring the rooms needs both the recorder and the upload path. Pause and the tick both sit on the wired rooms and touch different files. The clean-up job needs only the backend pieces, so it runs beside the room work.

```
Wave 1 (Foundations — ~15h, two lanes):
  Lane α  ──── bvr-08 (M, Astra max, owner review)    bucket + capture record, migration
  Lane β  ──── bvr-10 (L, Astra high, owner review)   the browser recorder

Wave 2 (Upload — ~9h):
  Lane α  ──── bvr-09 (L, Astra max, owner review)    patient's answer, upload in pieces, join

Wave 3 (Rooms and clean-up — ~17h, two lanes):
  Lane α  ──── bvr-11 (L, Astra high, owner review)   both rooms, patient's Yes or No, mark
  Lane β  ──── bvr-14 (M, Astra max, owner review)    24-hour clean-up job

Wave 4 (Pause and the tick — ~13h, two lanes):
  Lane α  ──── bvr-12 (M, Astra high, owner review)   pause and resume
  Lane β  ──── bvr-13 (L, Astra max, owner review)    keep or not, the 24-hour window

Wave 5 (Gate — ~4h):
  Lane α  ──── bvr-15 (S, Astra high)                 walk on every passing device
```

**Wall-clock:** 8 to 9 working days. **Agent-time:** ~58h.

**Bottleneck:** `bvr-11`. It is the only task that edits the two large room files, and a call can end in at least seven ways. Each must stop the recorder cleanly.

**Migration rule:** `bvr-08` adds one migration. Take the next free number at the time of writing (`296` was free on 6 Dec 2026). If `bvr-13` or `bvr-14` finds it needs a schema change, it goes back into `bvr-08`'s migration before the owner applies it, or becomes its own numbered migration after. The owner applies migrations. Agents do not.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | bvr-08 | M | Astra max, owner review | — |
| 1 | bvr-10 | L | Astra high, owner review | bvr-03 |
| 2 | bvr-09 | L | Astra max, owner review | bvr-08, bvr-03 |
| 3 | bvr-11 | L | Astra high, owner review | bvr-09, bvr-10, bvr-02 |
| 4 | bvr-14 | M | Astra max, owner review | bvr-08, bvr-09 |
| 5 | bvr-12 | M | Astra high, owner review | bvr-11 |
| 6 | bvr-13 | L | Astra max, owner review | bvr-08, bvr-11 |
| 7 | bvr-15 | S | Astra high | all above |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). Read [`COMPLIANCE.md`](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) first for anything that stores, plays, logs, or deletes audio. Ignore the numbered duplicate files (`* 2.ts` and so on). Dummy patients and team voices only.
