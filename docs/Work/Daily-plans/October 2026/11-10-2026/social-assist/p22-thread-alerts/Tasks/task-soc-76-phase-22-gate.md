# Task soc-76: Phase 22 gate

## 📋 Task Overview

Walk the email and the in-app alert with a dummy doctor and a dummy editor whose inbox you control. Confirm one email after 10 minutes unread, none within the next hour, none after a read, and that nothing from the card is in the email.

**Program / Phase:** social-assist · Phase 22 (the other person hears about it)
**Batch:** [`plan-p22-social-assist-thread-alerts-batch.md`](../plan-p22-social-assist-thread-alerts-batch.md)
**Execution order:** [`EXECUTION-ORDER-p22-social-assist-thread-alerts.md`](./EXECUTION-ORDER-p22-social-assist-thread-alerts.md)
**Estimated Time:** 1 hour, plus the 10-minute and 1-hour waits
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** Phases 19–21 deliver lines live and store read times.
- ❌ **What's missing:** A walk of the email and the alert.
- ⚠️ **Notes:** Dummy card only. Do not post. Do not write an email address or a password into this file. The Resend key must be set where the walk runs.

**Scope Guard:**
- Do not click Empty bin
- Do not connect Instagram
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy editor, a dummy card, its lines and read rows. No patient record
- [x] **RLS verified?** Y — no change
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** Y — Resend, to a dummy inbox only. Do not post
- [x] **Retention / deletion impact?** Y — clear the dummy card’s handoff after the walk

---

## ✅ Task Breakdown

### 1. Email
- [ ] 1.1 The doctor sends. The editor stays away for 10 minutes. One email arrives within 15 minutes
- [ ] 1.2 The email has no words from the line, no card title, and no name
- [ ] 1.3 A second doctor line 20 minutes later, still unread: no second email within the hour
- [ ] 1.4 The doctor sends again, and the editor reads within 10 minutes: no email
- [ ] 1.5 The editor sends, and the doctor stays away: the doctor gets one email
- [ ] 1.6 Suspend the editor, then the doctor sends: no email. Restore the editor after

### 2. Alert
- [ ] 2.1 The doctor on the board sees that the editor replied, with **Open**, within 2 seconds
- [ ] 2.2 With that card’s sheet open, no alert
- [ ] 2.3 The editor on their card list sees the same for a doctor line

### 3. Logs
- [ ] 3.1 The server logs show counts only. No address and no words

### 4. Close
- [ ] 4.1 Clear the dummy card’s handoff
- [ ] 4.2 Mark this task, the batch gate, and the program index with the date of the walk
- [ ] 4.3 Record the residual: there is no way to turn these emails off yet

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, and the program index — the date of the walk, after it passes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-24…27.
- A failed step stays unchecked. Do not mark the gate from the unit tests alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate is checked only after this walk
- [ ] Nothing was sent to Instagram

---

## 🔗 Related Tasks

- [`task-soc-74-one-email.md`](./task-soc-74-one-email.md)
- [`task-soc-75-in-app-alert.md`](./task-soc-75-in-app-alert.md)

---

**Last Updated:** 2026-11-12
**Pattern:** The phase 18 gate, for email
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
