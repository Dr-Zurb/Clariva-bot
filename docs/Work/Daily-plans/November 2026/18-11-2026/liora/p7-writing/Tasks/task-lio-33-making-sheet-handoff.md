# Task lio-33: The Making sheet tells Halo Sense

## 📋 Task Overview

When the doctor opens a Making or Ready card, Halo Sense knows it is on a Making card, gets a short summary of it, and can offer a draft into the Hook or Caption field.

**Program / Phase:** liora · Phase 7 (writing)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-7
**Batch:** [`plan-p7-liora-writing-batch.md`](../plan-p7-liora-writing-batch.md) — WR-1, WR-2, WR-4, WR-10
**Execution order:** [`EXECUTION-ORDER-p7-liora-writing.md`](./EXECUTION-ORDER-p7-liora-writing.md)
**Estimated Time:** 4 hours
**Status:** CODED 25 Nov 2026

**Change Type:**
- [x] **Update existing** — both page lists, the Social sheet, and the hand-off. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `SocialBoard.tsx` reports the idea page only for a Thoughts card. `IdeaNoteHandoff.tsx` hands a summary and one field through `HaloSenseHandoff.tsx`. `SocialCardPanel.tsx` shows Hook and Script on a Reel, Caption on a Post and a Reel, and Line on a Story. Editor locks exist on those fields.
- ❌ **What's missing:** None. The Making card page, the summary, and the field offer are in.
- ⚠️ **Notes:** The hand-off offers one active field, the one the doctor last focused. A Reel can focus Hook or Caption. Until a field is focused, Caption is the offer. A Post offers Caption. A Story offers no field. A locked field is skipped. `lio-34` also passes every unlocked field, so one reply can insert the hook and the caption separately.

**Scope Guard:**
- Expected files touched: `backend/src/services/liora/pages.ts`, `frontend/lib/liora/page-map.ts`, the hand-off, a new Making hand-off next to `IdeaNoteHandoff.tsx`, `SocialBoard.tsx` or `SocialCardPanel.tsx`, the guide entry, tests
- The two page lists change together, or not at all
- No field is saved by Halo Sense

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [AI_AGENT_RULES.md](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) — the guide drift line

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the card's title, topic, format, and the start of its note
- [x] **RLS verified?** Y — the doctor's own open card. The editor sheet does not mount the hand-off
- [x] **Any PHI in logs?** No. The summary is never logged
- [x] **External API or AI call?** Y — the summary goes with an ask, through the mask
  - [x] **Consent + redaction confirmed?** Y
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The page
- [x] 1.1 Add **Making card** (`/dashboard/social/making`, content) to the server list and the browser list
- [x] 1.2 An open Making or Ready card reports it. Closing the sheet returns to the Social board
- [x] 1.3 The guide gains a short entry for it, per the drift line

### 2. The summary
- [x] 2.1 Title, topic, format, and the start of the note, within the hand-off's summary limit
- [x] 2.2 Not the file, the inspiration link, the time, or Analytics

### 3. The fields
- [x] 3.1 A Reel offers Hook and Caption. A Post offers Caption. A Story offers nothing yet
- [x] 3.2 A field the editor has locked is not offered
- [x] 3.3 Insert fills the field. A filled field asks before it is replaced. The card's normal save runs

### 4. Tests
- [x] 4.1 The page lists agree. An unknown key still counts as one patient
- [x] 4.2 Insert on a filled Caption asks first
- [x] 4.3 Insert is the same button as the idea sheet, so keyboard reaches it. The panel already fills a narrow screen

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/pages.ts`, `backend/src/services/liora/guide/guide.ts`
- ⚠️ `frontend/lib/liora/page-map.ts`, `frontend/components/liora/HaloSenseHandoff.tsx`
- ⚠️ A Making hand-off under `frontend/components/dashboard/social/`
- ⚠️ `SocialBoard.tsx` or `SocialCardPanel.tsx`
- ⚠️ Tests on both sides

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the `IdeaNoteHandoff` pattern. Do not invent a second hand-off system.
- The URL stays on Social, as it does for the idea page.

---

## ✅ Acceptance & Verification Criteria

- [x] With a Reel open in Making, the panel header says Making card
- [x] A draft can be inserted into Hook and into Caption, and nothing else changes

---

## 🔗 Related Tasks

- [`task-lio-16-idea-note.md`](../../p3-ideas/Tasks/task-lio-16-idea-note.md) — the hand-off this copies
- [`task-lio-34-hook-and-caption-skill.md`](./task-lio-34-hook-and-caption-skill.md) — writes the drafts

---

**Last Updated:** 2026-11-25
**Pattern:** `IdeaNoteHandoff.tsx`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
