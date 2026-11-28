# Execution order — p1 clinical AI agent

> Sibling document of [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Tasks marked *owner review* touch patient data, consent, or migrations. The owner reviews them before merge.

The mask, the switch and agreement, the consent decision, and the operation schema have no dependencies on each other. Chart mode needs the switch and agreement. Review needs the schema. The entry and the router need chart mode. The skill needs all of them. The eval and the gate come last.

```
Wave 1 (Foundations and schema — ~8h, four lanes):
  Lane α  ──── cai-46 (M, Grok high, owner review)
  Lane β  ──── cai-02 (M, Grok high, owner review)
  Lane γ  ──── cai-01 (M, Grok high, owner review)
  Lane δ  ──── cai-53 (L, Grok high)

Wave 2 (Chart mode and review — ~10h, two lanes):
  Lane α  ──── cai-03 (L, Grok high, owner review)
  Lane β  ──── cai-54 (L, Grok high)

Wave 3 (Entry and router — ~6h, two lanes):
  Lane α  ──── cai-52 (M, Grok)
  Lane β  ──── cai-05 (M, Grok high)

Wave 4 (Agent skill — ~10h):
  Lane α  ──── cai-55 (L, Grok high)

Wave 5 (Eval — ~6h):
  Lane α  ──── cai-56 (M, Grok high)

Wave 6 (Gate — ~2h):
  Lane α  ──── cai-57 (S, Grok high)
```

### Visit chat rework — added 28 Nov 2026

The owner asked for the visit chat to read like a chat. Waves 7–9 run before the gate is walked again. `cai-58`, `cai-61`, and `cai-62` touch different files and can run side by side. `cai-59` needs the shared pieces. `cai-60` edits the same panel as `cai-59`, so it follows it.

```
Wave 7 (Pieces, sheet, reply line — ~3h, three lanes):
  Lane α  ──── cai-58 (M, Grok)        shared chat pieces from Today's panel
  Lane β  ──── cai-61 (M, Grok)        sheet without the dark overlay
  Lane γ  ──── cai-62 (S, Grok)        friendlier small-talk line, eval 94/94

Wave 8 (Conversation — ~5h):
  Lane α  ──── cai-59 (M, Grok)        bubbles, starters, box, retry, focus

Wave 9 (Change card — ~6h):
  Lane α  ──── cai-60 (L, Grok high)   card in the reply, synced with the chart

Then: cai-57 re-walk, steps 1.10–1.13.
```

**Wall-clock:** ~2 working days. **Agent-time:** ~18h.

**Bottleneck:** `cai-60`. It keeps the card and the in-chart rows on one store, and it must not drop a pending row when a new reply arrives.

**Wall-clock:** ~6–7 working days with parallel lanes.
**Agent-time:** ~70h.

**Bottleneck:** `cai-55`. It brings the schema, review, router, and mask together, and the trace-back check decides whether the agent stays on the documentation side.

**Owner checkpoints:** consent mode was set 26 Nov 2026 (agreement). The owner approved the agreement and the English and Hindi notice on 28 Nov 2026. A lawyer has not reviewed them. Copies are in `docs/Legal/`. Zero retention is still open. Eval threshold set 28 Nov 2026: 94 of 94. The live walk is still required before `cai-57`.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-46 | M | Grok high, owner review | lr-07 |
| 1 | cai-02 | M | Grok high, owner review | lr-07 |
| 2 | cai-01 | M | Grok high, owner review | lr-07 |
| 3 | cai-53 | L | Grok high | lr-07 |
| 4 | cai-03 | L | Grok high, owner review | cai-02 (and cai-01 per its decision) |
| 5 | cai-54 | L | Grok high | cai-53 |
| 6 | cai-52 | M | Grok | cai-03 |
| 7 | cai-05 | M | Grok high | cai-03 |
| 8 | cai-55 | L | Grok high | cai-05, cai-53, cai-54, cai-46 |
| 9 | cai-56 | M | Grok high | cai-55 |
| 10 | cai-57 | S | Grok high | cai-56; re-walk after cai-60…62 |
| 11 | cai-58 | M | Grok | — |
| 12 | cai-61 | M | Grok | — |
| 13 | cai-62 | S | Grok | — |
| 14 | cai-59 | M | Grok | cai-58 |
| 15 | cai-60 | L | Grok high | cai-59 |
