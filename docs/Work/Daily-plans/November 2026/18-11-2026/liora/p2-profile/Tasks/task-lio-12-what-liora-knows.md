# Task lio-12: What Liora knows about you

## 📋 Task Overview

The doctor can see and change everything Liora keeps about them, from her menu.

**Program / Phase:** liora · Phase 2 (profile)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p2-liora-profile-batch.md`](../plan-p2-liora-profile-batch.md)
**Execution order:** [`EXECUTION-ORDER-p2-liora-profile.md`](./EXECUTION-ORDER-p2-liora-profile.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED — migration 288 applied 21 Nov 2026. The profile screen was walked on `lio-13`.**

**Change Type:**
- [x] **Update existing** — the panel menu from `lio-07`. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The panel and its menu, including **Turn off Liora** (`lio-07`). The profile routes (`lio-11`). Specialty is edited on Practice setup → Practice info.
- ❌ **What's missing:** The profile view and editor.
- ⚠️ **Notes:** No separate Settings page (PR-6).

**Scope Guard:**
- Expected files touched: the panel folder, the Liora calls in `lib/`, and tests
- No backend change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's own profile, through `lio-11`
- [ ] **RLS verified?** Y — from `lio-10`
- [ ] **Any PHI in logs?** No. Profile values are not logged in the browser
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — **Clear all** removes the three fields

---

## ✅ Task Breakdown

### 1. The view
- [x] 1.1 In her menu, **What Liora knows about you** opens a view inside the panel
- [x] 1.2 Specialty is shown read-only, with a link to Practice setup → Practice info
- [x] 1.3 City, languages, and claims are shown, with an empty state for each
- [x] 1.4 One line under the heading: Liora uses this only when a skill needs it, and chats are not saved

### 2. Editing
- [x] 2.1 Edit and save each field. Limits show before the doctor hits them
- [x] 2.2 Claims are added and removed one line at a time
- [x] 2.3 Unsaved changes are kept if the doctor goes back to the chat inside the panel, and dropped when the panel closes

### 3. Clearing
- [x] 3.1 **Clear all**, with a confirm step. Specialty stays
- [x] 3.2 Turning Liora off does not clear the profile (PR-7). The confirm step for turning her off says so

### 4. Verification
- [x] 4.1 Tests: view, edit, save, the limits, clear all, and the read-only specialty link
- [ ] 4.2 Browser walk with the test doctor: fill everything, edit, clear, and reload to confirm
- [ ] 4.3 Narrow screen, keyboard only, light and dark
- [x] 4.4 Type-check, lint, and the focused tests pass

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/`
- ⚠️ The Liora calls in `frontend/lib/`
- ⚠️ The panel tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- API shapes from `CONTRACTS.md`.
- Design tokens, labelled fields, and visible focus (FRONTEND_STANDARDS).
- Plain copy. No promise about what a future skill will do with the profile.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor can see, edit, and clear the profile
- [x] Specialty is shown and links to where it is edited
- [x] Turning Liora off leaves the profile in place, and says so

---

## 🔗 Related Tasks

- [`task-lio-11-profile-provider.md`](./task-lio-11-profile-provider.md) — the routes
- [Phase 1 panel](../../p1-frame/Tasks/task-lio-07-panel-talks.md)

---

**Last Updated:** 2026-11-19
**Pattern:** The panel menu from `lio-07`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`

The menu label is `What Halo Sense knows about you`. The view stays mounted when the doctor goes back to the chat, and drops when the panel closes. Vitest passed 19 Nov 2026. Migration `288` applied 21 Nov 2026. The browser walk is not done. The theme control still does nothing, so light and dark is still open.
