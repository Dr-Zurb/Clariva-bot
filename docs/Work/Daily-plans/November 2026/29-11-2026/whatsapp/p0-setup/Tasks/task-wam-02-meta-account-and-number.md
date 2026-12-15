# Task wam-02: WhatsApp account, number, token, payment

## 📋 Task Overview

Set up Halo Aid's WhatsApp Business account in Meta: clear the parked "needs more information", add WhatsApp to the existing app, make a permanent token, register a dedicated number, and add a payment method. Step 2 alone unblocks Phase 1 coding through Meta's test number.

**Program / Phase:** whatsapp · Phase 0 (setup)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-1, WA-2, WA-13
**Batch:** [`plan-p0-whatsapp-setup-batch.md`](../plan-p0-whatsapp-setup-batch.md)
**Execution order:** [`EXECUTION-ORDER-p0-whatsapp-setup.md`](./EXECUTION-ORDER-p0-whatsapp-setup.md)
**Estimated Time:** 2 hours of owner time, plus Meta review time
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Setup only** — Meta Business Suite, Meta for Developers, Render env, `tracks.md`

**Current State:**
- ✅ **What exists:** Meta business verification passed on 13 Sep 2026 (portfolio Halo-Aid, `tracks.md` M2). The Halo Aid Meta app exists (`FACEBOOK_APP_ID` is set). The backend reads `WHATSAPP_CLOUD_PHONE_NUMBER_ID`, `WHATSAPP_CLOUD_ACCESS_TOKEN`, `WHATSAPP_OTP_TEMPLATE_NAME`, and `WHATSAPP_OTP_TEMPLATE_LANGUAGE` (`backend/src/config/env.ts`). They are commented out in `.env.example`.
- ❌ **What's missing:** A WhatsApp Business account, a number, a token, a payment method, and any of these values in an env.
- ⚠️ **Notes:** The Security Centre shows WhatsApp "needs more information", parked since September. The meta-terms audit says not to open a second Meta app.

**Scope Guard:**
- Owner work in Meta. Claude guides on screen, but never sees or stores a token.
- Expected files touched: `docs/Work/Business/tracks.md` only. The token goes into Render env and local `backend/.env`, never into the repo.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N (account setup)
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — Meta. No patient data is involved in setup.
- [ ] **Secrets?** Y — the permanent token and the app secret stay in env only (COMPLIANCE §I)

---

## ✅ Task Breakdown

### 1. Clear "needs more information"
- [ ] 1.1 Business Settings → Security Centre → WhatsApp → View details
- [ ] 1.2 Paste Meta's exact sentence under M2 in `tracks.md`, then answer it. Describe the use plainly: appointment reminders, check-in links, booking confirmations, and prescription-ready notices for clinics, sent only to patients who opted in.
- [ ] 1.3 Do not start Access verification or Tech Provider from that screen (WA-1)

### 2. Add WhatsApp to the existing app (unblocks Phase 1)
- [ ] 2.1 Meta for Developers → the Halo Aid app → Add product → WhatsApp. Pick the Halo-Aid business portfolio.
- [ ] 2.2 Meta creates a test WhatsApp account and a test number. Add up to 5 team phones as test recipients.
- [ ] 2.3 Send Meta's sample template from the dashboard to one team phone. It arrives.
- [ ] 2.4 Write down what the app's permissions page shows for `whatsapp_business_messaging` and `whatsapp_business_management`. Our own account is expected to need no App Review (WA-13). Record what Meta actually says.

### 3. Permanent token
- [ ] 3.1 Business Settings → System users → add an admin system user, for example "Halo Aid backend"
- [ ] 3.2 Give it the Halo Aid app and the WhatsApp account, with full control of the account
- [ ] 3.3 Generate a token with `whatsapp_business_messaging` and `whatsapp_business_management`, with no expiry
- [ ] 3.4 Put it in Render env and local `backend/.env` as `WHATSAPP_CLOUD_ACCESS_TOKEN`. Put the phone number id (test number for now) in `WHATSAPP_CLOUD_PHONE_NUMBER_ID`. Never paste the token anywhere else.

