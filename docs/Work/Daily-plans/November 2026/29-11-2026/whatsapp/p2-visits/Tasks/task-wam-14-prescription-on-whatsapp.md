# Task wam-14: Prescription on WhatsApp

## 📋 Task Overview

When the doctor sends a prescription, an opted-in patient also gets it on WhatsApp. Link mode (default): `rx_ready_link` with a button to the patient prescription page. PDF mode (after counsel): `rx_ready_pdf` with the PDF attached. Email keeps the PDF as today.

**Program / Phase:** whatsapp · Phase 2 (visits)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-6, WA-7, WA-12
**Batch:** [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md) — WV-4, WV-5
**Execution order:** [`EXECUTION-ORDER-p2-whatsapp-visits.md`](./EXECUTION-ORDER-p2-whatsapp-visits.md)
**Estimated Time:** 5 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the prescription send. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `prescription-controller.ts` (~L372) calls `sendPrescriptionToPatient` (`notification-service.ts` ~L531). It builds the PDF (`generatePrescriptionPdf`: storage path, signed URL, bytes). It mints a share link (`mintRxToken`, `buildShareUrl`) that lives `PRESCRIPTION_SHARE_LINK_TTL_SECONDS`, 24 hours (~L433). It emails the PDF and link. Instagram is off.
  - `sendPrescriptionReadyToPatient` (~L1805) is a fan-out "ready" ping. **It has no caller.** The "post-prescription worker" its comment names is not wired.
  - `frontend/app/r/[id]/page.tsx`: the patient prescription page. Its token is checked against the id. An expired link shows "Link expired — request a new one".
  - Templates `rx_ready_link` and `rx_ready_pdf` from `wam-03`.
- ❌ **What's missing:** WhatsApp on the send, the mode switch, and a decided link life.
- ⚠️ **Notes:** Send one WhatsApp message per prescription, not two. Either the send path sends it, or the ready ping is wired and sends it. Pick one and remove the other's WhatsApp path.

**Scope Guard:**
- Expected files touched: `notification-service.ts`, `config/env.ts`, `.env.example`, tests, `CONTRACTS.md` if the send response changes
- The prescription content, PDF layout, and email are not changed
- The `/r/[id]` page changes only if the "request a new one" path fails for a WhatsApp patient

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — in link mode, a tokened link. In PDF mode, the whole prescription (PHI).
- [ ] **Any PHI in logs?** No. Never log the link, the signed URL, or the file name.
- [ ] **External API or AI call?** Y — Meta. PDF mode sends PHI to Meta and is off until WA-12 clears.
- [ ] **Retention / deletion impact?** Y — in PDF mode, the PDF stays on the patient's phone and Meta's servers. Say so in the privacy policy before PDF mode goes on.

---

## ✅ Task Breakdown

### 1. Mode switch
- [ ] 1.1 A validated config value, `link` or `pdf`, defaulting to `link` (WV-4)
- [ ] 1.2 `pdf` refuses to take effect unless a second config value records that counsel's read is in. That value is set by the owner only, and only in Render.

### 2. Link mode
- [ ] 2.1 `rx_ready_link` with clinic only, and the share link in the button
- [ ] 2.2 Link life: the owner's WV-5 decision, as its own config value for WhatsApp links. Record the decision in Notes.
- [ ] 2.3 Check that "request a new one" on an expired link works for a WhatsApp-only patient. If it can only send by email or SMS, note it as a residual.

### 3. PDF mode
- [ ] 3.1 `rx_ready_pdf` with the PDF as the header document, from a short-lived signed URL that Meta fetches
- [ ] 3.2 The file name holds the clinic and the date, never the patient's name
- [ ] 3.3 If the document send is rejected, send `rx_ready_link` instead and record both

### 4. One message
- [ ] 4.1 Exactly one WhatsApp message per prescription send. A re-send by the doctor sends again, by design.

### 5. Verification
- [ ] 5.1 Unit tests: link mode; PDF mode blocked without the counsel flag; PDF mode with it; document failure falls back to link; one message per send; no link in logs
- [ ] 5.2 On the test number: link mode end to end, opening and downloading the PDF on Android and iPhone. PDF mode in a test environment only.
- [ ] 5.3 Backend type-check and lint for the touched files

---

## ✅ Acceptance & Verification Criteria

- [ ] Opted-in patients get their prescription on WhatsApp
- [ ] PDF mode cannot go on in production by accident
- [ ] Email is unchanged

---

## 📝 Notes

---

**Last Updated:** 2026-11-29
