# Task lio-39: Notes on the profile screen and in skills

## 📋 Task Overview

The Halo Sense profile screen gains a **Notes** section where the doctor sees, adds, edits, and deletes notes, or clears all of them. The coach, the title list, and the writing skill receive notes because they declare them. App help does not.

**Program / Phase:** liora · Phase 8 (memory)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-8
**Batch:** [`plan-p8-liora-memory-batch.md`](../plan-p8-liora-memory-batch.md) — ME-4, ME-5
**Execution order:** [`EXECUTION-ORDER-p8-liora-memory.md`](./EXECUTION-ORDER-p8-liora-memory.md)
**Estimated Time:** 4 hours
**Status:** ✅ CODED 25 Nov 2026. Keyboard, focus, and a narrow screen were walked the same day.

**Change Type:**
- [x] **Update existing** — the profile screen, the data classes, and three skills. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** A Notes section on the profile screen. Notes are their own data class, so the audit can show when a skill received them. The coach, the title list, and the writing skill declare notes. App help and the idea note do not.
- ❌ **What's missing:** None. A note typed on the screen was used in the next ask on 25 Nov 2026, then deleted.
- ⚠️ **Notes:** Own class, not folded into the profile. A failed notes read returns nothing and the ask continues. A line the mask would now change is left out of the prompt. 25 Nov 2026: the profile load was cancelling the notes load. The two loads are now separate.

**Scope Guard:**
- Expected files touched: `HaloSenseProfile.tsx`, `frontend/lib/liora/api.ts`, `pages.ts` (data class), `registry.ts`, the three skills, tests
- App help and the idea note do not declare notes
- The existing profile fields keep their behaviour

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's own notes
- [ ] **RLS verified?** Y — through the own-row routes from `lio-37`
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — notes go with asks from skills that declare them, through the mask
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** Y — delete and clear all live here

---

## ✅ Task Breakdown

### 1. The screen
- [x] 1.1 A **Notes** section under the existing profile fields, with an empty state that explains what notes are
- [x] 1.2 Add, edit, and delete one. Clear all asks first
- [x] 1.3 A refused note shows the route's reason
- [x] 1.4 Keyboard, focus, narrow screen, loading, and failure states all behave

### 2. Skills
- [x] 2.1 A notes provider. A failed read returns nothing, and the ask goes on
- [x] 2.2 The coach, the title list, and the writing skill declare notes
- [x] 2.3 The audit's data classes show when notes were received

### 3. Tests
- [x] 3.1 App help never receives notes
- [x] 3.2 The coach answers a question using a dummy note
- [x] 3.3 Profile screen tests cover add, edit, delete, clear, and refusal

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSenseProfile.tsx`, `frontend/lib/liora/api.ts`
- ⚠️ `backend/src/services/liora/pages.ts`, `registry.ts`, the coach, title, and writing skills
- ⚠️ Tests on both sides

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the profile provider pattern from `lio-11`.
- Consume route shapes from `CONTRACTS.md`.

---

## ✅ Acceptance & Verification Criteria

- [x] A note added on the screen is used by the coach in the next conversation
- [x] App help's audit row never lists notes

---

## 🔗 Related Tasks

- [`task-lio-11-profile-provider.md`](../../p2-profile/Tasks/task-lio-11-profile-provider.md) · [`task-lio-12-what-liora-knows.md`](../../p2-profile/Tasks/task-lio-12-what-liora-knows.md)
- [`task-lio-37-notes-record.md`](./task-lio-37-notes-record.md)

---

**Last Updated:** 2026-11-25
**Pattern:** The profile provider and screen from phase 2.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`

Screen check, 25 Nov 2026:

- Enter in the add field saves the note. Edit moves focus into the field. Escape cancels the edit, leaves Halo Sense open, and returns focus to Edit.
- A long note's Edit button stayed inside the panel at a 390px width and in the desktop side panel.
- While notes are loading, the screen says "Loading notes." A failed load shows the reason and Try again. It does not say the list is empty.
- A note typed on the screen, "I film on Sundays", was used in the next Social board ask. The note was deleted afterward. No notes were left.
