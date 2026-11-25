# Execution order — p5 coach

> Sibling document of [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md).

Turns, board state, and the starter line do not depend on each other. The coach needs turns and board state. The eval set needs the coach. The gate is last.

```
Wave 1 (Foundations — ~5h, three lanes):
  Lane α  ──── lio-22 (M, Astra high)
  Lane β  ──── lio-24 (M, Terra medium)
  Lane γ  ──── lio-25 (S, Terra medium)

Wave 2 (Coach and evals — ~6h):
  Lane α  ──── lio-23 (M, Astra high)
  Lane β  ──── lio-26 (M, Astra high)   cases can be written in Wave 1; the run waits for lio-23

Wave 3 (Gate — ~1.5h):
  Lane α  ──── lio-27 (S, Astra max)
```

**Wall-clock:** ~12h.
**Agent-time:** ~17h.

**Bottleneck:** `lio-23`. The coach's instructions set the voice, and the eval set measures them.

**Owner checkpoint:** before `lio-27`, set `OPENAI_LIORA_MODEL` to the chosen model in each environment, and read the coach's answers in the eval output.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-22 | M | Astra high | `ask.ts`, `rules.ts`, `idea-titles.ts`, the ask tests | Shared by every skill. App help must behave the same afterwards. |
| 1 | lio-24 | M | Terra medium | The Ideas read in `skills/idea-titles.ts`, the social card service | Doctor-scoped. Counts and ages only, plus titles in Ideas. |
| 2 | lio-25 | S | Terra medium | `HaloSensePanel.tsx`, the idea bridge in `idea-page.tsx` | No model call. Not counted. |
| 3 | lio-23 | M | Astra high | `skills/app-help.ts`, `answer.ts`, `guide/guide.ts`, `registry.ts` | One file and one line in the registry. Title path stays first. |
| 4 | lio-26 | M | Astra high | `app-help-questions.ts` | Live model on demand. Dummy text only. |
| 5 | lio-27 | S | Astra max | The batch gate | Walk on a test doctor. Record misses plainly. |
