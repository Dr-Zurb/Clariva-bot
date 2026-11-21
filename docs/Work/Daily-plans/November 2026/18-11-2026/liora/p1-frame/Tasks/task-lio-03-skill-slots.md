# Task lio-03: Skill slots and the rules

## 📋 Task Overview

One place on the server decides what Liora may do on a page. Each skill declares itself, and the core enforces the rules, so no skill can switch them off. Adding a skill is one new file and one line in the list.

This is the most important piece of the frame. Every later skill lives inside it.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Create new** — a new service folder. No existing behaviour changes

**Current State:**
- ✅ **What exists:** On the frontend, the Cmd-K palette's source list is the same idea: each source declares itself. On the backend, each chart parser (`complaint-parse-service.ts` and its siblings) owns its prompt and its reply check, and uses `redactPhiForAI` and the shared client. Services already use sub-folders (`services/opd/`, `services/billing/`).
- ❌ **What's missing:** A skill list, the server's page list, and the rules.
- ⚠️ **Notes:** The browser page map from `lio-01` holds names for display. The server keeps its own list of keys and kinds (FR-2). This task does not call the model and adds no route.

**Scope Guard:**
- Expected files touched: a new `backend/src/services/liora/` folder, its tests, and `RECIPES.md`
- No route, no migration, and no screen

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — the core prepares the call. `lio-04` makes it
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. What a skill declares
- [ ] 1.1 A key and a plain name
- [ ] 1.2 The page kinds it appears on (LI-6)
- [ ] 1.3 The kinds of data it reads (LI-7)
- [ ] 1.4 The replies it may give: text, a draft for a field, or a link to a page (LI-4)
- [ ] 1.5 Its own instructions to the model, and its own check of the reply

### 2. Page kinds on the server
- [ ] 2.1 Every page key from the `lio-01` map, with the same kind
- [ ] 2.2 An unknown key counts as one patient

### 3. The rules the core enforces
- [ ] 3.1 A skill is offered only on a page kind it declared
- [ ] 3.2 Nothing is offered on a one-patient page in this phase
- [ ] 3.3 A skill that declares the patient class is refused when the list loads, and a test fails
- [ ] 3.4 Data reaches a skill only for the classes it declared. Only the app class has a provider in this phase. Any other class is refused (FR-6)
- [ ] 3.5 A reply outside the skill's declared kinds is dropped, and a plain line takes its place: she can't help with that here
- [ ] 3.6 A link must point to a page on the server list. Text and drafts each have a length limit
- [ ] 3.7 Every prompt says she gives administrative help only, and does not diagnose or prescribe (COMPLIANCE §G)
- [ ] 3.8 Everything a skill sends to the model goes through `redactPhiForAI` first. A skill cannot skip it

### 4. Proof that the slot is real
- [ ] 4.1 A test adds a fake skill in one file and runs it through the core, with no change to a core file
- [ ] 4.2 One test for each rule in section 3

### 5. Docs
- [ ] 5.1 Add a short recipe to `RECIPES.md` for adding a Liora skill. It names what a skill must declare, and the rules it cannot change

---

## 📁 Files to Create/Update

- ❌ `backend/src/services/liora/` — the core, the page list, and the skill list
- ❌ `backend/tests/unit/services/liora/` — the rule tests and the fake skill
- ⚠️ `docs/Reference/engineering/development/RECIPES.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Services hold the logic and import no Express types (STANDARDS).
- The core never imports a skill by name. Only the skill list does.
- Fail closed. An unknown page, class, or reply kind is refused.
- Redaction and the administrative-only line belong to the core, not to each skill.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every rule in section 3 has a passing test
- [ ] The fake skill was added without touching a core file
- [ ] The recipe tells the next skill author what to declare

---

## 🔗 Related Tasks

- [`task-lio-04-ask-route.md`](./task-lio-04-ask-route.md) — calls the core
- [`task-lio-06-app-help-skill.md`](./task-lio-06-app-help-skill.md) — the first real skill

---

**Last Updated:** 2026-11-18
**Pattern:** The Cmd-K source list. The chart parse services.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
