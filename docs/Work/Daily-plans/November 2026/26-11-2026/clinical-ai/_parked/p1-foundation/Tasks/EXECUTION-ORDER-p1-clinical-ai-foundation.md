# Execution order — p1 clinical AI foundation

> Sibling document of [`plan-p1-clinical-ai-foundation-batch.md`](../plan-p1-clinical-ai-foundation-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Tasks marked *owner* touch patient data, consent, or migrations, or need an owner decision. The owner reviews them before merge.

```
Wave 1 (Live gaps, consent, agreement — ~6h, four lanes):
  Lane α  ──── cai-46 (M, Grok high, owner review)
  Lane β  ──── cai-47 (S, Grok, owner decision)
  Lane γ  ──── cai-01 (M, Grok high, owner review)
  Lane δ  ──── cai-02 (M, Grok high, owner review)

Wave 2 (Suggestion standard and chart mode — ~8h, two lanes):
  Lane α  ──── cai-04 (M, Grok high)
  Lane β  ──── cai-03 (L, Grok high, owner review)

Wave 3 (Router — ~6h):
  Lane α  ──── cai-05 (M, Grok high)

Wave 4 (Gate — ~2h):
  Lane α  ──── cai-06 (S, Grok high)
```

**Bottleneck:** `cai-03`. It revises the patient wall.

**Owner checkpoints:** decide the dictation interim (`cai-47`) at once. Before `cai-06`: approve the patient notice and clinical agreement wording, decide whether existing parsers are gated on patient consent (`cai-01`), apply the migrations, and request zero data retention from OpenAI.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-46 | M | Grok high, owner review | lr-07 |
| 1 | cai-47 | S | Grok, owner decision | lr-07 |
| 2 | cai-01 | M | Grok high, owner review | lr-07 |
| 3 | cai-02 | M | Grok high, owner review | lr-07 |
| 4 | cai-04 | M | Grok high | lr-07 |
| 5 | cai-03 | L | Grok high, owner review | cai-01, cai-02 |
| 6 | cai-05 | M | Grok high | cai-03, cai-04 |
| 7 | cai-06 | S | Grok high | cai-05, cai-46, cai-47 |
