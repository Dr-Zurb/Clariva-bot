# Task lr-01: Save the work on a branch

## 📋 Task Overview

Halo Sense phases 5–12, the 25 Nov send fix, and the 26 Nov regulation and roadmap documents exist only as uncommitted changes on one laptop. Put them on a branch in reviewable commits and open a pull request. The owner approves the commits and the push.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 2 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — git history only

**Current State:**
- ✅ **What exists:** `git status` shows many modified and untracked files across `backend/`, `frontend/`, `docs/`, and `.cursor/rules/`, including migrations `289_liora_notes.sql` and `290_liora_ratings.sql`. It also shows untracked `backend/Backend.env` and many duplicate files named like `<name> 2.tsx` … `<name> 15.tsx`, which look like file-sync copies.
- ❌ **What's missing:** A branch, grouped commits, and a pull request.
- ⚠️ **Notes:** Never commit secrets: `backend/Backend.env` or any `.env`. Do not delete or commit the duplicate ` N` files without the owner's confirmation. Commit messages end with the repo's attribution lines if the agent's instructions require them.

**Scope Guard:**
- Expected files touched: git only, plus `.gitignore` if the owner approves new patterns
- No code changes in this task

**Reference Documentation:**
- [DEPLOYMENT.md](../../../../../../Reference/engineering/operations/DEPLOYMENT.md) — branch and release practice

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** Check that no committed file holds a secret, key, or patient data
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Inventory
- [ ] 1.1 List changes by area: Halo Sense backend, Halo Sense frontend, migrations, docs, other
- [ ] 1.2 List the duplicate ` N` files and untracked env files for the owner

### 2. Secrets
- [ ] 2.1 Confirm no env or key file is staged
- [ ] 2.2 Propose `.gitignore` patterns for env files and the duplicates. The owner approves

### 3. Commits
- [ ] 3.1 Branch off `main`
- [ ] 3.2 One commit per area, with a plain message
- [ ] 3.3 Run the Halo Sense backend tests and the frontend `components/liora` tests before committing. Record the totals

### 4. Pull request
- [ ] 4.1 Open it with a summary, the migrations list, and the Render settings needed (see `lr-03`)
- [ ] 4.2 The owner reviews

---

## 📁 Files to Create/Update

- ⚠️ `.gitignore` (only if approved)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Never force-push. Never rewrite `main`.
- The owner approves before any push.

---

## ✅ Acceptance & Verification Criteria

- [ ] A branch with grouped commits is pushed and a pull request is open
- [ ] No secret file is committed
- [ ] Test totals are recorded in the pull request

---

## 🔗 Related Tasks

- `lr-03` — deploys this branch

---

**Last Updated:** 2026-11-26
**Pattern:** The repo's commit practice in recent history.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
