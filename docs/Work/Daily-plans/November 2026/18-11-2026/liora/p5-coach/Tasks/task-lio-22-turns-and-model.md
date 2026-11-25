# Task lio-22: Chat turns and the model setting

## 📋 Task Overview

The model receives Halo Sense's instructions, then the conversation as turns. A skill can say how freely it writes and how long it answers. A reply with usable text is shown even if the wrapper is off. The model stays a setting.

**Program / Phase:** liora · Phase 5 (coach)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md)
**Batch:** [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md)
**Execution order:** [`EXECUTION-ORDER-p5-liora-coach.md`](./EXECUTION-ORDER-p5-liora-coach.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 24 Nov 2026. Unit tests passed. Earlier lines stay at 6. A skill that opts in can use temperature 0.7, 700 tokens, and 1,800 characters. App help stays at 0.2, the existing token setting, and 1,200 characters. The title list keeps its own one-message call.

**Change Type:**
- [x] **Update existing** — the ask path every skill uses. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** One model call in `ask.ts` sends a single system message at temperature 0.2. Earlier lines are pasted into that message as text by each skill. `OPENAI_LIORA_MODEL` defaults to `gpt-4o-mini` and `OPENAI_LIORA_MAX_TOKENS` to 400. Replies are parsed as JSON. Anything that does not parse becomes "Halo Sense cannot help with that here."
- ❌ **What's missing:** Turns, a per-skill setting for how freely and how long it writes, and a fallback that keeps plain text.
- ⚠️ **Notes:** The title list keeps its own one-message call in `idea-titles.ts`, unchanged. The ask path sends turns. Six earlier lines stayed: a side chat is one sitting.

**Scope Guard:**
- Expected files touched: `ask.ts`, `rules.ts`, possibly `idea-titles.ts`, `config/openai.ts`, `config/env.ts`, their tests, and `CONTRACTS.md` if a limit the browser sees changes
- App help must answer the phase 1 questions the same way after this change
- No new vendor model is named in code

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the same question, page, and earlier lines as today
- [ ] **RLS verified?** Y — doctor only, unchanged
- [ ] **Any PHI in logs?** No. No question, turn, or answer is logged
- [ ] **External API or AI call?** Y — the same one call per ask
  - [ ] **Consent + redaction confirmed?** Y — every turn passes redaction, not only the question
- [ ] **Retention / deletion impact?** N — nothing is stored

---

## ✅ Task Breakdown

### 1. Turns
- [ ] 1.1 The instructions go first. Each earlier line goes as its own doctor or assistant turn. The question is the last doctor turn
- [ ] 1.2 Every turn passes redaction before it is sent
- [ ] 1.3 The number of earlier lines stays bounded by `LIORA_EARLIER_MESSAGES`. Decide whether 6 is still right and record the number in v2's open numbers

### 2. Skill settings
- [ ] 2.1 A skill can declare how freely it writes and its longest reply. App help keeps today's strict values
- [ ] 2.2 The token cap and the text limit fit a coach answer of a few short paragraphs. Record the numbers chosen

### 3. Reply handling
- [ ] 3.1 A text reply the model sent without the expected wrapper is still shown, if it has usable text
- [ ] 3.2 A link or draft still has to be well formed. A bad link still falls back to text
- [ ] 3.3 An empty reply still becomes "Halo Sense cannot help with that here."

### 4. The model setting
- [ ] 4.1 `OPENAI_LIORA_MODEL` stays the one switch. Its default does not change in code
- [ ] 4.2 The owner's chosen model is set in each environment, outside the code. Note it in the gate

### 5. Tests
- [ ] 5.1 A test shows earlier lines arriving as turns, each redacted
- [ ] 5.2 A test shows plain text kept, and an empty reply refused
- [ ] 5.3 The existing app-help, idea-note, title, and ask tests still pass

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/ask.ts`, `rules.ts`, and possibly `idea-titles.ts`
- ⚠️ `backend/src/config/openai.ts`, `backend/src/config/env.ts` if a setting is added
- ⚠️ Liora unit tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md` if a limit the browser sees changes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- `process.env` is read only in the validated config.
- One model call per ask. The count and the audit stay as they are.
- The skill interface stays one file per skill. The core still never imports a skill by name.

---

## ✅ Acceptance & Verification Criteria

- [ ] App help gives the same answers to the phase 1 covered questions as before
- [ ] A skill can ask for a looser, longer reply without touching the core
- [ ] No turn reaches the model unredacted

---

## 🔗 Related Tasks

- [`task-lio-23-coach-skill.md`](./task-lio-23-coach-skill.md) — the first skill to use looser settings
- [`task-lio-04-ask-route.md`](../../p1-frame/Tasks/task-lio-04-ask-route.md) — the route this changes

---

**Last Updated:** 2026-11-24
**Pattern:** The ask route from `lio-04`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