### 4. The real number
- [ ] 4.1 Owner decision: display name ("Halo Aid", or "Axolem" if the rename is final). Record it in the batch plan.
- [ ] 4.2 Use a number that is not on the WhatsApp or WhatsApp Business app. A new SIM is simplest.
- [ ] 4.3 WhatsApp Manager → Phone numbers → Add. Verify by SMS or call. Set the display name, the profile picture (the brand symbol), the description, and the website.
- [ ] 4.4 Record display-name approval status, messaging limit tier, and quality rating in `tracks.md`
- [ ] 4.5 Switch `WHATSAPP_CLOUD_PHONE_NUMBER_ID` in Render to the real number only at the `wam-16` gate. Until then Render keeps the test number (WA-12).

### 5. Payment
- [ ] 5.1 WhatsApp Manager → Payment settings → add the Halo Aid card. Pick INR if offered.
- [ ] 5.2 Record that payment is set (not the card details)

### 6. Webhook (after `wam-08` is deployed)
- [ ] 6.1 The app → WhatsApp → Configuration → callback URL: the backend's WhatsApp webhook route, with the verify token from `wam-08`'s config
- [ ] 6.2 Subscribe to the `messages` field
- [ ] 6.3 Meta's test call succeeds. Record the date.

---

## ✅ Acceptance & Verification Criteria

- [ ] A team phone received a message from the test number
- [ ] The token works and sits in env only
- [ ] The real number is registered, and its display-name status is recorded
- [ ] Payment is set
- [ ] `tracks.md` has the ids and statuses, with no secrets

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`wam-03`](./task-wam-03-message-templates.md) — templates belong to this account
- [`wam-04`](../../p1-send/Tasks/task-wam-04-template-sender.md) — first code that uses the token
- [`wam-08`](../../p1-send/Tasks/task-wam-08-webhook.md) — provides the callback URL for step 6

---

**Last Updated:** 2026-11-29

---

## Found on 14 Dec 2026: the number is also in the WhatsApp Business app

Meta returns `is_on_biz_app: true` for the Axolem number ending 1250. Step 4.2 asked for a number that is not. From [Meta's page on this setup](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users):

- **Privacy.** One-to-one messages are mirrored between the API and the app. Every clinic's patient messages and prescriptions would appear on the phone holding the app, and on its linked devices. Not acceptable for real patients (see `COMPLIANCE.md`).
- **Reliability.** Meta can disconnect the number if that phone's app is inactive for about 14 days. Messages for every clinic would stop.
- The business profile is edited in the app, not through the API. That is the likely reason our API edit was refused with error 200.

**Decided by the owner, 14 Dec 2026: Axolem uses this one number for everything.** It was the owner's spare business number, used earlier for kivshop. No second number.

So it has to leave the WhatsApp Business app before any real patient is messaged. [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers) will not register a number that is in use on WhatsApp until it is deleted there. [Wati's guide](https://support.wati.io/en/articles/18934336-switch-your-whatsapp-number-between-cloud-api-and-coexistence) gives the order:

- [ ] Owner backs up any kivshop chats worth keeping. Deleting the account erases them
- [ ] Owner: Business app → Settings → Business tools → WhatsApp Business Platform → Disconnect
- [ ] Owner: Settings → Account → Delete account, then uninstall the app
- [ ] Owner adds the number again under the same Messaging account and enters the code Meta sends
- [ ] Register it with a 6-digit PIN chosen and kept by the owner
- [ ] Check the phone number id. If it changed, update `WHATSAPP_CLOUD_PHONE_NUMBER_ID` locally and on Render
- [ ] Check that Meta returns `is_on_biz_app: false`
- [ ] Then the profile text, display name review, username, and webhook

The number is offline during the switch. Templates belong to the Messaging account, so they should stay, but this is not confirmed. A copy of all of them is in [`templates-copy-2026-12-14.json`](../templates-copy-2026-12-14.json).
