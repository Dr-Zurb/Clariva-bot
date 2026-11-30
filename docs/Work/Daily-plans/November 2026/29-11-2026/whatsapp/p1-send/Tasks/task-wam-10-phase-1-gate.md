# Task wam-10: Phase 1 gate

## 📋 Task Overview

Walk every Phase 1 acceptance item on the deployed backend, with dummy patients and team phones on Meta's test number. Record what passed, what did not, and the residuals.

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md)
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 3 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `wam-04`…`wam-09` merged. Migrations applied by the owner. The webhook callback is set (`wam-02` step 6).
- ❌ **What's missing:** The walk.

**Scope Guard:**
- Dummy patients and team phones only (WA-12). Render stays on the test number.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Dummy data only
- [ ] **Any PHI in logs?** Check Render logs during the walk: no number, no text, no link
- [ ] **External API or AI call?** Y — Meta, test number

---

## ✅ Task Breakdown

### 1. Set up
- [ ] 1.1 A test doctor and two dummy patients. Each uses a registered team phone.
- [ ] 1.2 One booked with WhatsApp ticked, one unticked. Both have an email.
- [ ] 1.3 Visits booked about 24 hours ahead, so the ladder's 24h stage fires during the walk

### 2. Walk the batch plan's acceptance gate
- [ ] 2.1 Each item in [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md), in order
- [ ] 2.2 For each: what you did, what happened, pass or fail
- [ ] 2.3 Render logs during the walk hold no number, text, or link

### 3. Record
- [ ] 3.1 Results in Notes, with the date
- [ ] 3.2 Update the batch plan's status line and the program README
- [ ] 3.3 Residuals stated plainly: for example, SMS fallback was proven in tests only, because SMS is not configured

---

## ✅ Acceptance & Verification Criteria

- [ ] Every gate item has a recorded result
- [ ] Failures are fixed or turned into tasks before Phase 2 starts

---

## 📝 Notes

---

**Last Updated:** 2026-11-29
