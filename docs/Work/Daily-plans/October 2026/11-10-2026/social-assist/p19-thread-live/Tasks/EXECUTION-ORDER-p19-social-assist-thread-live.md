# Execution order — p19 every line arrives

> Sibling document of [`plan-p19-social-assist-thread-live-batch.md`](../plan-p19-social-assist-thread-live-batch.md).

One lane. Every task touches the review sheet, so they run one after another. The server half of `soc-62` can start early in a second lane.

```
Wave 0 (Before code — ~30m):
  Lane α  ──── apply migration 282, run its two checks, reproduce the miss

Wave 1 (The login — ~4h, single lane sequential):
  Lane α  ──── soc-60 (M, Grok + close review)

Wave 2 (Catch up — ~6h):
  Lane α  ──── soc-61 (S, Grok) ──── soc-62 sheet half (M, Grok)
  Lane β  ──── soc-62 server half (routes, Zod, CONTRACTS.md)

Wave 3 (The line — ~2h, single lane sequential):
  Lane α  ──── soc-63 (S, Grok)

Wave 4 (Gate — ~1h, single lane sequential):
  Lane α  ──── soc-64 (S, Grok)
```

**Wall-clock:** ~12h if lane β runs. ~13h if it does not.
**Agent-time:** ~13h.

**Bottleneck:** Wave 0. If migration `282` is not applied, the editor’s connection receives nothing, whatever the client does. Confirm it first.

### Wave 0 — Before code

| Step | Action | Notes |
|---|---|---|
| 0 | Apply `282` on the dev database | Close review first. Read policy only. Writes stay on the server. |
| 1 | Run the two checks in `soc-60` §1 | Record the date in `soc-60`. |
| 2 | Reproduce with both windows visible | Record whether the editor’s `phx_join` carries `access_token`. Do not paste the token. |

### Wave 1 — The login

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-60 | M | Grok + close review | `watchSocialCardTurns`, `scoped-client.ts`, the connect cycle in `TextConsultRoom.tsx`, migration `282` | Login before join. Join again after an error, with a growing wait. A wake on every join. |

### Wave 2 — Catch up

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-61 | S | Grok | The load effect in `SocialCardReview.tsx` | Focus, online, and a slow check while open. Nothing while hidden. |
| 1 | soc-62 | M | Grok | Both turn list routes and controllers, `readCardTurns`, `review-thread.ts`, `CONTRACTS.md` | Optional `after`. Keep a line already on screen. A broken picture gets a fresh link once. |

### Wave 3 — The line

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-63 | S | Grok | The status from `soc-60`, the badge debounce in `TextConsultRoom.tsx` | Quiet. Only after 2 seconds down. No layout jump. |

### Wave 4 — Gate

| Step | Task | Size | Model | Pre-load | Notes |
|---|---|---|---|---|---|
| 0 | soc-64 | S | Grok | The batch gate | Dummy doctor, dummy editor, dummy card. Do not post. Do not write an email, a password, or a token into the task. |

**Close review:** `soc-60` decides which login the live connection uses, and migration `282` decides who may read the lines. Read both before writing. Do not widen the policy. Do not show the pushed row.
