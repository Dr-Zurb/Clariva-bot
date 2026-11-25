# Execution order — p11 streaming

> Sibling document of [`plan-p11-liora-streaming-batch.md`](../plan-p11-liora-streaming-batch.md).

The design and contract come first, because the server and the panel must agree on every event. Then both sides can be built in parallel against the contract. The gate is last, on Render.

**Implementer:** Grok (owner's choice, 25 Nov 2026). `lio-51` is a design decision across layers. Give it the highest setting available and have the owner read the result before `lio-52` starts.

```
Wave 1 (Design — ~3h):
  Lane α  ──── lio-51 (M, Grok high, owner review)

Wave 2 (Build — ~8h, two lanes):
  Lane α  ──── lio-52 (L, Grok high)
  Lane β  ──── lio-53 (M, Grok)

Wave 3 (Gate — ~2h):
  Lane α  ──── lio-54 (S, Grok high)
```

**Wall-clock:** ~13h.
**Agent-time:** ~15h.

**Bottleneck:** `lio-52`. The coach's reply format changes for streaming, and every check must still hold.

**Owner checkpoints:**
1. After `lio-51`: approve the contract wording. Done 25 Nov 2026. The owner said to move to the next phase.
2. Before `lio-54`: deploy the backend with phases 5 to 11 to Render, with `OPENAI_LIORA_MODEL` and `OPENAI_LIORA_REASONING_EFFORT` set there. Still open.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-51 | M | Grok high | `ask.ts`, `rules.ts`, `skills/coach.ts`, `answer.ts`, `liora-controller.ts`, `backend/src/index.ts` (compression), `frontend/lib/auth/authorized-fetch.ts`, CONTRACTS Halo Sense | A decision record, not code. |
| 1 | lio-52 | L | Grok high | `lio-51`, `config/openai.ts`, the coach's `checkReply`, the note checks | Abort ends the model call. |
| 2 | lio-53 | M | Grok | `lio-51`, `HaloSensePanel.tsx`, the follow rule from `lio-45`, the renderer from `lio-42` | Fall back to the whole reply. |
| 3 | lio-54 | S | Grok high | The batch gate | On Render, not only locally. |
