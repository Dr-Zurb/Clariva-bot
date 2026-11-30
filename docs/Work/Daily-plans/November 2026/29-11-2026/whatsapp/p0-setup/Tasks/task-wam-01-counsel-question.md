# Task wam-01: The WhatsApp question for counsel

## 📋 Task Overview

Add a WhatsApp question to the L10 counsel packet and send it. WA-12 keeps real patients off WhatsApp until a written answer is recorded.

**Program / Phase:** whatsapp · Phase 0 (setup)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-7, WA-12
**Batch:** [`plan-p0-whatsapp-setup-batch.md`](../plan-p0-whatsapp-setup-batch.md)
**Execution order:** [`EXECUTION-ORDER-p0-whatsapp-setup.md`](./EXECUTION-ORDER-p0-whatsapp-setup.md)
**Estimated Time:** 30 minutes of owner time
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Docs only** — `tracks.md`

**Current State:**
- ✅ **What exists:** `tracks.md` L10 has a draft for the attorney, status `NEXT`, not yet sent. Point 7 asks about Meta's Developer Policies §5 healthcare clause for Instagram. Meta answered part (a) on 22 Oct 2026 by refusing messaging (5.7.5).
- ❌ **What's missing:** Any question about WhatsApp.
- ⚠️ **Notes:** WhatsApp is governed by the WhatsApp Business Messaging Policy and Business Terms, not Developer Policies §5. Its clause reads: "Don't use WhatsApp for telemedicine or to send or request any health related information, if applicable regulations prohibit distribution of such information to systems that do not meet heightened requirements." The Business Terms also say WhatsApp makes no promise of meeting healthcare confidentiality needs.

**Scope Guard:**
- Briefing points only. Counsel writes any legal wording.
- Expected files touched: `docs/Work/Business/tracks.md`

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N (an email to counsel)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Add point 8 to the L10 draft
- [ ] 1.1 Claude adds a point 8 to the L10 draft in `tracks.md`, in the same briefing style. It asks counsel to advise in writing on:
  - [ ] 1.1.1 Whether sending appointment reminders, check-in links, booking confirmations, and prescription-ready notices from one Halo Aid WhatsApp number to patients who opted in fits the WhatsApp Business Messaging Policy health clause in India
  - [ ] 1.1.2 Whether the prescription PDF itself may be sent in the chat, given the Telemedicine Practice Guidelines 2020 allow "email or any messaging platform"
  - [ ] 1.1.3 Under the DPDP Act: who is the data fiduciary (the clinic or Halo Aid), whether Meta is a processor, and what the patient's consent text and our privacy notice must say
  - [ ] 1.1.4 Whether one Halo Aid number sending for many clinics raises any issue
- [ ] 1.2 Link the WhatsApp policy and terms pages and this program's product plan

### 2. Send and record
- [ ] 2.1 The owner reviews and sends L10 with point 8
- [ ] 2.2 Record the date sent under L10
- [ ] 2.3 When the answer comes, paste a short summary under L10, with the date. Then update WA-12's status in the product plan.

---

## ✅ Acceptance & Verification Criteria

- [ ] Point 8 is in the L10 draft
- [ ] The send date is recorded
- [ ] Nobody treats "sent" as "answered". WA-12 stays in force until the answer is recorded.

---

## 🔗 Related Tasks

- [`wam-14`](../../p2-visits/Tasks/task-wam-14-prescription-on-whatsapp.md) — PDF mode waits on this answer
- [`wam-16`](../../p2-visits/Tasks/task-wam-16-phase-2-gate.md) — go-live with real patients waits on this answer

---

**Last Updated:** 2026-11-29
