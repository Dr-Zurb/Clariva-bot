# Plan p19 — Social: every line arrives

## 12 Nov 2026 — Batch `social-assist` / `p19-thread-live` (`soc-60`…`64`)

> **Status:** `soc-60`…`63` coded 12 Nov 2026. Gate `soc-64` not walked. Migration `282` is applied. The publication check returned `social_card_turns` on 12 Nov 2026.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p18-editor-powers/`](../p18-editor-powers/) · Next [`../p20-thread-reads/`](../p20-thread-reads/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p19-social-assist-thread-live.md`](./Tasks/EXECUTION-ORDER-p19-social-assist-thread-live.md)

---

## Why this phase

On 12 Nov 2026 the doctor sent two lines on a handed card. The editor’s open sheet did not show them until a refresh. Every line the editor sent reached the doctor.

The same day added a live watcher, a merge by line id, a “1 new message” label, and a reload when the tab becomes visible. The watcher is the weak part. It joins the live channel before the editor’s login is on that connection, and it never joins again after an error. A doctor and an editor keep both windows open side by side, so the tab-visible reload never fires on the editor’s side.

This phase makes delivery something a person can trust. The look of the thread is phase 20.

---

## Decision lock

Inherit EL-1…21 and CH-1…7. **CH-6 is revised:** live updates are in. Unread is phase 21. Reactions, pins, replies, edit, and delete stay out.

| ID | Decision |
|---|---|
| **CH-8** | A line sent by one side appears on the other side’s open sheet within 2 seconds. No refresh, click, or tab switch. |
| **CH-9** | The live connection only says that something changed. The sheet then asks the server for the lines. Frame links stay signed by the server. The pushed row is not shown and not trusted. |
| **CH-10** | The live connection carries the login of the person on that sheet before it joins. A join without a login is a bug, not a fallback. |
| **CH-11** | When the live connection is down, nothing is lost. The sheet catches up when it joins again, when the window gets focus, when the network comes back, when the tab becomes visible, and on a slow check while it is open. |
| **CH-12** | A line already on screen keeps the copy it has. Its frame links do not change, so the pictures are not downloaded again. |

How live works, inspected against the code on 12 Nov 2026:

- `watchSocialCardTurns` in `social-cards.ts` opens a channel on the shared browser client and subscribes straight away. On the editor page the sheet is often the first code to use that client. The join can leave before the login is attached. The live library sends the login again only when the token changes. Supabase then filters out every line for that join.
- Text consult avoids this. `createScopedRealtimeClient` in `frontend/lib/supabase/scoped-client.ts` sets the login, then subscribes.
- The watcher wakes the sheet on `SUBSCRIBED` and on a new line. It ignores `CHANNEL_ERROR`, `TIMED_OUT`, and `CLOSED`. A dropped channel stays dropped until the sheet opens again.
- `TextConsultRoom.tsx` already has the pattern to copy: `RECONNECT_BACKOFF_MS`, a catch-up read on every join, and a “Reconnecting…” badge held back for 1200 ms so it does not flash.
- The sheet reloads on `visibilitychange` only. Not on `focus`, not on `online`, and there is no slow check.
- `mergeReviewTurns` in `review-thread.ts` replaces a line that has the same id. Every list call signs every frame again, and a signed link lasts an hour. So every reload changes every frame link, and the browser downloads every picture again. Supabase is on the free plan.
- Both `GET …/turns` routes return the whole thread. There is no way to ask for only the new lines.
- Migration `282` lets the handed editor who can cut read that card’s lines, and adds the table to the live publication. Without it, the editor’s connection gets nothing even with the login. It revises the phase 16 note that said the turn table has no editor policy. It is a read policy only, through a function that returns true or false. Writes stay on the server. Close review it before it is applied.

---

## What already exists (inspected 12 Nov 2026, in the working tree, not committed)

- `watchSocialCardTurns` and a test that uses a fake connection.
- `review-thread.ts`: merge by id, the “N new messages” label, and hiding an unsent line once its saved copy arrives.
- `SocialCardReview.tsx`: a `watchTurns` prop, merge on load and on send, the label on **Latest**, and a reload when the tab becomes visible.
- Migration `282` and a test that reads it.

---

## Acceptance gate

- [ ] Migration `282` is applied and checked with the two queries in `soc-60`.
- [ ] Two browsers side by side, doctor and editor on the same dummy card, neither window clicked. Ten lines each way appear on the other side within 2 seconds.
- [ ] The editor’s join to the live channel carries the login. DevTools → Network → WS → the `phx_join` for `social-card-turns` has `access_token`.
- [ ] One side goes offline for 30 seconds while the other side sends two lines. Both lines appear within 5 seconds of the network coming back, once each.
- [ ] Both sheets stay open for more than an hour. Lines still arrive live.
- [ ] A reload does not change the frame links already on screen. Network shows no second download of a picture.
- [ ] “Reconnecting…” appears only after 2 seconds down, and clears on its own.
- [ ] The message text, frame paths, and tokens are not logged on either side.

---

## Scope Guard — DO NOT TOUCH

- The look of the thread. That is phase 20.
- Read times and unread counts. That is phase 21.
- Email and alerts outside the sheet. That is phase 22.
- A new table, or a policy beyond `282`. Writes stay on the service role.
- Sending a line over the live connection. Sends stay on the API.
- Showing the pushed row. The sheet still asks the server.
- The text consult room. Read it. Do not change it.
- `SocialCardPanel.tsx`, beyond passing a prop if one is needed.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-60`](./Tasks/task-soc-60-live-carries-login.md) | The live connection carries the login and comes back | M | Migration `282` applied |
| [`soc-61`](./Tasks/task-soc-61-catch-up.md) | Catch up without the live connection | S | soc-60 |
| [`soc-62`](./Tasks/task-soc-62-only-new-lines.md) | Ask only for new lines, and keep the pictures | M | soc-60 |
| [`soc-63`](./Tasks/task-soc-63-reconnecting-line.md) | Say when the sheet is reconnecting | S | soc-60 |
| [`soc-64`](./Tasks/task-soc-64-phase-19-gate.md) | Phase 19 gate | S | soc-60…63 |

`soc-60` is the fix for the line that did not arrive. `soc-61` and `soc-62` make a missed wake harmless and cheap. `soc-63` tells the person when live is down. The gate walks them together.
