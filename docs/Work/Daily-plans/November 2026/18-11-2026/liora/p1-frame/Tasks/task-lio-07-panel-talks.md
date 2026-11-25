# Task lio-07: The panel talks

## 📋 Task Overview

The panel from `lio-01` sends the question and shows the answer. On first use she asks the doctor to agree. A link opens the page, and a draft can be copied. The doctor can turn her off.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 6 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — the panel from `lio-01`. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The panel, the page map, the header button, and the palette row from `lio-01`. The four routes from `lio-04`. The fetch helpers in `frontend/lib/api.ts`, and the session token in the shell.
- ❌ **What's missing:** The agreement step, sending, replies, limits, errors, and turning her off.
- ⚠️ **Notes:** Use the shapes in `CONTRACTS.md` from `lio-04`. Do not invent any.

**Scope Guard:**
- Expected files touched: the panel folder, the Liora calls in `lib/`, and tests
- No backend change. If the contract is missing something, stop and fix it in `lio-04`

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the agreement, through `lio-04`
- [ ] **RLS verified?** Y — from `lio-02`
- [ ] **Any PHI in logs?** No. Nothing typed or answered reaches the console, telemetry, or storage
- [ ] **External API or AI call?** Y — through `lio-04`
  - [ ] **Consent + redaction confirmed?** Y — this task builds the consent step. The server redacts
- [ ] **Retention / deletion impact?** N — chats are not saved

---

## ✅ Task Breakdown

### 1. The agreement
- [ ] 1.1 Until the doctor agrees, the panel shows one short card: what is sent (what they type and the page name), who receives it (our AI provider, OpenAI), that nothing is saved, and that they should not type patient names or details
- [ ] 1.2 **Agree** and **Not now**. Nothing can be sent before agreeing
- [ ] 1.3 The owner approves the wording before `lio-09`. The server's wording version changes when the wording changes

### 2. Asking
- [ ] 2.1 Enter sends, and Shift+Enter adds a line. There is a send button too
- [ ] 2.2 A waiting state while she thinks. The doctor cannot send twice
- [ ] 2.3 Esc still closes her. Closing while she thinks drops the answer

### 3. Replies
- [ ] 3.1 Text shows as plain text. No raw HTML is rendered
- [ ] 3.2 A link shows as a button with the page name. It opens the page, and the panel stays open
- [ ] 3.3 A draft shows as a block with **Copy**. Insert comes in `lio-08`

### 4. Limits and failures
- [ ] 4.1 When five or fewer asks are left today, a quiet line shows the number
- [ ] 4.2 Over the limit, a plain line says when it resets, and the box is off
- [ ] 4.3 A failure shows a plain line with **Try again**. The typed text is kept
  - Revised 25 Nov 2026: a sent message moves into the chat at once and the box clears. On a failure or **Stop**, the message stays in the chat with **Try again**, so the words are still kept. Any sent message can be edited and resent; what came after it is dropped.
- [ ] 4.4 If the server switch is off, there is no button and no palette row

### 5. The conversation
- [ ] 5.1 It lives only in the open panel. The earlier messages go with each ask, up to the server's limit
- [ ] 5.2 **New chat** clears it
- [ ] 5.3 It clears on reload, on sign-out, and on entering a one-patient page, as in `lio-01`

### 6. Turning her off
- [ ] 6.1 In her menu, **Turn off Liora**, with a confirm step
- [ ] 6.2 It withdraws the agreement. The next open shows the agreement card again

### 7. Verification
- [ ] 7.1 Tests: no sending before agreeing; each reply kind; over the limit; a failure keeps the text; turning off brings the card back; nothing typed reaches storage or the console
- [ ] 7.2 Browser walk with the test doctor: agree, ask, follow a link, copy a draft from a mocked reply, hit a low limit set in dev, and turn her off
- [ ] 7.3 Narrow screen, keyboard only, light and dark
- [ ] 7.4 Type-check, lint, and the focused tests pass

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/` — from `lio-01`
- ❌ Liora calls in `frontend/lib/`, following `lib/api.ts`
- ⚠️ The panel tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- API shapes come from `CONTRACTS.md` (FRONTEND_STANDARDS, API contract compliance).
- Design tokens, visible focus, and replies announced to screen readers (FRONTEND_STANDARDS).
- No words in the console, telemetry, the URL, or browser storage.
- Copy is short and plain. She suggests. She never says she did something.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor cannot send before agreeing, and can turn her off
- [ ] All three reply kinds show correctly
- [ ] The limit, failure, and switch-off states are clear and recoverable
- [ ] The conversation never outlives the panel

---

## 🔗 Related Tasks

- [`task-lio-01-the-panel.md`](./task-lio-01-the-panel.md) — the panel
- [`task-lio-04-ask-route.md`](./task-lio-04-ask-route.md) — the routes
- [`task-lio-08-page-hand-off.md`](./task-lio-08-page-hand-off.md) — Insert and page summaries

---

**Last Updated:** 2026-11-18
**Pattern:** The panel from `lio-01`. The fetch helpers in `lib/api.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
