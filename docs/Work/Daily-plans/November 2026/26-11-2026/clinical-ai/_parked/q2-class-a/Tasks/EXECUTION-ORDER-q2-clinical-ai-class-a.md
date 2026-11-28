# Execution order — q2 clinical AI class-a

> Sibling document of [`plan-q2-clinical-ai-class-a-batch.md`](../plan-q2-clinical-ai-class-a-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Everything here is production-locked. Tasks marked *owner* need the owner for infrastructure, contracts, or review.

```
Wave 1 (Sources and summary — ~8h, two lanes):
  Lane α  ──── cai-35 (M, Grok high)
  Lane β  ──── cai-36 (M, Grok high)

Wave 2 (Options — ~8h):
  Lane α  ──── cai-37 (L, Grok high)

Wave 3 (Validation — ~6h):
  Lane α  ──── cai-38 (M, Grok high)

Wave 4 (Gate — ~2h):
  Lane α  ──── cai-39 (S, Grok high)
```

**Bottleneck:** `cai-35`. Options are only as good as the source library.

**Owner checkpoints:** approve the guideline sources (`cai-35`) and review validation results (`cai-38`).

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-35 | M | Grok high | cai-34 |
| 1 | cai-36 | M | Grok high | cai-34, cai-06 |
| 2 | cai-37 | L | Grok high | cai-35, cai-36 |
| 3 | cai-38 | M | Grok high | cai-36, cai-37 |
| 4 | cai-39 | S | Grok high | cai-38 |
