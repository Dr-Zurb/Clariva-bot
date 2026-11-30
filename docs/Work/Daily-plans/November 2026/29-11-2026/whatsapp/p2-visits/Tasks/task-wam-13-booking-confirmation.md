# Task wam-13: Booking confirmation on WhatsApp

## 📋 Task Overview

Send the booking confirmation on WhatsApp for public-page and desk bookings. Use `visit_booked_prep` when the clinic asks for the pre-visit form, and `visit_booked` otherwise.

**Program / Phase:** whatsapp · Phase 2 (visits)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-4, WA-6
**Batch:** [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md)
**Execution order:** [`EXECUTION-ORDER-p2-whatsapp-visits.md`](./EXECUTION-ORDER-p2-whatsapp-visits.md)
**Estimated Time:** 3 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the two booking confirmations. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `backend/src/services/public-clinic-booking-sms.ts`: one SMS after a public booking, "[practice]: your visit is [when]. Prep: [form link]" (`buildHistoryFormUrl`). A second call does not send again. It goes straight to `sendSms`, outside the fan-out. Test: `public-clinic-booking-sms.test.ts`.
  - `sendDeskBookingConfirmationToPatient` in `notification-service.ts` (~L2802) uses the fan-out. Test: `notification-service-desk-booking.test.ts`.
  - Templates `visit_booked` and `visit_booked_prep` from `wam-03`.
- ❌ **What's missing:** WhatsApp for either.

**Scope Guard:**
- Expected files touched: `public-clinic-booking-sms.ts` (or its replacement inside the fan-out), `notification-service.ts` (desk function), their tests
- The "send once" rule stays

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — clinic, time, and a form or visit link to Meta
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — Meta

---

## ✅ Task Breakdown

### 1. Public booking
- [ ] 1.1 Route it through the fan-out, so WA-4, the opt-in, and the message record apply
- [ ] 1.2 With a form link: `visit_booked_prep`, button to the form. Without: `visit_booked`, button to the visit page.
- [ ] 1.3 The "send once" rule still holds across all channels

### 2. Desk booking
- [ ] 2.1 The same templates through the existing fan-out call

### 3. Verification
- [ ] 3.1 Unit tests: each template choice; send once; no opt-in falls back as WA-4
- [ ] 3.2 On the test number: a public booking and a desk booking each confirm on WhatsApp, and the buttons open the right page
- [ ] 3.3 Backend type-check and lint for the touched files

---

## ✅ Acceptance & Verification Criteria

- [ ] Both booking paths confirm on WhatsApp for opted-in patients
- [ ] Nobody gets two confirmations for one booking

---

## 📝 Notes

---

**Last Updated:** 2026-11-29
