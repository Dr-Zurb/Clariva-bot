# Task lio-48: "More" continues the list

## 📋 Task Overview

After a title list, "more", "5 more", "different ones", "in Hindi", **More like these**, or **Shorter titles** should continue that list with new titles. The server must know which titles this chat has already shown, so none repeats.

**Program / Phase:** liora · Phase 10 (smart ideas)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-7
**Batch:** [`plan-p10-liora-smart-ideas-batch.md`](../plan-p10-liora-smart-ideas-batch.md) — SI-3, SI-4, SI-5
**Execution order:** [`EXECUTION-ORDER-p10-liora-smart-ideas.md`](./EXECUTION-ORDER-p10-liora-smart-ideas.md)
**Estimated Time:** 4 hours
**Status:** Coded 25 Nov 2026. The ask sends `shown`. A follow-up continues the list. More than 40 shown titles is rejected.

**Change Type:**
- [x] **Update existing** — the ask request, the panel, and the title checks. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** On the Social board the panel sends `titles` (the titles in Ideas, from the idea bridge) with each ask. Earlier lines carry each reply's `text`, so a past list reaches the model only as numbered text. The title skill de-duplicates against the Ideas titles (`avoid`, bounded by `IDEA_AVOID_MAX`).
- ❌ **What's missing:** The titles shown in this chat, sent and de-duplicated, and follow-ups that keep the list going.
- ⚠️ **Notes:** The owner approved the `CONTRACTS.md` wording on 25 Nov 2026. `shown` is optional, at most 40 strings, each at most 200 characters, newest list first. More than 40 is rejected. The server does not store them.

**Scope Guard:**
- Expected files touched: `frontend/lib/liora/api.ts`, `HaloSensePanel.tsx`, the Liora controller's Zod schema, `answer.ts`, the title checks, tests, `CONTRACTS.md`
- The shown titles are bounded and never logged

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — titles this doctor has already seen
- [ ] **RLS verified?** Y — doctor only
- [ ] **Any PHI in logs?** No. Titles go through the mask like any text
- [ ] **External API or AI call?** Y — the same ask
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** N — nothing stored

---

## ✅ Task Breakdown

### 1. The request
- [ ] 1.1 The panel sends the titles shown in this chat, newest first, bounded like the Ideas list
- [ ] 1.2 The controller validates it with Zod. `CONTRACTS.md` documents the field and its bound

### 2. Continuing
- [ ] 2.1 A follow-up after a list returns new titles. A number in it sets the count, up to 20
- [ ] 2.2 "In Hindi" or another language changes the language of the next titles
- [ ] 2.3 **Shorter titles** returns shorter versions of the last list
- [ ] 2.4 No title repeats one shown in this chat or already in Ideas

### 3. Tests
- [ ] 3.1 "i need more" after five titles returns five new ones, with no repeat
- [ ] 3.2 "5 more in Hindi" returns five Hindi titles
- [ ] 3.3 The request with too many shown titles is trimmed or refused, as documented

---

## 📁 Files to Create/Update

- ⚠️ `frontend/lib/liora/api.ts`, `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ `backend/src/controllers/liora-controller.ts`, `backend/src/services/liora/answer.ts`, the title checks
- ⚠️ Tests, eval cases, `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Consume the request shape from `CONTRACTS.md`. Update it in the same change.

---

## ✅ Acceptance & Verification Criteria

- [x] Two lists in a row share no title

---

## 🔗 Related Tasks

- [`task-lio-47-coach-lists-titles.md`](./task-lio-47-coach-lists-titles.md)
- [`task-lio-43-follow-up-buttons.md`](../../p9-chat-feel/Tasks/task-lio-43-follow-up-buttons.md) — the buttons that send these follow-ups

---

**Last Updated:** 2026-11-25
**Pattern:** The `titles` field on the ask from `lio-20`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
