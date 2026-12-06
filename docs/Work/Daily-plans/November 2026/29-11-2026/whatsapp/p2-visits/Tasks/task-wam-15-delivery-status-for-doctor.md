# Task wam-15: Delivery status for the doctor

## 📋 Task Overview

Show the doctor what reached the patient for a visit: each message's moment, channel, and status. Show "Not on WhatsApp" when the patient never opted in. The doctor can then call a patient whose reminder failed.

**Program / Phase:** whatsapp · Phase 2 (visits)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-9
**Batch:** [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md) — WV-6
**Execution order:** [`EXECUTION-ORDER-p2-whatsapp-visits.md`](./EXECUTION-ORDER-p2-whatsapp-visits.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **New feature** — a read API and a small UI block

**Current State:**
- ✅ **What exists:** The message record and its doctor-scoped read (`wam-07` §2.3). The opt-in read (`wam-05`). No doctor surface shows any message status today. The frontend does not read the ladder's stamp columns anywhere.
- ❌ **What's missing:** The API and the UI.
- ⚠️ **Notes:** Put the block on the visit surface the doctor already uses for an appointment. Pick the existing one per FRONTEND_ARCHITECTURE. Do not make a new page.

**Scope Guard:**
- Expected files touched: an appointments route, controller, and service function; the frontend API client; one component and its test; `CONTRACTS.md`
- Status only. No message text (WV-6).

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [BRAND.md](../../../../../../../Reference/business/BRAND.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — message metadata for the doctor's own appointment
  - [ ] **RLS verified?** Y — the doctor's own appointments only, with staff as the existing appointment rules allow
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N

---

## ✅ Task Breakdown

### 1. API
- [ ] 1.1 A read of one appointment's messages: moment, channel, status, and times. Validated with Zod. The canonical response shape. Owner and staff access as for the appointment.
- [ ] 1.2 Includes whether the patient is opted in to WhatsApp
- [ ] 1.3 `CONTRACTS.md` entry

### 2. UI
- [ ] 2.1 A compact "Messages" block: one line per moment, for example "Reminder · WhatsApp · Read 6:02 pm", or "Check-in · WhatsApp · Failed → SMS skipped". Failed lines stand out with text, not colour alone.
- [ ] 2.2 "Not on WhatsApp" when not opted in
- [ ] 2.3 Empty, loading, and error states
- [ ] 2.4 Works at narrow width and by keyboard

### 3. Verification
- [ ] 3.1 Backend tests: access rules; shape. Frontend test: each state.
- [ ] 3.2 Browser: the dummy visits from earlier tasks show the right lines, including one failed send (a wrong template name in a test environment)
- [ ] 3.3 Type-check and lint for touched files

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor can see, per visit, what reached the patient
- [ ] No message content is shown or returned

---

## 📝 Notes

- **2026-12-01 — placement fixed.** The first build (`f1602c6d`) put the block above the cockpit in `app/dashboard/appointments/[id]/page.tsx`. The cockpit owns the full page height, so every pane was squeezed, and the server page waited on the messages read. It also showed raw codes (`starting_now · skipped`). The block now lives in the cockpit ribbon as a **Messages** button beside Past visits (`components/patient-profile/PatientMessagesControl.tsx`). The button names failed sends ("· 2 failed"). The popover shows one group per moment with plain labels ("SMS **Failed**", "Email not sent (no email)") and the WhatsApp opt-in state. It loads client-side and has loading, empty, and error-with-retry states. Tests: `PatientMessagesControl.test.tsx`. Not shown for walk-ins without a patient row, the same as the rest of the ribbon.

---

**Last Updated:** 2026-11-29
