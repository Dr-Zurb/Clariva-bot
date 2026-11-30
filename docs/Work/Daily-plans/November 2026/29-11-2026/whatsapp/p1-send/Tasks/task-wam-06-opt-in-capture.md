# Task wam-06: Opt-in on the booking page and desk

## 📋 Task Overview

Ask the patient about WhatsApp where they book, and let the desk record it when a patient books in person or by phone. Update the privacy policy to name WhatsApp.

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-5
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the booking page, the desk booking form, and the privacy policy. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `frontend/app/book/page.tsx` has the phone field (~L874) and the general consent box `book-consent` (~L1000). It sends `consentGranted` with the booking.
  - The desk creates patients through `POST /api/v1/patients` (front-desk capability) from `frontend/app/desk/`.
  - The privacy policy source is `docs/Legal/shown/privacy-policy.md`. Its messaging line (~L50) names Meta "through Instagram or Facebook" only. The page is `frontend/app/privacy/page.tsx`. `docs/Legal/README.md` says how shown documents map to pages.
- ❌ **What's missing:** A WhatsApp choice in either form, and WhatsApp in the privacy policy.
- ⚠️ **Notes:** The booking API accepts the choice after `wam-05`.

**Scope Guard:**
- Expected files touched: `frontend/app/book/page.tsx` (and its test), the desk booking component, `frontend/lib` API types, `docs/Legal/shown/privacy-policy.md`, `frontend/app/privacy/page.tsx`
- The general consent box is unchanged

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [BRAND.md](../../../../../../../Reference/business/BRAND.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §C

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the consent choice
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N (owned by `wam-05`)

---

## ✅ Task Breakdown

### 1. Wording (owner approves)
- [ ] 1.1 Booking page, proposed: a separate box, unticked by default: "Send my visit updates and prescription on WhatsApp to this number." Below it, in small text: "From Halo Aid's WhatsApp number for [clinic]. Reply STOP anytime."
- [ ] 1.2 Desk, proposed: "Patient agreed to WhatsApp updates", unticked by default, with a one-line hint for staff to ask first
- [ ] 1.3 The owner approves both. Record the approved text and date in Notes.

### 2. Booking page
- [ ] 2.1 The box appears under the phone field, and only when a phone is entered
- [ ] 2.2 It is sent with the booking. Unticked sends "no", which never blocks the booking.
- [ ] 2.3 Keyboard, focus, and label work. It looks right at phone width.

### 3. Desk
- [ ] 3.1 The same choice on the desk's new-patient or booking form
- [ ] 3.2 A returning patient's current state shows, and can be changed

### 4. Privacy policy
- [ ] 4.1 The messaging line names WhatsApp (Meta): visit updates and prescriptions, only when the patient opts in, and how to stop
- [ ] 4.2 The page matches the source document

### 5. Verification
- [ ] 5.1 Frontend tests for the booking page: the box shows with a phone, and the value is sent
- [ ] 5.2 Browser: book a dummy patient with the box ticked, then unticked. Check the stored state each time (through `wam-05`'s read). Check at phone width.
- [ ] 5.3 Browser: desk books a dummy patient with the choice set
- [ ] 5.4 Frontend type-check and lint for the touched files

---

## ✅ Acceptance & Verification Criteria

- [ ] Nobody is opted in without ticking a box that is unticked by default
- [ ] The privacy policy names WhatsApp
- [ ] The approved wording is recorded

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`wam-05`](./task-wam-05-opt-in-record.md) — the record
- [`wam-01`](../../p0-setup/Tasks/task-wam-01-counsel-question.md) — counsel may revise the wording

---

**Last Updated:** 2026-11-29
