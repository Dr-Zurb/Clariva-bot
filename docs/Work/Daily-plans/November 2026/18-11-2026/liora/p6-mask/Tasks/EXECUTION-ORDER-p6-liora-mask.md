# Execution order — p6 mask

> Sibling document of [`plan-p6-liora-mask-batch.md`](../plan-p6-liora-mask-batch.md).

The mask and the patient-name read can be built side by side. The rare rule sits on the mask. Wiring needs both. The gate is last. Every task here touches patient data, so every task runs at the top tier.

```
Wave 1 (Mask and names — ~8h, two lanes):
  Lane α  ──── lio-28 (L, Astra max)
  Lane β  ──── lio-29 (M, Astra max)

Wave 2 (Rare rule and wiring — ~5h, two lanes):
  Lane α  ──── lio-30 (S, Astra max)
  Lane β  ──── lio-31 (M, Astra max)

Wave 3 (Gate — ~1.5h):
  Lane α  ──── lio-32 (S, Astra max)
```

**Wall-clock:** ~15h.
**Agent-time:** ~18h.

**Bottleneck:** `lio-28`. The fixtures define what "masked" means for every later phase.

**Owner checkpoint:** before `lio-32`, read the fixture results and the free-text catch rate, and approve the rare list.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-28 | L | Astra max | `redactPhiForAI` in `ai-service.ts`, COMPLIANCE External AI | New Halo Sense module. Do not edit the shared function. |
| 1 | lio-29 | M | Astra max | The patients and appointments reads, `account-deletion-pii-scrub.ts` for how names are read safely | Doctor-scoped. Never logged. |
| 2 | lio-30 | S | Astra max | `lio-28` | Owner approves the list. |
| 3 | lio-31 | M | Astra max | `ask.ts`, `answer.ts`, `idea-titles.ts`, `HaloSensePanel.tsx`, CONTRACTS Halo Sense | Contract change: the masked text on the reply. |
| 4 | lio-32 | S | Astra max | The batch gate | Dummy patients only. |
