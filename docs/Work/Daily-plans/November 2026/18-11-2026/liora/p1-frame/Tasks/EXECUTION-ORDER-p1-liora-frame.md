# Execution order — p1 frame

> Sibling document of [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md).

Four pieces have no dependencies, so they start together: the panel, the records, the skill core, and the guide. The route needs the records and the core. App help needs the core and the guide. The panel talks once the route exists. The page hand-off comes last, because it builds on the panel's sending.

```
Wave 1 (Foundations — ~10h wall, four lanes):
  Lane α  ──── lio-01 (M, Grok)
  Lane β  ──── lio-02 (M, Grok high)
  Lane γ  ──── lio-03 (M, Grok)
  Lane δ  ──── lio-05 (L, Grok)

Wave 2 (Asking — ~6h, two lanes):
  Lane α  ──── lio-04 (L, Grok high)
  Lane β  ──── lio-06 (M, Grok)

Wave 3 (The panel talks — ~10h, single lane):
  Lane α  ──── lio-07 (L, Grok) → lio-08 (M, Grok)

Wave 4 (Gate — ~2h, single lane):
  Lane α  ──── lio-09 (S, Grok)
```

**Wall-clock:** ~28h.
**Agent-time:** ~44h.

**Bottleneck:** `lio-05`. The guide is writing, and every label has to match the screen. `lio-06` can be coded against a short draft of the guide, but its question list waits for the full guide.

**Owner checkpoints:** review the `lio-02` migration before it is applied. Approve the agreement wording in `lio-07`. Read the guide before `lio-09`.

### Wave 1 — Foundations

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-01 | M | Grok | `DashboardShell.tsx`, `Header.tsx`, `GlobalCommandPalette.tsx` | No backend. Both switches off by default. |
| 0 | lio-02 | M | Grok high | Every migration in order, `RLS_POLICIES.md` | The owner reviews before applying. |
| 0 | lio-03 | M | Grok | `config/openai.ts`, `complaint-parse-service.ts` | The core never imports a skill by name. |
| 0 | lio-05 | L | Grok | The running app, every Settings page | Write from the screen, not from old plans. |

### Wave 2 — Asking

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-04 | L | Grok high | `auth.ts`, `rate-limiters.ts`, `audit-logger.ts`, `env.ts` | No words in any log. |
| 0 | lio-06 | M | Grok | The core from `lio-03`, the guide from `lio-05` | No core file changes. |

### Wave 3 — The panel talks

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-07 | L | Grok | The panel from `lio-01`, `lib/api.ts`, `CONTRACTS.md` | The owner approves the agreement wording. |
| 1 | lio-08 | M | Grok | `lio-07` | No real page uses it in this phase. |

### Wave 4 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-09 | S | Grok | The batch gate | Walked again 19 Nov 2026. Not passed. Instagram connect was "I do not know." |
