# Execution order — p7 writing

> Sibling document of [`plan-p7-liora-writing-batch.md`](../plan-p7-liora-writing-batch.md).

The sheet hand-off and the skill can be built side by side. The skill is tested on the page key alone. The gate is last.

```
Wave 1 (Sheet and skill — ~5h, two lanes):
  Lane α  ──── lio-33 (M, Astra high)
  Lane β  ──── lio-34 (M, Astra high)

Wave 2 (Gate — ~1.5h):
  Lane α  ──── lio-35 (S, Astra max)
```

**Wall-clock:** ~6.5h.
**Agent-time:** ~10h.

**Bottleneck:** `lio-34`. The never list and **Check this** decide whether the drafts are safe to insert.

**Owner checkpoint:** before `lio-35`, approve the never list.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-33 | M | Astra high | `pages.ts`, `page-map.ts`, `HaloSenseHandoff.tsx`, `IdeaNoteHandoff.tsx`, `SocialCardPanel.tsx` | A new page key is a wall change. Both lists move together. |
| 1 | lio-34 | M | Astra high | `skills/idea-note.ts`, the coach skill, `profile.ts` | One file and one registry line. |
| 2 | lio-35 | S | Astra max | The batch gate | Revises Social DL-14 and CH-8. |
