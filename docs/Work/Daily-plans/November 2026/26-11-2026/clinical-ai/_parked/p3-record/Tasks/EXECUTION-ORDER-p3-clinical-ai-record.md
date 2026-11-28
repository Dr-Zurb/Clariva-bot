# Execution order — p3 clinical AI record

> Sibling document of [`plan-p3-clinical-ai-record-batch.md`](../plan-p3-clinical-ai-record-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Tasks marked *owner* touch patient data, consent, or migrations, or need an owner decision. The owner reviews them before merge.

```
Wave 1 (Look-up and trends — ~6h, two lanes):
  Lane α  ──── cai-12 (M, Grok high)
  Lane β  ──── cai-13 (S, Grok)

Wave 2 (Documents — ~8h):
  Lane α  ──── cai-14 (L, Grok high)

Wave 3 (Photos — ~4h):
  Lane α  ──── cai-15 (M, Grok high, owner review)

Wave 4 (Gate — ~2h):
  Lane α  ──── cai-16 (S, Grok high)
```

**Bottleneck:** `cai-14`.

**Owner checkpoints:** before `cai-15`, record zero retention and the image clause in the patient notice, or stop `cai-15`.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-12 | M | Grok high | cai-06 |
| 1 | cai-13 | S | Grok | cai-12 |
| 2 | cai-14 | L | Grok high | cai-06 |
| 3 | cai-15 | M | Grok high, owner review | cai-14 |
| 4 | cai-16 | S | Grok high | cai-12…cai-15 |
