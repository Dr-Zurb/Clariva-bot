# Task wam-08: WhatsApp webhook

## 📋 Task Overview

A webhook route for Halo Aid's WhatsApp number. It applies Meta's delivery statuses to the message record. It opts a phone out on STOP and back in on START. It sends one short automatic reply to any other message. It never stores or logs what a patient writes.

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-9, WA-10, WA-11
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md) — WS-5, WS-6
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 6 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **New feature** — a new route and handler, following the Instagram webhook pattern

**Current State:**
- ✅ **What exists:**
  - `backend/src/routes/webhooks.ts`: `GET` and `POST /webhooks/instagram`, with `webhookLimiter` on POST.
  - `backend/src/controllers/webhook-controller.ts`: `verifyInstagramWebhook` (handshake) and `handleInstagramWebhook`.
  - `backend/src/utils/webhook-verification.ts`: `X-Hub-Signature-256` check with the app secret (`INSTAGRAM_APP_SECRET` or `META_APP_SECRET`). WhatsApp webhooks are signed by the same Meta app.
  - `backend/src/services/webhook-idempotency-service.ts`: `isWebhookProcessed`, `markWebhookProcessing`, `markWebhookProcessed`, `markWebhookFailed`.
  - `backend/src/types/webhook.ts` has a `WhatsAppWebhookPayload` type. `workers/channels/whatsapp/parse-inbound.ts` (`rcp-13` stub) shows the Cloud API shape.
- ❌ **What's missing:** A WhatsApp route, status handling, STOP and START, and the auto-reply.
- ⚠️ **Notes:** Do not use or enable the `rcp-13` channel adapter, and do not enter `workers/channels/` (WS-5). Reading its types is fine.

**Scope Guard:**
- Expected files touched: `routes/webhooks.ts`, a WhatsApp webhook controller, a WhatsApp inbound service, `config/env.ts` (verify token), `.env.example`, `CONTRACTS.md` (webhooks section), and tests
- Confirm taps only acknowledge in this phase. `wam-12` acts on them.

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §H (webhook security), retention · [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the sender's phone and message text arrive in the payload
  - [ ] **RLS verified?** N/A — writes through `wam-05` and `wam-07` services only
- [ ] **Any PHI in logs?** No. Never log the payload, the sender's number, or the text. Log event type, counts, status values, and error codes.
- [ ] **External API or AI call?** Y — the auto-reply goes back through Meta. No AI.
- [ ] **Retention / deletion impact?** Y — idempotency rows follow the webhook retention rule (30 days processed, 90 failed). Payload never stored.

---

## ✅ Task Breakdown

### 1. Route and security
- [ ] 1.1 `GET` handshake with a verify token from validated config
- [ ] 1.2 `POST` with the signature check before any parsing, then the rate limiter. A bad signature gets 401.
- [ ] 1.3 Idempotency on Meta's ids (message ids and status ids). A repeat is acknowledged and skipped.
- [ ] 1.4 Answer 200 quickly. Do the work after, the way the Instagram handler does.

### 2. Statuses
- [ ] 2.1 Delivered, read, and failed update the message record by Meta's message id (`wam-07`)
- [ ] 2.2 Failed records Meta's error code, then calls the fallback hook from `wam-09` (WS-6)
- [ ] 2.3 An unknown message id is ignored quietly

### 3. Patient messages
- [ ] 3.1 STOP (and the Hindi and Punjabi words the owner approves) opts the phone out everywhere through `wam-05`. One confirmation reply says how to turn messages back on.
- [ ] 3.2 START opts the phone back in, with method "START reply". One confirmation reply.
- [ ] 3.3 Any other message (text, voice, photo, document) gets at most one automatic reply per phone per 24 hours. Media is never downloaded.
- [ ] 3.4 Proposed auto-reply for owner approval: "This number sends visit updates for clinics that use Halo Aid. Messages here are not read. To change a visit, use the button in your last message or contact your clinic. Reply STOP to stop these messages." If the phone has exactly one upcoming visit, the reply names that clinic and its contact (if the doctor set one).
- [ ] 3.5 "Once per 24 hours" is remembered by a keyed hash of the phone, with a 24-hour expiry. No raw number is stored.
- [ ] 3.6 Button taps: acknowledge only, until `wam-12`

### 4. Account updates
- [ ] 4.1 Template status changes (paused, disabled) and phone quality changes are logged at warn level, with the template name or the new rating, so the owner sees them in Render logs

### 5. Docs
- [ ] 5.1 `CONTRACTS.md` webhooks section: the new route, its security, and what it does
- [ ] 5.2 `.env.example`: the verify token

### 6. Verification
- [ ] 6.1 Unit tests: handshake; bad signature; duplicate event; each status; STOP across doctors; START; auto-reply once per 24 hours; media ignored; nothing from the payload in logs (assert on the logger mock)
- [ ] 6.2 Backend type-check and lint
- [ ] 6.3 After deploy, the owner sets the callback URL (`wam-02` step 6). A team phone sends "hi", STOP, then START to the test number, and each reply arrives. Record the date in Notes.

---

## ✅ Acceptance & Verification Criteria

- [ ] Signed, idempotent, rate limited, payload never stored or logged
- [ ] Statuses reach the message record
- [ ] STOP and START work across doctors
- [ ] One auto-reply per 24 hours, and no conversation

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`wam-05`](./task-wam-05-opt-in-record.md) · [`wam-07`](./task-wam-07-message-record.md) · [`wam-09`](./task-wam-09-channel-order.md)
- [`wam-12`](../../p2-visits/Tasks/task-wam-12-confirm-and-change.md) — Confirm taps

---

**Last Updated:** 2026-11-29
**Pattern:** the Instagram webhook route, controller, and signature check

---

## Found on 14 Dec 2026

- **Replies are not connected.** Meta lists no app subscribed to the WhatsApp account, and the owner's "Hi" that day showed one tick. STOP would be missed.
- The live server answers at `https://backend-77rs.onrender.com/webhooks/whatsapp`. It refused a wrong verify token with 401, as it should. The real handshake has not been tried.
- Still to do in Meta: set that callback address with the verify token from Render, subscribe to `messages`, then turn on "Subscribe webhooks" beside the Axolem number.
- **WhatsApp usernames.** When a patient uses a username, Meta can leave the phone number out of a reply if there was no contact in the last 30 days ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids)). `whatsapp-inbound-service.ts` skips a message with no number, so that STOP would be lost. Fix this before launch by also storing Meta's `user_id`.
