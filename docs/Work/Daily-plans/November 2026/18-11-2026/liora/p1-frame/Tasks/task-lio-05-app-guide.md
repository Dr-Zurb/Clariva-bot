# Task lio-05: The app guide

## 📋 Task Overview

A written guide to every dashboard page and every setting: what it is, where it is, and what its terms mean. Liora answers questions about the app only from this guide. Without it she would invent settings.

This is mostly writing. Every label has to match what the doctor sees on screen today.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 10 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Create new** — the guide, its test, and one line in the doc drift guard

**Current State:**
- ✅ **What exists:** The page list from `lio-01`. Thirty-one dashboard pages, fourteen of them under Settings: Account, Billing, Front desk, Integrations, Payments, and Practice setup with its nine pages (practice info, availability, booking rules, branding, OPD mode, patient flow, services catalog, bot messages, and the overview). Each page has its own labels and helper text.
- ❌ **What's missing:** The guide.
- ⚠️ **Notes:** Write from the running app and the code, not from memory or old plans. Some pages exist but are not part of what Halo Aid offers today: the Inbox, Bot messages, and anything about recordings or AI notes. The guide says so plainly. The owner confirms that list.

**Scope Guard:**
- Expected files touched: a new guide folder under `backend/src/services/liora/`, its test, and `AI_AGENT_RULES.md`
- No change to any page or label. If a label is confusing, note it for the owner. Do not fix it here

**Reference Documentation:**
- [AI_AGENT_RULES.md](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No. The guide has no patient data and no example names
- [ ] **External API or AI call?** N — the guide is sent later, by `lio-06`
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Coverage
- [ ] 1.1 One entry for every page on the page list. Each entry gives its name, what it is for, and how to reach it
- [ ] 1.2 Every setting on every Settings page: the label as the doctor sees it, what it changes, and where it is
- [ ] 1.3 The terms a doctor meets: OPD mode, slot, queue, walk-in, follow-up, letterhead, public page, booking link, the card columns on Social, and others found while walking
- [ ] 1.4 Pages that are not offered today say so, as the owner confirms

### 2. Shape
- [ ] 2.1 Plain sentences a doctor reads in a few seconds
- [ ] 2.2 Each entry names its page key, so the link Liora returns can be checked
- [ ] 2.3 The part for any one page, plus a short index of all pages, stays within the size `lio-06` sends with each ask
- [ ] 2.4 No prices, plans, or promises. Billing entries point to the Billing page

### 3. Accuracy
- [ ] 3.1 Walk every page with the test doctor and match each label to the screen
- [ ] 3.2 A test checks that every page key in the guide is on the server's page list, and that every page on the list has an entry

### 4. Keeping it true
- [ ] 4.1 Add one line to the doc drift guard in `AI_AGENT_RULES.md`: a change to a page, a setting, or a label updates the guide in the same change

### 5. Owner review
- [ ] 5.1 The owner reads the guide before `lio-09`. Record the date here

---

## 📁 Files to Create/Update

- ❌ `backend/src/services/liora/guide/` — the guide
- ❌ The guide coverage test
- ⚠️ `docs/Reference/engineering/development/AI_AGENT_RULES.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The guide is what the doctor sees, not how the code works. No table names, routes, or flags.
- No clinical advice. The guide describes the app.
- No patient data, including made-up names.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every page and setting has an entry that matches the screen
- [ ] The coverage test passes, and fails when a page is missing
- [ ] The owner has read it

---

## 🔗 Related Tasks

- [`task-lio-01-the-panel.md`](./task-lio-01-the-panel.md) — the page list
- [`task-lio-06-app-help-skill.md`](./task-lio-06-app-help-skill.md) — the skill that reads this guide

---

**Last Updated:** 2026-11-18
**Pattern:** None yet. This is the first guide.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
