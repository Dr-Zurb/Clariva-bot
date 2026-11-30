# Task wam-12: Confirm and change from the reminder

## 📋 Task Overview

When a patient taps **Confirm** on the 24h reminder, record that they confirmed, thank them, and show "Confirmed by patient" to the doctor and desk. Make "View visit" useful for changing the visit: the visit page shows the clinic's contact, and a self-serve change only if it already works without new auth.

**Program / Phase:** whatsapp · Phase 2 (visits)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-11
**Batch:** [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md) — WV-2, WV-3
**Execution order:** [`EXECUTION-ORDER-p2-whatsapp-visits.md`](./EXECUTION-ORDER-p2-whatsapp-visits.md)
**Estimated Time:** 5 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **New feature** — a migration, the webhook's button handling, a desk and doctor label, a visit page line

**Current State:**
- ✅ **What exists:**
  - The webhook acknowledges button taps only (`wam-08` §3.6).
  - Meta's button event carries the id of the message the button was on. The message record (`wam-07`) maps that id to the appointment.
  - Appointment status is `pending` or `confirmed` for booking state. That is not attendance.
  - Desk cancel and reschedule: `POST /api/v1/appointments/:id/desk-cancel` and `desk-reschedule`.
  - The visit page `frontend/app/my-visit/page.tsx` renders `components/opd/PatientVisitSession`.
  - The booking page has a change mode (`for=change`), entered from a conversation token (`c`) on slug pages (`frontend/app/book/page.tsx` ~L110, ~L200). Nothing shows it works from a visit token.
  - Doctor letterhead settings can hold an optional clinic phone line (migration `214`).
- ❌ **What's missing:** Somewhere to keep the patient's confirmation, the tap handling, the label, and a change path on the visit page.

**Scope Guard:**
- Expected files touched: one migration and its unit test, the webhook's inbound service, an appointment service function, the desk day view and the doctor's day list (label only), `PatientVisitSession` (contact line), `CONTRACTS.md`, `DB_SCHEMA.md`
- No new patient auth. No new reschedule flow if the existing one does not fit (WV-3).

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a confirmation time on an appointment
  - [ ] **RLS verified?** Y — follows appointment access. Written by the server only.
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — the thanks reply goes through Meta (free inside the 24-hour window)
- [ ] **Retention / deletion impact?** Y — goes with the appointment

---

## ✅ Task Breakdown

### 1. Migration
- [ ] 1.1 Read the appointment migrations and the migration rules first
- [ ] 1.2 Store when the patient confirmed attendance, and by which channel. Cleared when the visit is cancelled or moved.
- [ ] 1.3 Rollback note and migration unit test

### 2. Tap handling
- [ ] 2.1 A Confirm tap finds the appointment through the message record, never from anything the patient typed
- [ ] 2.2 It records the confirmation once. A second tap changes nothing, and gets the same thanks.
- [ ] 2.3 The thanks reply, proposed: "Thanks, you're confirmed for [time] with [clinic]." Owner approves.
- [ ] 2.4 A tap on a cancelled or past visit gets: "This visit has changed. Use View visit for the latest." No record changes.

### 3. Clear on change
- [ ] 3.1 Desk cancel and desk reschedule clear it. Any patient-side cancel or reschedule path does too.

### 4. Doctor and desk
- [ ] 4.1 A "Confirmed by patient" label on the desk's day view and the doctor's day list. Text label plus icon, not colour alone.

### 5. Visit page
- [ ] 5.1 The visit page shows "To change this visit, contact [clinic]" with the clinic phone from letterhead settings when set
- [ ] 5.2 Check whether the booking page's change mode can open from a visit token without new auth. If yes, add a "Change visit" link. If no, record it in the capture inbox as a follow-up, and stop.

### 6. Verification
- [ ] 6.1 Unit tests: tap → confirmed; double tap; tap on a cancelled visit; cancel and reschedule clear it
- [ ] 6.2 Browser, on the test number: tap Confirm on a dummy reminder. The label appears on desk and doctor views within a minute. Then desk-reschedule and the label goes. Check the visit page at phone width.
- [ ] 6.3 Backend and frontend type-check and lint for touched files
- [ ] 6.4 The owner applies the migration. Record the date in Notes.

---

## ✅ Acceptance & Verification Criteria

- [ ] Confirm works end to end and is cleared by changes
- [ ] The doctor and desk can see it
- [ ] The visit page always tells the patient how to change the visit

---

## 📝 Notes

---

**Last Updated:** 2026-11-29
