# Task wam-03: Message templates

## 📋 Task Overview

Write, approve, and submit the WhatsApp templates for every message Halo Aid starts, in English, Hindi, and Punjabi. Record each template's Meta status. Meta reviews templates one by one, so this starts early.

**Program / Phase:** whatsapp · Phase 0 (setup)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-3, WA-6, WA-7, WA-14
**Batch:** [`plan-p0-whatsapp-setup-batch.md`](../plan-p0-whatsapp-setup-batch.md)
**Execution order:** [`EXECUTION-ORDER-p0-whatsapp-setup.md`](./EXECUTION-ORDER-p0-whatsapp-setup.md)
**Estimated Time:** 1 hour of drafting, 1 hour of owner review and submitting
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Setup and docs** — WhatsApp Manager and a template register in this task's Notes

**Current State:**
- ✅ **What exists:** Free-text copy for each moment in `backend/src/utils/dm-copy.ts`, in `en`, `hi`, and `pa`: `buildAppointmentReminder24hDm`, `buildConsultationCheckinDm`, `buildConsultationCheckinNudgeDm`, and `buildConsultationStartingNowDm`. The copy for consultation-ready and prescription-ready is in the same file. The visit time label comes from `formatWhenLabelEn` in `notification-service.ts`, for example "Mon, 2 Dec, 4:30 pm".
- ❌ **What's missing:** Templates. WhatsApp only lets a business start a conversation with an approved template.
- ⚠️ **Notes:** The DM copy was written for Instagram threads. It says "Reply in this thread" and uses `**bold**`. Templates must not. Link hosts differ today. The visit page uses `APP_BASE_URL` + `/my-visit?token=`, a video join uses `CONSULTATION_JOIN_BASE_URL` + `?token=`, and a prescription uses `APP_BASE_URL` + `/r/[id]?t=`. A template button URL has a fixed start and one variable at the end.

**Scope Guard:**
- Utility and authentication categories only (WA-3)
- No reason for the visit, diagnosis, medicine, test, or patient name in any template (WA-6)
- Expected files touched: this task file (template register)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N. Sample values are dummy ("Demo Clinic", "Mon, 2 Dec, 4:30 pm").
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — Meta template review. No patient data.

---

## ✅ Task Breakdown

### 1. Draft (Claude)
- [ ] 1.1 Draft the set below in English. Keep the meaning, and only change wording to pass Meta's rules.

| Template | Category | Used for | Body (English draft) | Buttons |
|---|---|---|---|---|
| `visit_booked` | Utility | Booking confirmed | Your visit with [clinic] is booked for [time]. Use the button below to see your visit details. | URL: View visit |
| `visit_booked_prep` | Utility | Booking confirmed, when the clinic asks for a pre-visit form (the public booking SMS adds a "Prep" link today) | Your visit with [clinic] is booked for [time]. Fill in the short form before your visit so the doctor is ready. | URL: Fill the form |
| `visit_reminder` | Utility | 24 hours before | Reminder: your visit with [clinic] is on [time]. Tap Confirm if you are coming. | Quick reply: Confirm · URL: View visit |
| `visit_checkin` | Utility | 30, 15, and 5 minutes before | Your visit with [clinic] is at [time]. Open the waiting room now so you are ready when the doctor starts. | URL: Open waiting room |
| `visit_starting` | Utility | Starting now | Your visit with [clinic] is starting now. Open the waiting room to join. | URL: Join now |
| `rx_ready_link` | Utility | Prescription, link mode | Your prescription from [clinic] is ready. Use the button below to view or download it. | URL: View prescription |
| `rx_ready_pdf` | Utility | Prescription, PDF mode (WA-7, after counsel) | Header: the PDF. Body: Your prescription from [clinic] is attached. Keep it for your pharmacy and your next visit. | — |
| `login_code` | Authentication | Video-replay code | Meta's fixed authentication text | Copy code |

- [ ] 1.2 Footer on every utility template: "Visit updates by Axolem. Reply STOP to stop." (under 60 characters, no variables). Owner set the brand name to Axolem on 29 Nov 2026.
- [ ] 1.3 Hindi and Punjabi versions, in the tone of the existing `hi` and `pa` copy in `dm-copy.ts`. Punjabi follows the existing copy's script.
- [ ] 1.4 Button URLs: the fixed part is the production app host. The variable carries the rest of the path and the token.
  - [ ] 1.4.1 Confirm the production values of `APP_BASE_URL` and `CONSULTATION_JOIN_BASE_URL` in Render. If they are different hosts, note that `visit_checkin` and `visit_starting` need either one template per host or one host for both links. `wam-11` makes that choice.
  - [ ] 1.4.2 On the test number, check that a button variable holding a path and a query opens correctly on Android and iPhone. If it does not, record that. `wam-11` then adds a short link path on our domain.

