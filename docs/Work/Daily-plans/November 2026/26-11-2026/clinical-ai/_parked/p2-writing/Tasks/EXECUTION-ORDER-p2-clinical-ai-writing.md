# Execution order — p2 clinical AI writing

> Sibling document of [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Tasks marked *owner* touch patient data, consent, or migrations, or need an owner decision. The owner reviews them before merge.

```
Wave 1 (Language base — ~6h, two lanes):
  Lane α  ──── cai-49 (M, Grok high, owner review)
  Lane β  ──── cai-07 (M, Grok)

Wave 2 (Instructions and translation — ~10h, two lanes):
  Lane α  ──── cai-50 (L, Grok high)
  Lane β  ──── cai-08 (S, Grok)

Wave 3 (Summary, letters, certificates — ~10h, three lanes):
  Lane α  ──── cai-51 (M, Grok high)
  Lane β  ──── cai-09 (M, Grok high)
  Lane γ  ──── cai-10 (S, Grok)

Wave 4 (Gate — ~2h):
  Lane α  ──── cai-11 (S, Grok high)
```

**Bottleneck:** `cai-50`. Fonts, tables, and three output surfaces.

**Owner checkpoints:** apply the language migration (`cai-49`). Name a native-speaking medical reviewer for the Hindi and Marathi tables (`cai-50`).

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-49 | M | Grok high, owner review | lr-07 |
| 1 | cai-07 | M | Grok | cai-06 |
| 2 | cai-50 | L | Grok high | cai-49 |
| 3 | cai-08 | S | Grok | cai-07 |
| 4 | cai-51 | M | Grok high | cai-50 |
| 5 | cai-09 | M | Grok high | cai-06 |
| 6 | cai-10 | S | Grok | cai-06 |
| 7 | cai-11 | S | Grok high | cai-07…cai-10, cai-49…cai-51 |
