# Task wam-04: Template sender and phone format

## 📋 Task Overview

One backend sender for any approved WhatsApp template: body values, a button value, and an optional document header. The login-code sender becomes one use of it. Every send to a patient phone, WhatsApp or SMS, formats the number to `+91…` first. One config switch turns WhatsApp sending off.

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-2, WA-3
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md) — WS-1, WS-2, WS-7
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 4 hours
**Status:** 🟡 **CODE COMPLETE** — live phone send waits on `wam-02` (no WhatsApp token in local env on 29 Nov 2026)

**Change Type:**
- [x] **Update existing** — the login-code sender and the SMS sender. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `backend/src/services/meta-whatsapp-auth-otp-service.ts` sends one authentication template through Graph `v21.0`, with a 10-second timeout. `toWhatsappRecipient` strips the `+`. It never logs the recipient or the code. Test: `backend/tests/unit/services/meta-whatsapp-auth-otp-service.test.ts`.
  - `backend/src/services/video-replay-otp-delivery.ts` tries WhatsApp first, then Twilio SMS. Test: `video-replay-otp-delivery.test.ts`.
  - `backend/src/config/env.ts` validates `WHATSAPP_CLOUD_PHONE_NUMBER_ID`, `WHATSAPP_CLOUD_ACCESS_TOKEN`, `WHATSAPP_OTP_TEMPLATE_NAME`, and `WHATSAPP_OTP_TEMPLATE_LANGUAGE`.
  - `backend/src/services/twilio-sms-service.ts` `sendSms` passes the number as given.
  - `backend/src/utils/extract-patient-fields.ts` `normalizePhone` keeps the last 10 digits, so intake numbers are stored without a country code. `patient-matching-service.ts` compares the last 10 digits.
- ❌ **What's missing:** A general template sender, a shared phone formatter used at send time, a kill switch, and a clear result type (accepted with Meta's message id, or rejected with Meta's error code).
- ⚠️ **Notes:** Do not route through Twilio WhatsApp (WA-2). Do not rewrite stored numbers (WS-2).

**Scope Guard:**
- Expected files touched: the WhatsApp sender service (renamed or new), `video-replay-otp-delivery.ts`, `twilio-sms-service.ts`, a phone formatting util, `config/env.ts`, `.env.example`, and their tests
- No change to which channels a notification uses (that is `wam-09`)

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §I

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — patient phone numbers in transit
  - [x] **RLS verified?** N/A — no table
- [x] **Any PHI in logs?** No. Never log a number, a template value, or a link. Log the template name, the outcome, Meta's error code, and the correlation id.
- [x] **External API or AI call?** Y — Meta Graph. Only the values in the template are sent (WA-6).
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Config
- [x] 1.1 A validated on/off value for WhatsApp sending. It defaults to off. Off means every caller sees "not configured" and falls back as today (WS-7).
- [x] 1.2 The Graph API version in validated config, defaulting to today's `v21.0`
- [x] 1.3 `.env.example`: uncomment and explain the WhatsApp block. Note that the token lives only in Render and local `.env`.

### 2. Phone format
- [x] 2.1 One shared formatter: a 10-digit Indian mobile (first digit 6–9) becomes `+91` plus the 10 digits. A number with `+` and a valid country code is kept. A number starting `91` with 12 digits gets `+`. Anything else is "no recipient".
- [x] 2.2 `sendSms` and the WhatsApp sender both use it
- [x] 2.3 Unit tests for each case, including spaces, dashes, and a leading 0

### 3. Template sender
- [x] 3.1 Sends a named template in a language, with ordered body values, an optional button value, and an optional document header (a link to a PDF, with a file name)
- [x] 3.2 Returns accepted with Meta's message id, or rejected with Meta's error code and a short reason. It never throws to the caller.
- [x] 3.3 Timeout as today. One retry only on a network error, never on a Meta rejection.
- [x] 3.4 The login-code send uses it. `video-replay-otp-delivery.ts` behaves exactly as before.

### 4. Verification
- [x] 4.1 Unit tests: the body, button, and header are shaped correctly. A Meta error is mapped. A timeout. The kill switch off. No number or value in any log line (assert on the logger mock).
- [x] 4.2 Existing OTP and replay-delivery tests still pass
- [ ] 4.3 With the test number and token in local `.env`, a small dev script or test hook sends Meta's sample template to a team phone and it arrives. Record the date in Notes. Do not commit the script if it holds a number.
- [x] 4.4 Backend type-check and lint for the touched files

---

## ✅ Acceptance & Verification Criteria

- [x] Any approved template can be sent with values, a button value, and a PDF header
- [x] Bare 10-digit numbers reach Meta and Twilio as `+91…` (request shape; live arrival is 4.3)
- [x] The kill switch off restores today's behaviour
- [x] Nothing patient-related is logged

---

## 📝 Notes

29 Nov 2026 — code landed. `WHATSAPP_SENDING_ENABLED` defaults off and also gates the login-code sender, so a missing flag is the same as "not configured" and replay still falls through to SMS. Local `.env` has no phone number id or token, so the live sample send (4.3) waits on `wam-02`. No script committed.

`video-replay-otp-delivery.ts` was not edited. It still calls `isWhatsappAuthOtpConfigured` and `sendWhatsappAuthOtp`.

Touched-file typecheck and eslint are clean. Whole-repo `tsc` still fails in numbered duplicate files (`clinic-staff-service 2.ts` and so on). Those were left alone.

The optional button is the first URL button, same shape as the login-code template.

---

## 🔗 Related Tasks

- [`wam-07`](./task-wam-07-message-record.md) — records each result
- [`wam-09`](./task-wam-09-channel-order.md) — the first caller from notifications

---

**Last Updated:** 2026-11-29
**Pattern:** `meta-whatsapp-auth-otp-service.ts` and `video-replay-otp-delivery.ts`
