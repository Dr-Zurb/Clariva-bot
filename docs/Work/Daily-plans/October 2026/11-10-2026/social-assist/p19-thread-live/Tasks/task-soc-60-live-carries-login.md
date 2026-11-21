# Task soc-60: The live connection carries the login and comes back

## 📋 Task Overview

Before the review sheet joins the live channel, the connection carries the login of the person on that sheet. A channel that errors, times out, or closes joins again after a wait that grows. Every successful join wakes the sheet once, so lines sent while it was down are fetched.

**Program / Phase:** social-assist · Phase 19 (every line arrives)
**Batch:** [`plan-p19-social-assist-thread-live-batch.md`](../plan-p19-social-assist-thread-live-batch.md)
**Execution order:** [`EXECUTION-ORDER-p19-social-assist-thread-live.md`](./EXECUTION-ORDER-p19-social-assist-thread-live.md)
**Estimated Time:** 4 hours
**Status:** 🚧 **CODED** 2026-11-12. The login is set before the join, and a dropped channel joins again. Migration `282` is applied. The publication check returned `social_card_turns` on 12 Nov 2026. The side-by-side walk is open.

**Change Type:**
- [x] **Update existing** — the live watcher and the review sheet

**Current State:**
- ✅ **What exists:** `watchSocialCardTurns` in `social-cards.ts` opens a channel on the shared browser client, listens for new lines on that card, and wakes the sheet on `SUBSCRIBED` and on a new line. The topic carries a nonce per mount, so a double mount in Strict Mode does not reuse a joined channel. `SocialCardReview.tsx` takes a `watchTurns` prop. Migration `282` is written.
- ❌ **What's missing:** The login on the connection before the join. A second join after `CHANNEL_ERROR`, `TIMED_OUT`, or `CLOSED`. A status the sheet can show.
- ⚠️ **Notes:** On the editor page the sheet is often the first code to use the browser client. The join can leave before the login is attached, and the live library sends the login again only when the token changes. `createScopedRealtimeClient` in `frontend/lib/supabase/scoped-client.ts` sets the login first, then subscribes. Copy that order.

**Scope Guard:**
- Expected files touched: `social-cards.ts` (the watcher), `SocialCardReview.tsx` (keeps the status, no new UI), `__tests__/watch-turns.test.ts`, `__tests__/SocialCardReview.test.tsx`
- Do not change `scoped-client.ts` or `TextConsultRoom.tsx`
- The line that says “Reconnecting…” is `soc-63`
- If `282` needs a change and is not applied, change it in place and say so in the status. If it is applied, stop and raise it

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — reads only
- [x] **RLS verified?** Y — migration `282` is the only policy. Close review before it is applied
- [x] **Any PHI in logs?** No. Do not log the message, the pushed row, or the token
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Before code
- [x] 1.1 Apply `282` on the dev database. Applied before 12 Nov 2026
- [x] 1.2 Check the publication: `select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'social_card_turns';` returns one row. Confirmed 12 Nov 2026
- [ ] 1.3 Check the policy: `select policyname, qual from pg_policies where tablename = 'social_card_turns';` shows the select policy naming `editor_can_read_social_card_turn`
- [ ] 1.4 Reproduce with both windows visible: the doctor sends, and the editor does not see it. In the editor’s DevTools → Network → WS, record whether the `phx_join` for `social-card-turns` carries `access_token`. Do not paste the token

### 2. The login
- [ ] 2.1 The watcher hands the current login to the live connection before it subscribes. Use the token the sheet already holds, or the browser session
- [ ] 2.2 With no login, it does not subscribe. It reports that live is off. The checks in `soc-61` cover the gap
- [ ] 2.3 A login lasts about an hour. When it refreshes, the new token reaches the live connection. Check whether the browser client already does this. Add it only if it does not

### 3. Coming back
- [ ] 3.1 `CHANNEL_ERROR`, `TIMED_OUT`, or `CLOSED` removes that channel. A fresh channel joins after a wait that grows: 1, 2, 4, 8, 16, then 30 seconds, the text consult steps. The login is set again first
- [ ] 3.2 Every `SUBSCRIBED` wakes the sheet once
- [ ] 3.3 Closing the sheet clears the wait and the channel. Nothing joins after close
- [ ] 3.4 The watcher reports `live`, `connecting`, or `off` to the sheet. The sheet keeps it in state for `soc-61` and `soc-63`

### 4. Verification
- [ ] 4.1 A test sees the login handed over before subscribe is called
- [ ] 4.2 A test with no login sees no subscribe and the status `off`
- [ ] 4.3 A test sees an error join again after the first wait, and a second error wait longer
- [ ] 4.4 A test closes the sheet during a wait and sees no timer and no channel left
- [ ] 4.5 Walk: with both windows visible, the editor sees the doctor’s line within 2 seconds, and the doctor sees the editor’s

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/social-cards.ts` — `watchSocialCardTurns`
- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx` — keeps the status
- ⚠️ `frontend/components/dashboard/social/__tests__/watch-turns.test.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`
- Read only: `frontend/lib/supabase/scoped-client.ts`, the connect cycle in `frontend/components/consultation/TextConsultRoom.tsx`, `backend/migrations/282_social_card_turn_live.sql`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-8, CH-9, and CH-10.
- The order is login, then join. That is the order in `scoped-client.ts`.
- Keep the nonce in the topic.
- Do not open a second Supabase client per sheet unless the shared one cannot carry the login. If you do, close it on cleanup.
- Do not read the pushed row. The wake calls the server.

---

## ✅ Acceptance & Verification Criteria

- [ ] With both windows visible, each side sees the other’s line within 2 seconds
- [ ] The editor’s join carries the login
- [ ] A dropped channel joins again on its own
- [ ] No token and no message text is logged

---

## 📝 Notes

If the join already carries the login and lines still do not arrive, the cause is the policy or the publication. Run the checks in §1 again. Open the Realtime logs in Supabase and look for the subscriber error. Record what you found before changing code.

---

## 🔗 Related Tasks

- [`task-soc-61-catch-up.md`](./task-soc-61-catch-up.md) — the checks that cover a missed wake
- [`task-soc-63-reconnecting-line.md`](./task-soc-63-reconnecting-line.md) — shows the status
- [Phase 16](../../p16-editor-thread/) — the two sides of the thread

---

**Last Updated:** 2026-11-12
**Pattern:** `createScopedRealtimeClient` login order, and the text consult rejoin
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
