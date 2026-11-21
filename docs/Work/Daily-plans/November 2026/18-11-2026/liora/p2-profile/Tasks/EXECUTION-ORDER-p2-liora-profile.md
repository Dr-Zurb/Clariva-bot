# Execution order — p2 profile

> Sibling document of [`plan-p2-liora-profile-batch.md`](../plan-p2-liora-profile-batch.md).

One lane. Records first, then the routes and the provider, then the screen, then the gate.

```
Wave 1 (Records — ~2h):
  Lane α  ──── lio-10 (S, Grok high)

Wave 2 (Routes and provider — ~3h):
  Lane α  ──── lio-11 (M, Grok high)

Wave 3 (Screen — ~4h):
  Lane α  ──── lio-12 (M, Grok)

Wave 4 (Gate — ~1h):
  Lane α  ──── lio-13 (S, Grok)
```

**Wall-clock:** ~10h.
**Agent-time:** ~10h.

**Bottleneck:** `lio-11`. The provider must not change any existing skill.

**Owner checkpoint:** review the `lio-10` migration before it is applied.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-10 | S | Grok high | Every migration in order, `lio-02` | Migration `288` applied 21 Nov 2026. |
| 1 | lio-11 | M | Grok high | The core from `lio-03`, the route from `lio-04` | Coded. Desk, editor, and the second doctor were checked 21 Nov 2026. |
| 2 | lio-12 | M | Grok | The panel menu from `lio-07` | Coded. Browser walk passed 21 Nov 2026. |
| 3 | lio-13 | S | Grok | The batch gate | Passed 21 Nov 2026. Migration `288` applied 21 Nov 2026. |
