# Task wam-11: Every pre-visit message on WhatsApp

## 📋 Task Overview

Move the rest of the pre-visit ladder onto WhatsApp: check-in at T−30, the T−15 and T−5 nudges, "starting now", and the text consult's "ready" message. The ladder's timings and stamps stay exactly as they are.

**Program / Phase:** whatsapp · Phase 2 (visits)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-6, WA-14, WA-15
**Batch:** [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md) — WV-1
**Execution order:** [`EXECUTION-ORDER-p2-whatsapp-visits.md`](./EXECUTION-ORDER-p2-whatsapp-visits.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the pre-visit and consultation-ready sends. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `sendPrevisitNotifyToPatient` in `backend/src/services/notification-service.ts` (~L1549) builds copy per stage and calls the fan-out. After `wam-09` the 24h stage uses `visit_reminder`.
  - `buildPatientCheckinJoinUrl` (~L1495): a video visit uses `CONSULTATION_JOIN_BASE_URL` + `?token=`, otherwise `APP_BASE_URL` + `/my-visit?token=`.
  - `sendConsultationReadyToPatient` (~L1254), called by `consultation-pre-ping-job.ts` for text consults about 5 minutes before.
  - Stage rules: `backend/src/utils/previsit-notify-stages.ts`. Job: `consultation-checkin-job.ts`. Worker: `workers/previsit-notify-cron.ts`.
  - Templates `visit_checkin` and `visit_starting` from `wam-03`.
- ❌ **What's missing:** WhatsApp for these stages, and one fixed host for button links.
- ⚠️ **Notes:** `wam-03` §1.4 records whether the two link hosts differ and whether a button variable can hold a path plus query. Read its Notes first.

**Scope Guard:**
- Expected files touched: `notification-service.ts`, a small link helper if needed, tests. The stage resolver, job, and worker are not changed.
- If a short link path on our domain is needed (from `wam-03` §1.4.2), it is a redirect only, behind the same token. Ask the owner before adding a route.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the visit link with its token goes to Meta inside the button
- [ ] **Any PHI in logs?** No. Never log the link or the token.
- [ ] **External API or AI call?** Y — Meta
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Links
- [ ] 1.1 Use `wam-03`'s finding to make every button link fit its template's fixed host: one template per host, or one host for both (the owner picks if it is not obvious)
- [ ] 1.2 The token in the link is the same one used today. No new token type.

### 2. Stages
- [ ] 2.1 T−30, T−15, and T−5 send `visit_checkin` with clinic and time (WV-1)
- [ ] 2.2 T=0 sends `visit_starting`
- [ ] 2.3 The text consult's "ready" message sends `visit_starting` with the text consult link
- [ ] 2.4 Each in the patient's language (WA-14)
- [ ] 2.5 The waiting-room skip and the claim-first stamp work exactly as today

### 3. Verification
- [ ] 3.1 Unit tests per stage: template, values, button link, language; the waiting-room skip; the stamp prevents a second send
- [ ] 3.2 Existing ladder and pre-ping tests pass unchanged
- [ ] 3.3 On the test number: a dummy video visit and a dummy in-clinic visit each get T−30, T−15, T−5, and T=0. The button opens the right page on Android and iPhone. Record the date in Notes.
- [ ] 3.4 Backend type-check and lint for the touched files

---

## ✅ Acceptance & Verification Criteria

- [ ] Every ladder stage and the text consult "ready" message go on WhatsApp for opted-in patients
- [ ] Every button opens the right page
- [ ] Timings and stamps are unchanged

---

## 📝 Notes

---

**Last Updated:** 2026-11-29