### 2. Owner review
- [ ] 2.1 The owner approves the wording in all three languages

### 3. Submit and record
- [ ] 3.1 WhatsApp Manager → Message templates → create each one, with dummy sample values
- [ ] 3.2 Record each template's name, language, category, and status in Notes, with the date
- [ ] 3.3 If Meta rejects a template or moves it to marketing, record the reason, reword it, and resubmit. Never accept a marketing category for these.

---

## ✅ Acceptance & Verification Criteria

- [ ] All 8 templates are submitted in English and Hindi. Punjabi may follow, but must be done before `wam-16`.
- [ ] Each one's status is in the register
- [ ] No template carries patient data beyond clinic and time

---

## 📝 Notes

**1 Dec 2026.** The rows below were created on Meta's Test Messaging Account. The Axolem account showed 0 templates. Approvals on the test account do not apply to the Axolem number. Create the same templates again while the account switch says Axolem.

**Template register**

| Template | Language | Category | Status | Date |
|---|---|---|---|---|
| `visit_booked` | en | Utility | In review. Footer says Axolem. Button `https://axolem.com/{{1}}`. | 29 Nov 2026 |
| `visit_booked` | hi | Utility | In review. | 30 Nov 2026 |
| `visit_booked_prep` | en, hi | Utility | In review. | 30 Nov 2026 |
| `visit_reminder` | en, hi | Utility | In review. | 30 Nov 2026 |
| `visit_checkin` | en, hi | Utility | In review. | 30 Nov 2026 |
| `visit_starting` | en, hi | Utility | In review. | 30 Nov 2026 |
| `rx_ready_pdf` | en, hi | Utility | In review. Header is the dummy PDF. The owner accepted the file on 30 Nov 2026. The app still will not send it until Meta approves this template and the owner turns the mode on. | 30 Nov 2026 |
| `rx_ready_link` | — | Utility | Skipped. Owner chose the file on 30 Nov 2026. Submit this only if Meta rejects the PDF. | |
| `login_code` | en | Authentication | **Blocked by Meta, 2 Dec 2026.** WhatsApp Manager and the Graph API both refuse to create it: code 10, subcode 2388185, "does not have permission to create message template". Utility templates on the same account work. The account review is APPROVED and the health check is clear. The number is at TIER_250 with no sends yet. Unconfirmed reports link this block to a missing payment method or to new accounts with no sending history. The payment cause is not ruled out. The account has ₹100 of prepaid funds, topped up by UPI on 29 Nov, but its summary says "No payment method found". On 2 Dec 2026 the owner tried an ICICI credit card and an HDFC debit card, in both INR and USD. Meta refused both ("India credit cards are currently not supported"). UPI on this messaging account only tops up the prepaid balance and does not save as a method. For an Indian messaging account, prepaid funds look like the only billing Meta offers, so this setup is already as complete as it can be. **Parked.** Retry `login_code` after visit messages have built some sending history. Replay codes stay on Twilio SMS. Replay codes stay on Twilio SMS until it clears. Payload to resubmit: `en`, copy-code button, security recommendation, 5-minute expiry, `message_send_ttl_seconds` 300. | |

On 2 Dec 2026 the Graph API listed all 13 utility templates as APPROVED. The rows above still say "In review" because they were written on 30 Nov. `visit_checkin_hindi` and `visit_booked_hindi` also carry an `en` language entry. The owner should confirm whether that entry was meant to exist.

Button host for every URL is `https://axolem.com/{{1}}`. The variable is the path and query, for example `my-visit?token=demo`. Owner set the brand to Axolem on 29 Nov 2026. `https://axolem.com/my-visit` already answers. Local `APP_BASE_URL` is the Tailscale dev host and must not be saved into a template. The number's verified name on 29 Nov 2026 was `kivshop`. The owner says the chat header change was done on 30 Nov 2026.

---

## 🔗 Related Tasks

- [`wam-04`](../../p1-send/Tasks/task-wam-04-template-sender.md) — sends these by name
- [`wam-11`](../../p2-visits/Tasks/task-wam-11-previsit-on-whatsapp.md), [`wam-13`](../../p2-visits/Tasks/task-wam-13-booking-confirmation.md), [`wam-14`](../../p2-visits/Tasks/task-wam-14-prescription-on-whatsapp.md) — use them

---

**Last Updated:** 2026-11-30
