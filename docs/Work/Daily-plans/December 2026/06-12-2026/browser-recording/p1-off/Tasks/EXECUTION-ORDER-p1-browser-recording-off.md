# Execution order — p1 browser recording off

> Sibling document of [`plan-p1-browser-recording-off-batch.md`](../plan-p1-browser-recording-off-batch.md).

**Implementer:** owner's choice. Model routing follows [`CODEX_MODEL_SELECTION.md`](../../../../../../../Reference/engineering/development/CODEX_MODEL_SELECTION.md). Tasks marked *owner review* are reviewed before merge.

The recording switch and the transcript switch touch different files and start together. The screens need the server to say whether recording is on, so they follow the switch. The gate comes last.

```
Wave 1 (Switches — ~7h, two lanes):
  Lane α  ──── bvr-04 (M, Astra high, owner review)    recording switch, Twilio records nothing
  Lane β  ──── bvr-05 (S, Terra medium, owner review)  transcription off

Wave 2 (Screens — ~5h):
  Lane α  ──── bvr-06 (M, Terra medium, owner review)  call screens, booking page, attestation

Wave 3 (Gate — ~3h):
  Lane α  ──── bvr-07 (S, Astra high)                  browser walk + Twilio console check
```

**Wall-clock:** 2 to 3 working days. **Agent-time:** ~15h.

**Bottleneck:** `bvr-04`. Recording starts from several places: the consult start for video, the voice adapter, and every change between text, voice, and video.

**Migration rule:** none expected. If a task finds it needs one, stop and say so. The owner applies migrations. Agents do not.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | bvr-04 | M | Astra high, owner review | — |
| 1 | bvr-05 | S | Terra medium, owner review | — |
| 2 | bvr-06 | M | Terra medium, owner review | bvr-04 |
| 3 | bvr-07 | S | Astra high | all above |

**Before every task:** read [`AGENTS.md`](../../../../../../../../AGENTS.md), [`AI_AGENT_RULES.md`](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md), and [`CODE_CHANGE_RULES.md`](../../../../../../process/CODE_CHANGE_RULES.md). Ignore the numbered duplicate files (`* 2.ts` and so on). Dummy patients only.
