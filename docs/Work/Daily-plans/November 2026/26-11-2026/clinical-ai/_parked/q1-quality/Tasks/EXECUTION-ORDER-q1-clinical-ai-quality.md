# Execution order — q1 clinical AI quality

> Sibling document of [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md).

**Implementer:** Grok (owner's choice, 26 Nov 2026). Tasks marked *owner review* touch the hard-rule list in `AGENTS.md` (patient data, consent, migrations). The owner reviews them before merge.

```
Wave 1 (Plan and risk — ~6h, two lanes):
  Lane α  ──── cai-23 (M, Grok high)
  Lane β  ──── cai-24 (M, Grok high)

Wave 2 (Change, inventory, post-market — ~5h, three lanes):
  Lane α  ──── cai-25 (M, Grok high)
  Lane β  ──── cai-26 (M, Grok)
  Lane γ  ──── cai-27 (M, Grok high)

Wave 3 (Intended use and validation — ~6h, two lanes):
  Lane α  ──── cai-28 (M, Grok high)
  Lane β  ──── cai-29 (M, Grok high)

Wave 4 (Pack and gate — ~3h):
  Lane α  ──── cai-30 (S, Grok high)
```

**Bottleneck:** The consultant's turnaround, not the writing.

**Owner checkpoints:** the owner sends the pack to the consultant and records the classification.

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | cai-23 | M | Grok high | lr-07 |
| 1 | cai-24 | M | Grok high | lr-07 |
| 2 | cai-25 | M | Grok high | lr-07 |
| 3 | cai-26 | M | Grok | lr-07 |
| 4 | cai-27 | M | Grok high | lr-07 |
| 5 | cai-28 | M | Grok high | lr-07 |
| 6 | cai-29 | M | Grok high | lr-07 |
| 7 | cai-30 | S | Grok high | cai-23…cai-29 |
