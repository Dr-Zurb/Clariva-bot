# Task lio-16: The note on an open idea

## 📋 Task Overview

On an open idea, Halo Sense can draft the note. The doctor inserts it. The sheet saves the way it already does.

**Program / Phase:** liora · Phase 3 (ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p3-liora-ideas-batch.md`](../plan-p3-liora-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p3-liora-ideas.md`](./EXECUTION-ORDER-p3-liora-ideas.md)
**Estimated Time:** 4 hours
**Status:** ✅ **CODED** 20 Nov 2026. Unit tests passed. The live walk is `lio-17`.

**Change Type:**
- [x] **Update existing** — the idea sheet, the panel page, and one skill. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The idea sheet, with a title, a topic, and a note. The panel handoff (`lio-08`). Skill match by page kind (`lio-03`). App help on content pages.
- ❌ **What's missing:** The sheet does not hand Halo Sense the idea. No skill drafts the note. Opening a sheet does not change the page the panel reports.
- ⚠️ **Notes:** The first matching page kind wins today. A note skill on the content kind would take the Social board away from app help, or never run.

**Scope Guard:**
- Expected files touched: the idea sheet, the page passed into the panel, skill match, one skill file, the skill list, and tests
- Hook, caption, script, and first comment are not drafted
- App help's instructions are not changed

**Reference Documentation:**
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) — F7
- [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md) — the Halo Sense skill
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the open idea's title, topic, and note, plus the profile when it can be read
- [ ] **RLS verified?** Y — the ask route is already doctor only
- [ ] **Any PHI in logs?** No. The note and the draft are not logged
- [ ] **External API or AI call?** Y — one model call when the doctor asks
  - [ ] **Consent + redaction confirmed?** Y — the `lio-04` agreement and `redactPhiForAI`
- [ ] **Retention / deletion impact?** N — the draft lives in the panel until the doctor inserts it. The sheet's own save is unchanged

---

## ✅ Task Breakdown

### 1. The page
- [ ] 1.1 While an idea sheet is open, the panel is on the idea page. Closing the sheet returns it to the Social board
- [ ] 1.2 The sheet hands over the title, the topic, and the note, and offers the note as the draft field
- [ ] 1.3 A note that already has text still asks before it is replaced

### 2. The skill
- [ ] 2.1 The skill is chosen because it names the idea page. App help still handles the Social board
- [ ] 2.2 The draft is the note: who it is for, the point, and what the doctor would say
- [ ] 2.3 Insert writes the draft into the note. Halo Sense does not save the card
- [ ] 2.4 The profile is included only for this skill. A failed read still drafts the note, and the audit does not list the profile class

### 3. Checks
- [ ] 3.1 A test on the idea page returns a draft, and a test on the Social board still uses app help
- [ ] 3.2 The audit row for the note holds no note text

---

## 📁 Files to Create/Update

- ⚠️ The idea sheet and the page key passed to the panel
- ⚠️ Skill match in the Liora core
- ⚠️ One skill file and the skill list
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The handoff follows FRONTEND_RECIPES F7.
- Do not name this skill inside app help. Do not edit `rules.ts` to name the skill. Matching may prefer a declared page over the page kind.
- The draft is administrative. It does not suggest a treatment.

---

## ✅ Acceptance & Verification Criteria

- [x] Insert fills the note on an open idea and leaves the card unsaved until the sheet's own save
- [x] An app question on the Social board does not receive the profile

---

## 🔗 Related Tasks

- [`task-lio-14-idea-titles.md`](./task-lio-14-idea-titles.md) — titles, before a card is opened
- [`task-lio-08-page-hand-off.md`](../../p1-frame/Tasks/task-lio-08-page-hand-off.md) — the handoff this uses

---

**Last Updated:** 2026-11-20
**Pattern:** The panel handoff from `lio-08`. Skill match from `lio-03`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
