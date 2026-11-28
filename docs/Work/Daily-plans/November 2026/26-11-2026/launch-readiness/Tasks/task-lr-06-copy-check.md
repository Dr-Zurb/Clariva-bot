# Task lr-06: Copy check: no clinical-AI claims

## 📋 Task Overview

Check the public site, app copy, starter prompts, onboarding, decks, and social posts for clinical-AI claims (REG-6) and for the Safety check being marketed (REG-12). Propose changes; the owner approves.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 2 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — copy only

**Current State:**
- ✅ **What exists:** Public pages in `frontend/app`, Halo Sense starters (`social-starter.ts`, `startersFor` in `HaloSensePanel.tsx`), `BRAND.md`, and the `HaloAid Socials` folder.
- ❌ **What's missing:** A checked list of hits and approved replacements.
- ⚠️ **Notes:** Words to look for: diagnose, diagnosis, decision support, AI doctor, prescribe, treatment suggestion, clinical AI, drug interaction, safety check. Describing how a doctor records a diagnosis is fine; claiming the AI makes or suggests one is not.

**Scope Guard:**
- Expected files touched: copy strings and `BRAND.md`
- No behaviour change

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-6, REG-12
- [BRAND.md](../../../../../../Reference/business/BRAND.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Find
- [ ] 1.1 Search code and docs meant for the public for the words above
- [ ] 1.2 List each hit with its place and a proposed rewrite

### 2. Approve
- [ ] 2.1 The owner approves the list

### 3. Apply
- [ ] 3.1 Change the approved strings
- [ ] 3.2 Add one line to `BRAND.md` voice: no clinical-AI claims, with a link to the REG doc

---

## 📁 Files to Create/Update

- ⚠️ Copy strings found
- ⚠️ `docs/Reference/business/BRAND.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Never invent a capability in copy.

---

## ✅ Acceptance & Verification Criteria

- [ ] No live copy claims clinical AI or markets the Safety check

---

## 🔗 Related Tasks

- `lr-07` — checks this

---

**Last Updated:** 2026-11-26
**Pattern:** `BRAND.md` voice rules.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
