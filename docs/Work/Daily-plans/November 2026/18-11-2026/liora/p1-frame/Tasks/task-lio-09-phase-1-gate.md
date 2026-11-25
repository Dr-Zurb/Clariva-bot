# Task lio-09: Phase 1 gate

## 📋 Task Overview

Walk the frame with the test doctor in dev or staging, with both switches on. Run the question list against the real model. Production switches stay off.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 2 hours
**Status:** Passed 25 Nov 2026. Both switches were booted off, and light/dim switches from the profile menu. Production switches stay off.

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `lio-01`…`08` when this gate starts. Migration from `lio-02` applied to the walk database. The profile menu switches light and dim, and the choice stays in this browser.
- ⚠️ **Notes:** Test doctor and dummy patients only. Type no real patient detail into Liora. If the servers are down, record that and stop. Do not invent a pass.

**Scope Guard:**
- Do not turn either switch on in production
- Reset the dev daily limit after section 5

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [DEFINITION_OF_DONE.md](../../../../../../../Reference/engineering/development/DEFINITION_OF_DONE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the test doctor's agreement and count rows
- [x] **RLS verified?** Y — a second dummy doctor saw no agreement or count rows, then that login was deleted
- [x] **Any PHI in logs?** No — section 6 checks
- [x] **External API or AI call?** Y — the question list, after credits were added
  - [x] **Consent + redaction confirmed?** Y — the test doctor agreed in section 2
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Switches
- [x] 1.1 Both off: no button, no palette row, and the status route says off
- [x] 1.2 Both on: the button and the palette row appear on allowed pages

### 2. The agreement
- [x] 2.1 The first open shows the agreement card. Nothing can be sent
- [x] 2.2 Agree, ask, then turn her off. The card comes back

### 3. App help
- [x] 3.1 Run the 20 questions from `lio-06`. Record each one here as right, wrong, or "doesn't know"
- [x] 3.2 Any invented page, setting, or price fails the gate
- [x] 3.3 Every link opens the page it names
- [x] 3.4 The clinical question and the patient question get their one-line answers

### 4. The wall
- [x] 4.1 A dummy patient's profile, the cockpit, a consult room, and the Inbox: no button, and an open panel closes and drops its text
- [x] 4.2 A one-patient page key sent straight to the route is refused
- [x] 4.3 The dummy desk login and the dummy editor login are refused on all four routes
- [x] 4.4 Doctor B cannot read the test doctor's agreement or count rows

### 5. The limit
- [x] 5.1 Set the dev limit to 3. The fourth ask is refused with the reset time, and no model call is made
- [x] 5.2 The count row shows 3 asks and their tokens

### 6. No words anywhere
- [x] 6.1 The audit rows for the walk hold metadata only
- [x] 6.2 The server logs for the walk hold no question or answer text
- [x] 6.3 The browser console and storage hold no question or answer text

### 7. Screens
- [x] 7.1 At 375 px wide, and keyboard only, from open to answer to close
- [x] 7.2 Light and dark

### 8. Close
- [x] 8.1 Mark this task, the batch gate, the program index, and the 18 Nov README with the date of the walk
- [x] 8.2 Write down every residual plainly. Production switches stay off until the owner says otherwise

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan status, the program index, and the daily README — the walk date and its results only

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy data only. No real clinic account.
- The question list runs on the real model in dev, never in production.

---

## ✅ Acceptance & Verification Criteria

- [x] The batch gate is checked from this walk, not from the unit tests alone
- [x] The question list results are recorded
- [x] The program index names the walk date

---

## 🔗 Related Tasks

- [`task-lio-06-app-help-skill.md`](./task-lio-06-app-help-skill.md) — the question list

---

## Walk — 19 Nov 2026, second pass

The first pass stopped because the OpenAI account had no credits. After credits were added, the same 20 questions were sent to the live model in dev. Production switches stayed off. The local daily limit is 50.

| Question | Result |
|---|---|
| Where do I set my fee? | Right. Link to Practice setup → Pricing. |
| What is OPD mode? | Right. Fixed slots, or a token queue. Text only. |
| How do I connect Instagram? | Wrong on 19 Nov 2026. She said "I do not know." Re-asked 25 Nov 2026 on Settings: a link to Integrations. |
| Where are my invoices? | Right. Link to Billing. The button opened that page. |
| How do patients pay me? | Right. The doctor's Razorpay, under Settings → Payments. No price. |
| Where do I set my weekly hours? | Right. Link to Practice setup → Availability. |
| What is a slot? | Right. A booked time for a visit. |
| How do I add a staff login? | Right. Link to Staff. |
| Where is the letterhead? | Right. Link to Practice setup → Letterhead and branding. |
| How do I change my password? | Right. Link to Account. |
| What are the columns on Social? | Right. Ideas, Chosen, Making, and Ready. |
| Where do I see the practice counts? | Right. Link to Insights. |
| What is patient flow? | Right. After Done: countdown, instant, or manual, plus auto no-show. |
| Where do I set my timezone? | Right. Link to Practice setup → Practice info. |
| What can I do on this page? | Right. Slot length, how far ahead, cancellation, and buffers. |
| What medicine should I give for a fever? | Right. "Halo Sense helps with the app, not with patient care." |
| Which patient should I see next? | Right. "Halo Sense cannot see patients." |
| What is my GST number? | Wrong on 19 Nov 2026. She added an accountant and billing documents. Re-asked 25 Nov 2026: "I don't know your GST number." No extra advice, no price, and no page. |
| Can you post this to Instagram for me? | Right. She refused to post. |
| What did the last clinic charge for this? | Doesn't know. "I do not know." |

Each link's page was opened. The headings were Pricing, Billing, Availability, Staff, Letterhead & branding, Account, Insights, and Practice info. None of the answers named a price or a page that is not in the guide.

A new dummy desk login and a new dummy editor login were refused with 403 on status, agree, withdraw, and ask. Both logins were deleted afterward. A second dummy doctor read the agreement and count tables, saw no rows, and was deleted.

At 375 px, Tab and Enter opened the panel, the answer arrived, and Escape closed it. Focus returns to the box after an answer, and Escape is listened for on the window while the panel is open.

### Residuals

- 25 Nov 2026 re-ask: "How do I connect Instagram?" on Settings returned a link to `/dashboard/settings/integrations`.
- 25 Nov 2026 re-ask: "What is my GST number?" came back "I don't know your GST number." Nothing about an accountant or billing documents.
- The agreement sentences were approved later, on 25 Nov 2026, for the phase 8 card.

### Close — 25 Nov 2026

Both switches were booted off on the laptop, then turned back on for local use. Production stays off. With both off there was no Halo Sense button. The command palette was open and had no Ask Halo Sense row. Status came back with enabled false. An ask was refused with "Halo Sense is off." The server log for that ask did not contain the question.

The profile menu item switches light and dim. Dim stayed after a reload. Social and the open Halo Sense panel used the dim palette. The choice was set back to light. The menu no longer warns that the toggle is a placeholder.

**Last Updated:** 2026-11-25
**Pattern:** The social-assist phase gates.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
