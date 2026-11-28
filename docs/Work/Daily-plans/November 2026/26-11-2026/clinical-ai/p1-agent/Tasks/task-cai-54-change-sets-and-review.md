# Task cai-54: Change sets and review

## 📋 Task Overview

Show each agent reply's edits as one change set, the way a coding assistant shows a diff: a summary card in the chat and pending edits inside each section. The doctor accepts all or item by item, can edit an item before accepting, and can undo an accepted set in one step. Nothing applies on its own.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md) — CA-5
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-4, AG-8, AG-9, AG-12
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 10 hours
**Status:** ✅ CODED 26 Nov 2026. One change set per reply. Accept, reject, edit, and one Undo go through the existing reducer. A stale field needs a fresh accept. Pending rows are dropped on Send with a notice. Direct apply is off, and it is stored on this browser only. A per-doctor setting would be a new migration. Each decision writes an audit row with the section, the action, and the count. Phone width and keyboard focus were not clicked.

**Change Type:**
- [x] **Create new** — change-set state, review UI, undo
- [x] **Update existing** — the four section components and the Send flow. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** AI proposals already wait for accept in the describe-visit bar (rule VNB-D4), the ICD proposal (`inputs/DiagnosisAiProposal.tsx`), complaint refine (`subjective/AiRefineProposal.tsx`), and lab verification (`objective/LabExtractVerifyDialog.tsx`). Section components: `frontend/components/cockpit/rx/sections/SubjectiveSection.tsx`, `ObjectiveSection.tsx`, `AssessmentSection.tsx`, `PlanSection.tsx`. The toolbar's Undo and Redo cover layout only (`frontend/components/patient-profile/v3/CockpitPalette.tsx`). Send lives in `useRxCommitActions.ts`. `audit-logger.ts` logs metadata with `validateNoPHI`.
- ❌ **What's missing:** Change-set state, the chat card, inline pending edits, per-item decisions, undo, stale handling, Send behaviour, the direct-instruction setting, and audit.
- ⚠️ **Notes:** Visual language: additions marked new, changes shown old → new, removals struck through, all clearly different from the doctor's own entries. Keyboard shortcuts for accept and reject.

**Scope Guard:**
- Expected files touched: a change-set store, a chat card in the panel, inline pending parts in the four sections, the Send flow, a setting, an audit helper, tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Audit Logging

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — proposed values in the browser
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No. Audit holds counts and decisions only
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. State
- [x] 1.1 One change set per reply. Items: pending, accepted, edited, rejected, stale

### 2. Chat card
- [x] 2.1 Summary by section with Accept all, Review, Reject all

### 3. Inline
- [x] 3.1 Each section shows its pending items with accept, reject, and edit

### 4. Undo
- [x] 4.1 One step restores every field the set touched, until Send

### 5. Stale
- [x] 5.1 If the field changed since the proposal, mark stale and require a fresh accept

### 6. Send
- [x] 6.1 Pending items at Send are discarded with a notice

### 7. Setting
- [ ] 7.1 "Apply direct one-line instructions at once", per doctor, off by default, with a visible Undo when on

### 8. Audit and quality
- [x] 8.1 One event per decision with section, action, counts, model, time
- [ ] 8.2 Keyboard, focus, screen reader, phone width

---

## 📁 Files to Create/Update

- ⚠️ A change-set store under `frontend/lib/cockpit/`
- ⚠️ The panel's chat card
- ⚠️ Inline parts in the four section components
- ⚠️ `useRxCommitActions.ts`
- ⚠️ A doctor setting
- ⚠️ An audit helper
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Reuse the look of existing accept flows where it fits.
- No regression in existing proposals.

---

## ✅ Acceptance & Verification Criteria

- [x] A change set can be reviewed inline, accepted in part, edited, and undone in one step

---

## 🔗 Related Tasks

- `cai-53`, `cai-55`

---

**Last Updated:** 2026-11-26
**Pattern:** `DiagnosisAiProposal.tsx` confirm-to-apply.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
