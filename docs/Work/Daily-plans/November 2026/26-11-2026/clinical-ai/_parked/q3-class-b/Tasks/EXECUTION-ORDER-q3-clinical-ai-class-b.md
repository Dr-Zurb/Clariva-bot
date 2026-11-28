# Execution order — q3 clinical AI class-b

> Sibling document of [`plan-q3-clinical-ai-class-b-batch.md`](../plan-q3-clinical-ai-class-b-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Everything here is production-locked. Tasks marked *owner* need the owner for infrastructure, contracts, or review.

```
Wave 1 (Drug source — ~6h):
  Lane α  ──── cai-40 (M, Grok high, owner)

Wave 2 (Modules — ~16h, three lanes):
  Lane α  ──── cai-41 (L, Grok high)
  Lane β  ──── cai-42 (L, Grok high)
  Lane γ  ──── cai-43 (M, Grok high)

Wave 3 (Protocol — ~6h):
  Lane α  ──── cai-44 (M, Grok high, owner)

Wave 4 (Gate — ~2h):
  Lane α  ──── cai-45 (S, Grok high)
```

**Bottleneck:** `cai-40`. The interaction and dose module depends on the chosen source.

**Owner checkpoints:** choose the drug knowledge source and its contract (`cai-40`), and send the protocol to the consultant (`cai-44`).

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-40 | M | Grok high, owner | cai-34 |
| 1 | cai-41 | L | Grok high | cai-40 |
| 2 | cai-42 | L | Grok high | cai-39 |
| 3 | cai-43 | M | Grok high | cai-39 |
| 4 | cai-44 | M | Grok high, owner | cai-41, cai-42, cai-43 |
| 5 | cai-45 | S | Grok high | cai-44 |
