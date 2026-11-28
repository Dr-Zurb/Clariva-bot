# Execution order — q0 clinical AI lock

> Sibling document of [`plan-q0-clinical-ai-lock-batch.md`](../plan-q0-clinical-ai-lock-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Everything here is production-locked. Tasks marked *owner* need the owner for infrastructure, contracts, or review.

```
Wave 1 (Lock and staging — ~6h, two lanes):
  Lane α  ──── cai-31 (M, Grok high, owner review)
  Lane β  ──── cai-32 (M, Grok high, owner)

Wave 2 (Cases — ~6h):
  Lane α  ──── cai-33 (M, Grok high)

Wave 3 (Gate — ~2h):
  Lane α  ──── cai-34 (S, Grok high)
```

**Bottleneck:** `cai-32`. It needs the owner to create staging services.

**Owner checkpoints:** provision the staging services and database (`cai-32`), and review the synthetic cases or name a reviewer (`cai-33`).

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-31 | M | Grok high, owner review | lr-07 |
| 1 | cai-32 | M | Grok high, owner | lr-07 |
| 2 | cai-33 | M | Grok high | cai-32 |
| 3 | cai-34 | S | Grok high | cai-31, cai-32, cai-33 |
