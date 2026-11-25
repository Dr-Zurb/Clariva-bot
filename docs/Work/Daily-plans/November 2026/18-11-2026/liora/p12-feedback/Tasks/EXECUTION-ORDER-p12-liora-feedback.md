# Execution order — p12 feedback

> Sibling document of [`plan-p12-liora-feedback-batch.md`](../plan-p12-liora-feedback-batch.md).

The record comes first. The thumbs and the readout both read it and can run side by side. The gate is last.

**Implementer:** Grok (owner's choice, 25 Nov 2026). `lio-55` adds a migration and row-level security, which are on the hard-rule list in `AGENTS.md`. The owner reviews it before applying.

```
Wave 1 (Record — ~4h):
  Lane α  ──── lio-55 (M, Grok high, owner review)

Wave 2 (Panel and readout — ~3h, two lanes):
  Lane α  ──── lio-56 (S, Grok)
  Lane β  ──── lio-57 (S, Grok)

Wave 3 (Gate — ~1.5h):
  Lane α  ──── lio-58 (S, Grok high)
```

**Wall-clock:** ~8.5h.
**Agent-time:** ~9h.

**Bottleneck:** `lio-55`.

**Owner checkpoint:** during `lio-55`, apply the migration in each environment.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-55 | M | Grok high | Migrations `288` and `289` in full, `store.ts`, `account-deletion-pii-scrub.ts`, MIGRATIONS_AND_CHANGE.md, COMPLIANCE.md | Read earlier migrations first. |
| 1 | lio-56 | S | Grok | `HaloSensePanel.tsx` reply actions, `frontend/lib/liora/api.ts` | Beside **Copy reply**. |
| 2 | lio-57 | S | Grok | `backend/scripts/liora-eval.ts`, `backend/package.json` | No doctor id in output. |
| 3 | lio-58 | S | Grok high | The batch gate | Throwaway doctor for deletion. |
