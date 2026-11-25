# Task lio-23: The coach on the Social board

## 📋 Task Overview

A new skill named for `/dashboard/social`. She talks, brainstorms, explains social media strategy, and asks one question back. App questions on that page are still answered from the guide, with a link. Title requests still go to the title list first.

**Program / Phase:** liora · Phase 5 (coach)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-1, JP-3
**Batch:** [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md) — CO-1…CO-5
**Execution order:** [`EXECUTION-ORDER-p5-liora-coach.md`](./EXECUTION-ORDER-p5-liora-coach.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 24 Nov 2026. Unit tests passed. A greeting on the Social board selects the coach. Settings stays on app help. A title request still returns a list. A dose question is refused before the model. A live answer is `lio-26` and the gate.

**Change Type:**
- [x] **Create new** — one skill file and one registry line
- [x] **Update existing** — the Social board stops falling back to app help. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `answer.ts` sends title requests to the title list and everything else to `askHaloSense`. On `/dashboard/social` that picks app help, because app help covers the content kind. The idea-note skill names `/dashboard/social/idea`, so naming a page key already wins over a kind (`rules.ts`). The profile provider and the guide slice exist.
- ❌ **What's missing:** A skill for the Social board that can talk, with the guide on hand for app questions and the board state from `lio-24`.
- ⚠️ **Notes:** Gate `lio-21` step 1.5 checked that an app question on the Social board does not receive the profile. CO-1 changes that: the coach receives the profile. Mark that row revised, with the date, in the phase 4 batch plan.

**Scope Guard:**
- Expected files touched: a new file in `backend/src/services/liora/skills/`, `registry.ts`, Liora tests, `CONTRACTS.md`, the CH-2 row in the phase 4 batch plan
- App help on every other page is unchanged
- The title path in `answer.ts` is unchanged

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Safety & Governance
- [AI_AGENT_RULES.md](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the profile, board state (`lio-24`), the Social board's guide section, recent chat lines
- [ ] **RLS verified?** Y — doctor only, and board state is the asking doctor's
- [ ] **Any PHI in logs?** No. Audit holds the skill key and data classes only
- [ ] **External API or AI call?** Y — one call per ask
  - [ ] **Consent + redaction confirmed?** Y — the existing agreement and redaction. The mask arrives in phase 6
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. What she knows
- [ ] 1.1 The skill declares the app, profile, and content classes, and receives board state
- [ ] 1.2 She gets the guide section for the Social board and the guide's page list, so a link points to a real page
- [ ] 1.3 A failed profile or board read still lets her answer, and the audit leaves that class out

### 2. How she talks
- [ ] 2.1 Greetings and small talk get a short, warm reply that brings in the board
- [ ] 2.2 Strategy questions (what to post, reels or carousels, how often, a slow week) get a real opinion with a reason
- [ ] 2.3 She asks one question back when it would change her advice
- [ ] 2.4 She answers in the language the doctor writes in
- [ ] 2.5 She never says she saved, posted, moved, or changed anything. She can tell the doctor which button to press

### 3. Where she stops
- [ ] 3.1 The clinical and patient refusals run before the model, as in app help
- [ ] 3.2 An app question the guide does not cover gets "not sure" and the nearest page the guide names. Never an invented page, setting, price, or feature
- [ ] 3.3 She does not write a hook, caption, script, or first comment yet. She can say it is coming

### 4. Records
- [ ] 4.1 `CONTRACTS.md` says the Social board's default skill is the coach
- [ ] 4.2 CH-2 in the phase 4 batch plan is marked revised by JP-1, with the date this task lands

### 5. Tests
- [ ] 5.1 On `/dashboard/social`, a greeting picks the coach. A title request still picks the title list
- [ ] 5.2 On a Settings page, the same greeting still picks app help
- [ ] 5.3 A dose question is refused locally and not counted

---

## 📁 Files to Create/Update

- ⚠️ New coach skill under `backend/src/services/liora/skills/`
- ⚠️ `backend/src/services/liora/registry.ts`
- ⚠️ Liora unit tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`
- ⚠️ [`plan-p4-liora-chat-ideas-batch.md`](../../p4-chat-ideas/plan-p4-liora-chat-ideas-batch.md) CH-2 row

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One skill file and one registry line. Do not edit `rules.ts` to name the coach.
- The admin line ("you suggest, the doctor decides") still leads every prompt.
- Keep the instructions short and plain. Describe the job and the doctor. Avoid long lists of rules that one model follows and the next ignores.

---

## ✅ Acceptance & Verification Criteria

- [ ] "hi" on the Social board is never "I do not know"
- [ ] "How do I connect Instagram?" names Integrations and links `/dashboard/settings/integrations`
- [ ] Other pages behave as before

---

## 🔗 Related Tasks

- [`task-lio-22-turns-and-model.md`](./task-lio-22-turns-and-model.md) — turns and looser settings
- [`task-lio-24-board-state.md`](./task-lio-24-board-state.md) — what she knows about the board
- [`task-lio-26-eval-set.md`](./task-lio-26-eval-set.md) — how her voice is checked

---

**Last Updated:** 2026-11-24
**Pattern:** `skills/app-help.ts` and `skills/idea-note.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
