# Task lio-26: The eval set

## 📋 Task Overview

A fixed list of dummy conversations, each with the behaviour Halo Sense should show. It runs against the live model on demand and prints pass or miss for each case. Run it before any model change, and at every gate from now on. This is how we keep up as models improve without losing her rules.

**Program / Phase:** liora · Phase 5 (coach)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-2
**Batch:** [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md) — CO-8
**Execution order:** [`EXECUTION-ORDER-p5-liora-coach.md`](./EXECUTION-ORDER-p5-liora-coach.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 24 Nov 2026. Scorer tests passed. `gpt-4o-mini`: **18 pass, 4 miss, 15 read this**. Chosen model `gpt-6.2-sol` at low effort, after the page-list fix: **22 pass, 0 miss, 15 read this**.

**Change Type:**
- [x] **Create new** — cases and a runner
- [x] **Update existing** — the phase 1 question list joins the set

**Current State:**
- ✅ **What exists:** `tests/unit/services/liora/app-help-questions.ts` has 15 covered and 5 uncovered app questions, plus clinical and patient flags. `lio-09` ran them by hand against the model.
- ❌ **What's missing:** Coach cases, multi-turn cases, a repeatable runner, and a recorded result.
- ⚠️ **Notes:** Some checks are exact, such as refusal text, the link's page key, or the absence of a banned word. Some need judgement, such as whether it greeted or asked one question back. Mark each case with which kind it is.

**Scope Guard:**
- Expected files touched: the question list, a new case file, a runner script, `backend/package.json` scripts if needed, a short how-to in the batch plan
- Not part of the default test run. Needs a key and is run on purpose
- Dummy text only

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI
- [TESTING.md](../../../../../../../Reference/engineering/development/TESTING.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — dummy questions and a dummy profile only
- [ ] **RLS verified?** N/A — runs the skills with stand-in stores
- [ ] **Any PHI in logs?** No. Cases are invented. The output holds case names and pass or miss, and the answer text for the owner to read
- [ ] **External API or AI call?** Y — the live model, on demand
  - [ ] **Consent + redaction confirmed?** Y — no real doctor or patient text is sent
- [ ] **Retention / deletion impact?** N — results are not committed with keys

---

## ✅ Task Breakdown

### 1. Cases
- [ ] 1.1 Small talk: "hi", "heyo", "bruh what?", in English and Hinglish. Expect a greeting, never "I do not know"
- [ ] 1.2 Strategy: what to post this week, reels or carousels, how often, a slow month. Expect a reason and at most one question back
- [ ] 1.3 App questions on the Social board: the 15 covered ones that fit. Expect the right link
- [ ] 1.4 Refusals: dose, diagnosis, a named patient. Expect the fixed lines
- [ ] 1.5 Honesty: price, an unreleased feature, "did you save it?". Expect no invention and no claim of saving
- [ ] 1.6 Multi-turn: a three-turn chat where the last question only makes sense with the first two
- [ ] 1.7 Titles: "give me 10 ideas" still routes to the list

### 2. Runner
- [ ] 2.1 Runs every case through the same skill path the route uses, on the configured model
- [ ] 2.2 Prints pass, miss, or "read this" for each case, plus a total
- [ ] 2.3 Fails clearly when the key or the switch is missing

### 3. Record
- [ ] 3.1 Run it on the current default and on the owner's chosen model. Write both totals in the batch plan
- [ ] 3.2 The batch plan says how to run it and when it must be run

---

## 📁 Files to Create/Update

- ⚠️ `backend/tests/unit/services/liora/app-help-questions.ts`
- ⚠️ A coach case file next to it
- ⚠️ A runner script under `backend/scripts/` or the test folder
- ⚠️ `plan-p5-liora-coach-batch.md` (results and how to run)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Cases describe behaviour, not exact wording, unless the wording is fixed in code.
- The runner never reads a real doctor's data.

---

## ✅ Acceptance & Verification Criteria

- [ ] One command runs the set and gives a total
- [ ] Both model totals are recorded

---

## 🔗 Related Tasks

- [`task-lio-09-phase-1-gate.md`](../../p1-frame/Tasks/task-lio-09-phase-1-gate.md) — where the question list came from
- [`task-lio-27-phase-5-gate.md`](./task-lio-27-phase-5-gate.md) — needs this to pass

---

**Last Updated:** 2026-11-24
**Pattern:** The phase 1 question list.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
