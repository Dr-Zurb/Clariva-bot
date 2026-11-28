# Execution order — p4 clinical AI scribe

> Sibling document of [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Tasks marked *owner* touch patient data, consent, or migrations, or need an owner decision. The owner reviews them before merge.

```
Wave 1 (Measure — ~6h):
  Lane α  ──── cai-17 (M, Grok high)

Wave 2 (Dictation and capture — ~10h, two lanes):
  Lane α  ──── cai-48 (M, Grok high)
  Lane β  ──── cai-18 (M, Grok high, owner review)

Wave 3 (Notes and prescription — ~10h, two lanes):
  Lane α  ──── cai-19 (L, Grok high)
  Lane β  ──── cai-20 (M, Grok high)

Wave 4 (Eval — ~5h):
  Lane α  ──── cai-21 (M, Grok high)

Wave 5 (Gate — ~2h):
  Lane α  ──── cai-22 (S, Grok high)
```

**Bottleneck:** `cai-17`. Nothing is built on speech before it is measured.

**Owner checkpoints:** after `cai-17`, choose the speech provider. Before `cai-22`, set the omission and invention threshold.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-17 | M | Grok high | cai-06 |
| 1 | cai-48 | M | Grok high | cai-17 |
| 2 | cai-18 | M | Grok high, owner review | cai-17 |
| 3 | cai-19 | L | Grok high | cai-18 |
| 4 | cai-20 | M | Grok high | cai-19 |
| 5 | cai-21 | M | Grok high | cai-19, cai-20 |
| 6 | cai-22 | S | Grok high | cai-17…cai-21, cai-48 |
