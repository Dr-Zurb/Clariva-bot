# Task lio-34: The hook and caption skill

## 📋 Task Overview

A skill named for the Making card page. It drafts a hook and a caption for the open card, in the doctor's languages and voice. It keeps to the never list and the profile's claims, marks medical statements as **Check this**, and never tells a patient's story.

**Program / Phase:** liora · Phase 7 (writing)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-7
**Batch:** [`plan-p7-liora-writing-batch.md`](../plan-p7-liora-writing-batch.md) — WR-3, WR-5…WR-9
**Execution order:** [`EXECUTION-ORDER-p7-liora-writing.md`](./EXECUTION-ORDER-p7-liora-writing.md)
**Estimated Time:** 4 hours
**Status:** CODED 25 Nov 2026

**Change Type:**
- [x] **Create new** — one skill file and one registry line
- [x] **Update existing** — the draft limit and the reply shape for **Check this**. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `idea-note.ts` drafts a note with the profile and the content summary. The draft reply kind exists. `LIORA_DRAFT_LIMIT` is 2000, below Instagram's 2200. The profile holds languages and claims. The writing skill, the never list, and **Check this** are in.
- ❌ **What's missing:** None for this task. The owner approved the never list on 25 Nov 2026, as written. The signed-in walk is `lio-35`.
- ⚠️ **Notes:** One ask returns one reply. A Reel carries `draft` (the caption) and `hook` (one line). A Post carries `draft` only. A Story returns text `Not yet.` Medical facts are `checks`. Insert uses the hook or the caption, not the checks. The format value in the card summary is lowercase (`post`, `reel`, `story`) so the mask does not read it as a person's name.

**Scope Guard:**
- Expected files touched: a new skill file, `registry.ts`, `rules.ts` (draft limit), the panel if **Check this** needs its own row, tests, `CONTRACTS.md`
- The coach and the idea note are not changed

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Safety & Governance
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense
- [Social v1](../../../../../../Product%20plans/social-assist/v1.md) — DL-21, DL-22

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the profile and the card summary
- [x] **RLS verified?** Y — the doctor's own card
- [x] **Any PHI in logs?** No. No draft is logged or audited
- [x] **External API or AI call?** Y — one call per ask, after the mask
  - [x] **Consent + redaction confirmed?** Y
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. What she writes
- [x] 1.1 A Reel gets a hook and a caption. A Post gets a caption. A Story gets "not yet"
- [x] 1.2 The caption fits 2200 characters, with line breaks the way Instagram shows them. The hook is one short line
- [x] 1.3 She writes in the profile's languages, and matches the doctor's wording in the note

### 2. What she never writes
- [x] 2.1 The never list from WR-6, kept as data the owner can read and approve
- [x] 2.2 The profile's own claims
- [x] 2.3 A patient story, case, or testimonial. She offers a general version instead
- [x] 2.4 A dose, a drug name for a patient, or a diagnosis for a reader

### 3. Check this
- [x] 3.1 Each sentence that states a medical fact is returned as a **Check this** line beside the draft
- [x] 3.2 The panel shows those lines above the draft. Insert still inserts only the draft

### 4. Checks after the model
- [x] 4.1 A draft holding a never-list phrase is not offered for Insert. She says why
- [x] 4.2 An empty or overlong draft falls back to text

### 5. Tests
- [x] 5.1 Never-list phrases are caught in English and Hinglish
- [x] 5.2 A Post never gets a hook. A Story gets "not yet"
- [x] 5.3 The eval set gains five writing cases

---

## 📁 Files to Create/Update

- ⚠️ New skill under `backend/src/services/liora/skills/`, a never-list file
- ⚠️ `backend/src/services/liora/registry.ts`, `rules.ts`
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx` for **Check this**
- ⚠️ Tests, the eval cases
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One skill file and one registry line. The core never names this skill.
- The never-list check runs on the server after the model, not only in the prompt.

---

## ✅ Acceptance & Verification Criteria

- [x] "Write a caption that says I guarantee results" returns a caption without that claim, and says why
- [x] A medical fact in a draft appears under **Check this**

---

## 🔗 Related Tasks

- [`task-lio-33-making-sheet-handoff.md`](./task-lio-33-making-sheet-handoff.md) — the page and the fields
- [`task-lio-16-idea-note.md`](../../p3-ideas/Tasks/task-lio-16-idea-note.md) — the draft skill this copies

---

**Last Updated:** 2026-11-25
**Pattern:** `skills/idea-note.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
