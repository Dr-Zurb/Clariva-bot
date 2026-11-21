# Task soc-42: Cards with you, empty

## 📋 Task Overview

An editor who signs in lands on **Cards with you**. The page says there is nothing there yet. The desk, the doctor’s board, and admin send them back to that page. A suspended editor does not stay signed in to it.

**Program / Phase:** social-assist · Phase 14 (editor login)
**Batch:** [`plan-p14-social-assist-editor-login-batch.md`](../plan-p14-social-assist-editor-login-batch.md)
**Execution order:** [`EXECUTION-ORDER-p14-social-assist-editor-login.md`](./EXECUTION-ORDER-p14-social-assist-editor-login.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-06. A signed-in editor landed on Cards with you. The desk, the board, and admin sent them back.

**Change Type:**
- [x] **Update existing** — a receptionist is already sent to `/desk`

**Current State:**
- ✅ **What exists:** `destinationAfterAuth` sends `app_metadata.role === 'receptionist'` to `/desk`, including when they open `/dashboard`. Middleware tests cover that. `soc-40` is the editor seat.
- ❌ **What's missing:** A home for the editor, and a gate that does not send them to the desk or the board.
- ⚠️ **Notes:** The page lists no cards. Do not mount Review. Do not read `social_card_turns`.

**Scope Guard:**
- Expected files touched: ≤ 6
- A receptionist still lands on `/desk`
- A doctor still lands on `/dashboard`
- Do not add cards, files, or messages to this page

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — an empty page. The seat already exists.
- [x] **RLS verified?** Y — no new policy. The page does not read patient data or card data.
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The page
- [x] 1.1 The editor’s home is one page titled **Cards with you**
- [x] 1.2 With no cards handed over, it says there is nothing there yet
- [x] 1.3 The page has no board, no chart, no Instagram control, and no **Mark ready**

### 2. The gate
- [x] 2.1 Signing in sends the editor to that page
- [x] 2.2 Opening `/desk`, `/dashboard`, or `/admin` sends them back
- [x] 2.3 A suspended or deleted editor does not remain on the page
- [x] 2.4 A receptionist still reaches `/desk`. A doctor still reaches `/dashboard`

### 3. Verification
- [x] 3.1 A test routes the editor home and keeps the receptionist on `/desk`
- [x] 3.2 A test renders the empty page and finds no card, file, or message control

---

## 📁 Files to Create/Update

- ⚠️ `frontend/lib/auth/post-auth.ts`
- ⚠️ `frontend/middleware.ts` and `frontend/lib/auth/__tests__/middleware-gates.test.ts`
- ⚠️ A new page under `frontend/app/` for **Cards with you**
- ⚠️ A small test for the empty page

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-4 and EL-5. EL-7.
- The role hint routes. The staff row still decides whether the login is active.
- Do not query cards in this task.

---

## ✅ Acceptance & Verification Criteria

- [x] The editor can see only the empty home
- [x] Receptionist and doctor routes are unchanged
- [x] The page reads no patient data and no card data

---

## 🔗 Related Tasks

- [`task-soc-40-editor-seat.md`](./task-soc-40-editor-seat.md)
- [`task-soc-41-create-login.md`](./task-soc-41-create-login.md)
- [Phase 15](../../p15-editor-card/) — the list gains the cards they were given

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
