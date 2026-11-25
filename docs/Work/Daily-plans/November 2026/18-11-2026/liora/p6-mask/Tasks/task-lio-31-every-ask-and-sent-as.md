# Task lio-31: Every ask through the mask, and Sent as

## 📋 Task Overview

Every Halo Sense path runs its text through the mask before the model: the ask, the title list, and the idea note. When something was masked, the reply carries the masked question, and the panel shows it under the doctor's message as **Sent as**.

**Program / Phase:** liora · Phase 6 (mask)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-4, JP-5
**Batch:** [`plan-p6-liora-mask-batch.md`](../plan-p6-liora-mask-batch.md) — MK-1, MK-7, MK-8
**Execution order:** [`EXECUTION-ORDER-p6-liora-mask.md`](./EXECUTION-ORDER-p6-liora-mask.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 25 Nov 2026. The live panel now masks. Gate `lio-32` is not passed.

**Change Type:**
- [x] **Update existing** — the ask path, the title path, the reply contract, and the panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `prepareLioraAsk` in `rules.ts` runs `redactPhiForAI` on the whole prompt. `idea-titles.ts` builds its own prompt and redacts it. The panel shows the doctor's text as typed.
- ❌ **What's missing:** The mask before redaction on every path, the masked text on the reply, the **Sent as** line, and mask counts in the audit.
- ⚠️ **Notes:** Earlier lines come from the browser, so they are masked again on every ask. That is expected. The labels must still match across turns (`lio-28` 4.1).

**Scope Guard:**
- Expected files touched: `rules.ts`, `ask.ts`, `idea-titles.ts`, the Liora controller if the reply shape changes, `HaloSensePanel.tsx`, the browser API types, tests, `CONTRACTS.md`
- The DM bot and the chart helpers are not touched
- The skills do not each call the mask. The core does

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI, AI Audit Requirements
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the doctor's text, which may hold PHI
- [x] **RLS verified?** Y — the name list is the asking doctor's (`lio-29`)
- [x] **Any PHI in logs?** No. The masked text goes back to the doctor's own browser only. It is never logged or audited
- [x] **External API or AI call?** Y — the masked text only
  - [x] **Consent + redaction confirmed?** Y — the agreement, then the mask, then redaction
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. One place
- [x] 1.1 The mask runs in the core before the prompt is built, for every skill and the title list
- [x] 1.2 It covers the question, earlier lines, any page summary, and any title steer
- [x] 1.3 A local refusal (clinical, patient) still happens before the model and needs no mask

### 2. The reply
- [x] 2.1 When something was masked, the reply carries the masked question
- [x] 2.2 When nothing was masked, the reply has no masked text
- [x] 2.3 `CONTRACTS.md` documents the new field

### 3. The panel
- [x] 3.1 **Sent as** shows under the doctor's message, quietly, only when masked
- [x] 3.2 It wraps (`break-words`) and the line is not hidden from a screen reader. A phone-width walk is still the gate.

### 4. Audit
- [x] 4.1 The audit row holds the count of each kind masked, and whether the name list was available. Never a value

### 5. Tests
- [x] 5.1 A capturing model double proves a dummy patient name never reaches the model on the ask, title, and note paths
- [ ] 5.2 The DM bot's and chart helpers' tests still pass unchanged. `ai-service.test.ts` and `dm-turn-context.test.ts` passed. One case in `turn-language.test.ts` failed (`hi-Latn` came back `en`). That file was not part of this change.

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/rules.ts`, `ask.ts`, `idea-titles.ts`
- ⚠️ `backend/src/controllers/liora-controller.ts` if the reply shape needs it
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`, `frontend/lib/liora/api.ts`
- ⚠️ Tests on both sides
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Consume the reply shape from `CONTRACTS.md`. Update the contract in the same change.
- Canonical response helpers. No new response shape outside the contract.

---

## ✅ Acceptance & Verification Criteria

- [x] No Halo Sense path sends unmasked text to the model
- [x] **Sent as** appears only when something was masked

---

## 🔗 Related Tasks

- [`task-lio-28-the-mask.md`](./task-lio-28-the-mask.md) · [`task-lio-29-own-patient-names.md`](./task-lio-29-own-patient-names.md)
- [`task-lio-32-phase-6-gate.md`](./task-lio-32-phase-6-gate.md) — walks it

---

**Last Updated:** 2026-11-25
**Pattern:** `prepareLioraAsk` in `rules.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
