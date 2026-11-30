# Task wam-16: Phase 2 gate and go-live

## 📋 Task Overview

Walk the Phase 2 gate on the test number with dummy patients. Then, only when counsel's read is recorded and the owner says go, move Render to the real number and watch the first real days.

**Program / Phase:** whatsapp · Phase 2 (visits)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-12
**Batch:** [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p2-whatsapp-visits.md`](./EXECUTION-ORDER-p2-whatsapp-visits.md)
**Estimated Time:** 3 hours, plus watching the first days
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Verification and go-live** — Render env, docs

**Current State:**
- ✅ **What exists:** `wam-11`…`wam-15` merged. Migrations applied. Phase 1 gate passed (`wam-10`).
- ❌ **What's missing:** The walk, counsel's read, and the owner's go.

**Scope Guard:**
- No real patient gets WhatsApp before part 3 below

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Dummy data in part 1. Real patients only after part 3.
- [ ] **Any PHI in logs?** Check Render logs in parts 1 and 4
- [ ] **External API or AI call?** Y — Meta

---

## ✅ Task Breakdown

### 1. Walk (test number)
- [ ] 1.1 Each item in [`plan-p2-whatsapp-visits-batch.md`](../plan-p2-whatsapp-visits-batch.md)'s gate, in order, with what you did, what happened, and pass or fail
- [ ] 1.2 Hindi and Punjabi dummy conversations get their own templates
- [ ] 1.3 Render logs hold no number, text, link, or file name

### 2. Before go-live
- [ ] 2.1 Counsel's read is recorded under L10 (`wam-01`). If it limits anything (PDF mode, wording, consent text), change that first.
- [ ] 2.2 All templates approved in the real account, in all three languages
- [ ] 2.3 COMPLIANCE.md "Platform Dependencies" names WhatsApp: what is sent, to whom, and why. The privacy policy matches (`wam-06`).
- [ ] 2.4 The repricing note's WhatsApp section (added 29 Nov 2026) is still right. Check it against the message record's real counts from part 1, and the WA-8 cost of about ₹150–400 per doctor a month.

### 3. Go-live (owner)
- [ ] 3.1 The owner says go. Record the date.
- [ ] 3.2 Move `WHATSAPP_CLOUD_PHONE_NUMBER_ID` in Render to the real number. Check the kill switch works.
- [ ] 3.3 Start with one founder-known clinic
- [ ] 3.4 Only now, the pricing page and the plan copy say *"Reminders and prescriptions on WhatsApp, included"*, with the fair-use line (WA-16). Never before go-live. The pricing page is `frontend/app/pricing/page.tsx`. The plan sheet it shows must match the accepted repricing note.

### 4. First days
- [ ] 4.1 Each day for a week: delivered and failed counts from the message record, the number's quality rating, and any template paused (from `wam-08`'s warn logs)
- [ ] 4.2 Any quality drop or template pause: kill switch, then find the cause

### 5. Record
- [ ] 5.1 Results in Notes, with dates
- [ ] 5.2 Update the batch plan, the program README, and the product plan's status
- [ ] 5.3 Residuals stated plainly: for example, sends left on SMS and email (`wam-09` §3.3), SMS fallback off until DLT, a self-serve change if `wam-12` deferred it

---

## ✅ Acceptance & Verification Criteria

- [ ] The gate walk is recorded
- [ ] Go-live happened only after counsel's read and the owner's word
- [ ] A week of first-day numbers is recorded

---

## 📝 Notes

---

**Last Updated:** 2026-11-29
