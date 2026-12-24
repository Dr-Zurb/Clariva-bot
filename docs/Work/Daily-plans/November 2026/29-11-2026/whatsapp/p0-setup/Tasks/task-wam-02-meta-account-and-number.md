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

The number is offline during the switch. Templates belong to the Messaging account, so they should stay, but this is not confirmed. **Re-checked 22 Dec 2026: treat the templates as at risk.** Wati's guide says the switch creates a new Messaging account and every template must be recreated and approved again. Meta's pages do not say what happens to the account, the templates or the phone number id. Meta puts the disconnect under Settings → Account → Business Platform, Wati under Business tools. Do not delete the number in WhatsApp Manager: that takes it out of the Messaging account, and Meta blocks it for 30 days after a paid message. Ask Meta support before the disconnect, and test the visit templates on the owner's phone first, while the number still works. A copy of all of them is in [`templates-copy-2026-12-14.json`](../templates-copy-2026-12-14.json).

---

## Found on 22 Dec 2026: patients see the number, not "Axolem"

The test messages showed the bare number in the chat list, with our logo. `verified_name` is "Axolem", but [Meta says](https://developers.facebook.com/documentation/business-messaging/whatsapp/display-names) that value does not mean the name is approved, and an unsaved chat shows the name only once it is. The number's health status says: "Your display name has not been approved yet. Your message limit will increase after the display name is approved." `name_status` is `AVAILABLE_WITHOUT_REVIEW`, and the limit is 250.

**The name review has to wait for the move.** On 22 Dec the owner's screen showed every button on the number's Profile page greyed out, including Display name → Edit and Username → Create. Meta's pages do not explain this. [Wati](https://support.wati.io/en/articles/11822421) says a number shared with the Business app does not get the standard name review: either pay for Meta Verified or move the number to the API only. So the move is also the fix for the name.

- [ ] Owner: ask Meta support about the templates, the phone number id and the name review before the move. Ticket at `https://business.facebook.com/direct-support/`; [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/support) aims for a first reply within 24 hours on business days. Never include the token or app secret
- [ ] After the move: WhatsApp Manager → Account tools → Phone numbers → the 1250 number → Profile → Display name → Edit, and send it for review. Not confirmed: whether the same name can be sent again
- [ ] After approval, Meta may need the number registered again with its PIN within 14 days
- [ ] The business profile still says "Get latest Trendy Products" (from kivshop). Fix it after the move and before the name review
- [ ] Username (for example `axolem`): optional, after the move. The Business app on 1250 shows "Reserve username", but do not reserve it there yet: a username belongs to one number, and Meta does not say whether it survives deleting the account. [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids) shows the approved business name first, then the username, then the number. A number shared with the Business app can only manage it in that app. Meta also asks for a higher messaging limit, and a name used by a Facebook Page or Instagram account must be linked to the number
- [ ] Do not go live before the name is approved

**Decided by the owner, 22 Dec 2026: keep 1250.** The option of a new number was put to the owner and turned down, so the move goes ahead once Meta support has answered. The option, for the record: the 14 Dec decision was one number for everything. Since then two things changed: the move may cost the templates, and the name review is locked until the move. A fresh SIM that was never on WhatsApp, added to the same Axolem Messaging account (step 4.2), would avoid deleting anything: 1250 and its chats stay as they are, and the 17 approved templates sit on the account, not the number. Checked the same day through Meta's API: the account is approved, the business is verified, 17 of 17 templates are approved, and 1250 is its only number. Not confirmed: that Meta accepts a second number on this account, and that its name review is open. Both can be seen by trying, with nothing lost.

### Meta's answer, 22 Dec 2026 (from its AI assistant, not a person)

Asked in Direct Support from the owner's sign-in, with the Axolem account attached. The assistant said:

- Delete the account in the Business app (Settings → Account → Delete my account), then register the number again with `POST /<PHONE_NUMBER_ID>/register`. It did not mention the Disconnect step
- The Messaging account, the 17 approved templates and the phone number id all stay the same
- No waiting period
- The name can be sent for review after the move, then the number is registered once more

This disagrees with Wati, which says a new account is created and the templates are lost. No person at Meta has confirmed either. It also said our app needs App Review and is not subscribed to the Messaging account. The subscription belongs to the webhook step. App Review was not looked into; do not start it on the assistant's word.

**Before the move, 22 Dec 2026:** 1250 is connected, `is_on_biz_app: true`, name not approved, 17 of 17 templates approved. A fresh copy of the templates is in [`templates-copy-2026-12-22.json`](../templates-copy-2026-12-22.json), without the sample-file links. The owner does not need the kivshop chats, so there is no backup step. The worst known case is submitting the templates again.

**Disconnect is required.** On 22 Dec the Business app refused to delete the account: "This account is still connected to the Business Platform. Disconnect your account before deleting it." So the order is Disconnect, check the templates and the number through the API, then delete.

**First disconnect attempt, 22 Dec 2026: it did not take effect.** "Disconnect account" on the delete warning only opened "Business apps and services", which listed nothing to disconnect, and the app still refused to delete the account. Checked through the API at 9:33, 9:35 and 9:41 pm: still `CONNECTED` and `is_on_biz_app: true`, same phone number id, 17 of 17 templates approved. Nothing has been deleted.

Order to try next:

1. [Meta's documented place](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users): Settings → Account → Business Platform → Disconnect Account
2. If nothing is listed there either: register 1250 in the ordinary WhatsApp app, then delete the account from there. [Meta lists this](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/account_update) as a reason a shared number is disconnected (`BUSINESS_DOWNGRADE`), and [Wati](https://support.wati.io/en/articles/11822421) uses it to take a number out of the Business app. It must not replace the owner's personal WhatsApp on the same phone. The effect on the templates is not documented
3. The API cannot do it: Meta blocks deregistering a number that is also in the Business app

**22 Dec 2026, 9:47 pm: step 1 above does not work.** On this phone Settings → Account → Business Platform opens the same empty "Business apps and services" page, with no Disconnect button. Meta still returns `CONNECTED` and `is_on_biz_app: true`. Next: update the app, restart the phone and try the delete once more, then step 2 through [Add account](https://blog.whatsapp.com/multiple-accounts-coming-to-whatsapp) in the ordinary WhatsApp app, so the owner's personal number stays signed in. Check the API again before anything is deleted there.

### 22 Dec 2026, 9:54 pm: 1250 is out of the Business app, and the Messaging account went with it

The owner added 1250 to the ordinary WhatsApp app as a second account, which signed it out of WhatsApp Business. Right after, the Axolem Messaging account (ending 9096), its 17 approved templates and the phone number id (ending 8537) could no longer be reached: the API says they do not exist, WhatsApp Manager says there is no access, and Business Settings lists only the Test Messaging Account. Wati's warning was right and Meta's AI assistant was wrong. Any prepaid balance on that account is not checked.

- [x] Owner: delete the 1250 account in the ordinary WhatsApp app (Settings → Account → three dots). Done 22 Dec 2026, as reported by the owner
- [x] New Messaging account "Axolem" (id 1183034437557313) created 22 Dec 2026 with 1250, verified by an SMS code the owner entered. Category Medical and health, website axolem.com (Meta had prefilled haloaid.com). Meta shows the account as approved. There was no waiting period for the number
- [x] System user ("Employee") has full access to the new account, 22 Dec 2026
- [x] Owner registered the number with their own PIN, 22 Dec 2026. Meta returns `CONNECTED`, `CLOUD_API`, `is_on_biz_app: false`. The PIN is kept by the owner only
- [x] The 10 templates the app uses were submitted on 22 Dec 2026, read back with the same wording, all PENDING. The two prescription ones carry a made-up sample PDF. Source: [`templates-copy-2026-12-22.json`](../templates-copy-2026-12-22.json)
- [ ] New phone number id 1510866305441501 in `WHATSAPP_CLOUD_PHONE_NUMBER_ID`: set locally 22 Dec 2026, still to do on Render
- [x] Profile text: new description, Medical and health, axolem.com. The kivshop text is gone
- [x] Owner added a payment method, 22 Dec 2026. Meta's block (error 141006) is gone. The old prepaid balance (about ₹100) is not on either account Meta lists
- [ ] Name review: `AVAILABLE_WITHOUT_REVIEW`, not approved. Tried 22 Dec 2026: Edit opens, but Submit stays grey for the same name "Axolem". Nothing was submitted
  - Meta's display-name page says the review starts by itself once the messaging limit goes above 250. Meta's limits page lists business verification as one route to 2,000. Ours is verified, but the limit is still 250 and WhatsApp Manager asks for more high-quality conversations
  - Other verified businesses report the same block on Meta's developer forum, some for months, with support cases closed by Meta's AI agent
  - Until approval, patients see the number. The message text still names the clinic or doctor and Axolem. This does not block sending (250 new conversations in 24 hours)
- [x] Owner saved the new phone number ID on Render, 22 Dec 2026. The live server restarted right after and is healthy. The saved value itself was not read back
- [x] Webhook connected, 22 Dec 2026: callback `https://backend-77rs.onrender.com/webhooks/whatsapp`, field `messages`, Axolem account subscribed to the app. Meta's check of the server passed. Instagram and Page webhooks unchanged. The owner's test message reached the live server the same evening and was handled
- [x] Message ID fix live, 22 Dec 2026. Meta's message IDs contain the phone number, and `/webhooks/whatsapp` was logging and storing them raw. The ID is now hashed first. The owner's test message was stored hashed, and it was the first WhatsApp event received, so no raw ID was ever kept
- [x] Made-up prescription PDF sent from the new number to the owner's phone, 22 Dec 2026, as a normal reply inside the 24-hour window the owner's message opened. Sent, delivered and read all reached the live server. This was sent by a script, not from the doctor's screen
- [ ] Full test from the doctor's screen with a test clinic and a made-up patient, once the prescription messages are approved
