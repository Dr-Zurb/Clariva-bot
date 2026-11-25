# Execution order — p8 memory

> Sibling document of [`plan-p8-liora-memory-batch.md`](../plan-p8-liora-memory-batch.md).

Purpose and wording come first, because storing anything new needs them. The record comes next. Proposing a note and the profile screen can then run side by side. The gate is last.

```
Wave 1 (Purpose and agreement — ~3h):
  Lane α  ──── lio-36 (M, Astra max)

Wave 2 (Record — ~6h):
  Lane α  ──── lio-37 (L, Astra max)

Wave 3 (Chat and screen — ~5h, two lanes):
  Lane α  ──── lio-38 (M, Astra max)
  Lane β  ──── lio-39 (M, Astra high)

Wave 4 (Gate — ~2h):
  Lane α  ──── lio-40 (S, Astra max)
```

**Wall-clock:** ~16h.
**Agent-time:** ~21h.

**Bottleneck:** `lio-37`. It carries the migration, row-level security, deletion, and the routes.

**Owner checkpoints:**
1. After `lio-36`: approve the agreement wording.
2. During `lio-37`: apply the migration in each environment.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-36 | M | Astra max | COMPLIANCE.md in full, `agreement.ts` on both sides, `ask.ts` agreement check | Owner approves the wording. |
| 1 | lio-37 | L | Astra max | Migrations `287` and `288` in full, `store.ts`, `profile.ts`, `account-deletion-pii-scrub.ts`, MIGRATIONS_AND_CHANGE.md | Read earlier migrations first. RLS own-only. |
| 2 | lio-38 | M | Astra max | The coach and writing skills, the mask, `HaloSensePanel.tsx` | A new reply kind. Contract change. |
| 3 | lio-39 | M | Astra high | `HaloSenseProfile.tsx`, `registry.ts`, `profile.ts` | The skill declares notes, like the profile. |
| 4 | lio-40 | S | Astra max | The batch gate | Includes re-agreement, withdrawal, and account deletion. |
