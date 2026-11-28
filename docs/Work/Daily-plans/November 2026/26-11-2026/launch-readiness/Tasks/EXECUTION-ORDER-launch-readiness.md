# Execution order — launch readiness

> Sibling document of [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md).

**Implementer:** Grok (owner's choice). `lr-01` and `lr-03` need the owner at the keyboard for approval and deploy.

```
Wave 1 (Save and map — ~3h, four lanes):
  Lane α  ──── lr-01 (S, Grok, owner approval)
  Lane β  ──── lr-02 (M, Grok high)
  Lane γ  ──── lr-04 (M, Grok)
  Lane δ  ──── lr-06 (S, Grok)

Wave 2 (Deploy and runbook — ~3h, two lanes):
  Lane α  ──── lr-03 (M, Grok high, owner)
  Lane β  ──── lr-05 (M, Grok high)

Wave 3 (Gate — ~1h):
  Lane α  ──── lr-07 (S, Grok high)
```

**Bottleneck:** `lr-01`. Nothing deploys until the work is saved.

**Owner checkpoints:** approve commits and push (`lr-01`), pick the deploy commit and set Render settings (`lr-03`), approve copy changes (`lr-06`), record the trademark check (`lr-07`).

| Step | Task | Size | Model | Depends on |
|---|---|---|---|---|
| 0 | lr-01 | S | Grok, owner approval |  |
| 1 | lr-02 | M | Grok high |  |
| 2 | lr-03 | M | Grok high, owner | lr-01, lr-04 |
| 3 | lr-04 | M | Grok |  |
| 4 | lr-05 | M | Grok high | lr-02 |
| 5 | lr-06 | S | Grok |  |
| 6 | lr-07 | S | Grok high | lr-01…lr-06 |
