# Execution order — p9 chat feel

> Sibling document of [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md).

Moving the chat out of the panel comes first, because follow-up buttons and scrolling read the same turns. Formatting and title picking touch only the reply body and can run beside it. The gate is last.

**Implementer:** Grok (owner's choice, 25 Nov 2026). All five tasks edit `frontend/components/liora/HaloSensePanel.tsx`. Run them one at a time on that file, or merge carefully. Do not run two lanes that edit it at once.

```
Wave 1 (State and body — ~5h):
  Lane α  ──── lio-41 (M, Grok high)
  Lane β  ──── lio-42 (M, Grok)        new renderer file first, wire into the panel after lio-41 lands

Wave 2 (Buttons, picking, scrolling — ~4h):
  Lane α  ──── lio-44 (S, Grok)
  Lane α  ──── lio-43 (S, Grok)
  Lane α  ──── lio-45 (S, Grok)

Wave 3 (Gate — ~1.5h):
  Lane α  ──── lio-46 (S, Grok high)
```

**Wall-clock:** ~10h.
**Agent-time:** ~11h.

**Bottleneck:** `lio-41`. Every later task reads turns from wherever it puts them.

**Owner checkpoint:** before `lio-46`, read the follow-up button wording in CF-4.

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | lio-41 | M | Grok high | `HaloSensePanel.tsx`, `useHaloSensePanel.ts`, `DashboardShell.tsx` lines 240–260, the talk tests | Memory only. Keep the 25 Nov behaviour. |
| 1 | lio-42 | M | Grok | `HaloSensePanel.tsx` reply body, the `<img>` test in the talk tests | No HTML ever. |
| 2 | lio-44 | S | Grok | `ideaTitleReplyText` in `backend/src/services/liora/skills/idea-titles.ts`, the titles block in the panel | Uses `reply.titles`. No backend change. |
| 3 | lio-43 | S | Grok | The panel's `send`, `startersFor` | Fixed wording. Ordinary asks. |
| 4 | lio-45 | S | Grok | The thread scroll effect, `lib/liora/open-state.ts` | Width key beside the open key. |
| 5 | lio-46 | S | Grok high | The batch gate | Signed-in walk on a test doctor. |
