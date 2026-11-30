# Task wam-09: Channel order and copy fixes

## 📋 Task Overview

Add WhatsApp to the patient fan-out and change the order to WA-4: WhatsApp and email together, SMS only when there is no opt-in or WhatsApp failed. Record every outcome. In this phase, only the 24h reminder goes on WhatsApp, to prove the path. Phase 2 moves the rest. Fix two copy bugs in the same path.

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-4, WA-5, WA-6, WA-15
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md) — WS-6, WS-7
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 5 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the fan-out and the reminder copy. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `backend/src/services/notification-service.ts`:
    - `resolvePatientNotificationChannels` (~L1050) finds phone and email
    - `dispatchFanOut` (~L1119) sends SMS and email at once. Instagram and Facebook return `channel_disabled`.
    - Callers include `sendPrevisitNotifyToPatient` (~L1549), `sendConsultationReadyToPatient` (~L1254), and the prescription-ready ping
  - The comment block at ~L999 states "Decision 4 LOCKED: parallel, not cascade".
  - `backend/src/types/notification.ts` holds the channel list.
  - Copy bug 1: `buildAppointmentReminder24hDm` in `backend/src/utils/dm-copy.ts` tells patients to reply in the thread to reschedule (~L1368, and the `hi` and `pa` lines after it). That was written for Instagram. On email and SMS nobody reads replies.
  - Copy bug 2: `dispatchFanOut` strips `**` for email but sends it raw to SMS (~L1132).
  - Tests: `notification-service-fanout.test.ts`, `notification-service.test.ts`, `notification-service-recipient-isolation.test.ts`.
- ❌ **What's missing:** WhatsApp in the fan-out, the WA-4 order, the SMS fallback on a later failure, and stored outcomes.
- ⚠️ **Notes:** Meta's test number only delivers to its registered recipients. That keeps WA-12 safe while Render uses the test number.

**Scope Guard:**
- Expected files touched: `notification-service.ts`, `types/notification.ts`, `dm-copy.ts`, the fan-out tests, and the doc that holds Decision 4
- No new templates or moments beyond the 24h reminder (Phase 2)
- The ladder's stages, timings, and stamps do not change (WA-15)

**Reference Documentation:**
- [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md) · [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient phone and email in transit, opt-in state read
- [ ] **Any PHI in logs?** No. The existing fan-out log keeps channel and status only.
- [ ] **External API or AI call?** Y — Meta and Twilio. Only template values go to Meta (WA-6).
- [ ] **Retention / deletion impact?** N (owned by `wam-07`)

---

## ✅ Task Breakdown

### 1. Channels
- [ ] 1.1 Channel resolution adds WhatsApp: formatted phone (`wam-04`), opt-in (`wam-05`), and the kill switch
- [ ] 1.2 The channel list gains WhatsApp. Instagram and Facebook stay disabled.

### 2. Order
- [ ] 2.1 WhatsApp and email go together
- [ ] 2.2 SMS goes at once when there is no WhatsApp opt-in, or when Meta rejects the send
- [ ] 2.3 A hook the webhook calls on a later "failed" sends SMS then. It rebuilds the SMS text from the moment and the appointment. It never stores text.
- [ ] 2.4 No SMS on silence (WS-6)
- [ ] 2.5 With the kill switch off, sends behave exactly as before this phase

### 3. First moment on WhatsApp
- [ ] 3.1 The 24h reminder sends the `visit_reminder` template in the patient's language (WA-14), with clinic and time only (WA-6)
- [ ] 3.2 A moment with no WhatsApp template skips WhatsApp with reason "no template", and SMS goes as the fallback. Nothing is stranded.
- [ ] 3.3 Other moments keep SMS and email, with SMS now formatted and stripped (bug 2). Patient sends outside the fan-out today, which stay as they are in v1: `sendConsultationLinkToPatient` (~L310), `sendPaymentConfirmationToPatient` (~L283), `notifyPatientOfDoctorReplay` (~L2137), `sendPostConsultChatHistoryDm` (~L2547), and `sendOpdModeChangeMessageToPatient` (~L2927, through the fan-out). List them as residuals in `wam-10`.

### 4. Records
- [ ] 4.1 Every channel's outcome goes to the message record (`wam-07`), including skips and their reason
- [ ] 4.2 The existing audit event still fires when any channel sent

### 5. Copy fixes
- [ ] 5.1 The 24h reminder in all three languages no longer says to reply. It says to use the visit link or contact the clinic.
- [ ] 5.2 SMS text never contains `**`

### 6. Doctrine docs
- [ ] 6.1 Replace the "Decision 4 LOCKED" comment block with WA-4 and a link to the product plan
- [ ] 6.2 Find where Decision 4 is written in the docs (the consultation master plan, April 2026) and add a dated line saying WA-4 replaces it for patient messages
- [ ] 6.3 If RECIPES.md describes the fan-out, update it

### 7. Verification
- [ ] 7.1 Unit tests: opted in sends WhatsApp and email, no SMS; not opted in sends email and SMS; Meta rejection sends SMS; a later failure sends SMS once; kill switch off; no `**` in SMS; reminder copy in each language
- [ ] 7.2 Existing fan-out, isolation, and desk-booking tests pass, updated only where the order changed on purpose
- [ ] 7.3 Backend type-check and lint for the touched files

---

## ✅ Acceptance & Verification Criteria

- [ ] WA-4 holds for every patient fan-out
- [ ] Every outcome is recorded
- [ ] Both copy bugs are fixed
- [ ] The docs no longer state the old rule as current

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`wam-11`](../../p2-visits/Tasks/task-wam-11-previsit-on-whatsapp.md) — moves the rest of the ladder

---

**Last Updated:** 2026-11-29
