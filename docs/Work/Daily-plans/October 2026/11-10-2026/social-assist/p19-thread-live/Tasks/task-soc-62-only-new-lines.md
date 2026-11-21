# Task soc-62: Ask only for new lines, and keep the pictures

## 📋 Task Overview

Both turn list routes take an optional `after` time and return only the lines from then on. A catch-up asks for the lines after the newest one on screen. A line already on screen keeps the copy it has, so its frame links do not change and the browser does not download the pictures again. A picture whose link has expired gets a fresh link once.

**Program / Phase:** social-assist · Phase 19 (every line arrives)
**Batch:** [`plan-p19-social-assist-thread-live-batch.md`](../plan-p19-social-assist-thread-live-batch.md)
**Execution order:** [`EXECUTION-ORDER-p19-social-assist-thread-live.md`](./EXECUTION-ORDER-p19-social-assist-thread-live.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-12. Both list routes take an optional `after`. A line already on screen keeps its copy, so its pictures are not downloaded again. A picture that fails to load is signed again once.

**Change Type:**
- [x] **Update existing** — both turn list routes, the merge, and the sheet’s loader

**Current State:**
- ✅ **What exists:** `GET /api/v1/social/cards/:id/turns` and `GET /api/v1/editor/cards/:id/turns` return the whole thread. `readCardTurns` in `social-card-service.ts` signs every frame on every call, and a link lasts an hour. `mergeReviewTurns` in `review-thread.ts` replaces a line that has the same id.
- ❌ **What's missing:** An `after` on both routes. A merge that keeps the copy on screen. A fresh link for a picture that fails to load.
- ⚠️ **Notes:** Every reload today changes every frame link, so each check downloads every picture again. Supabase is on the free plan. A saved line is never edited, so keeping the copy on screen loses nothing.

**Scope Guard:**
- Expected files touched: the two turn list controllers, `readCardTurns` and the two list functions in `social-card-service.ts`, their tests, `CONTRACTS.md`, the two list calls in `social-cards.ts`, `review-thread.ts`, `SocialCardReview.tsx`, `ReviewStill.tsx` if the picture’s load error lives there, and their tests
- This task crosses the API and the sheet on purpose. It does not touch the database schema
- The access checks on both routes stay exactly as they are

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — reads only
- [x] **RLS verified?** Y — no change. The service role reads after the same checks as today
- [x] **Any PHI in logs?** No. Do not log the message or the frame path
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The server
- [ ] 1.1 Both list routes accept an optional `after`, an ISO time, checked with Zod in the controller. A bad value is a `ValidationError`
- [ ] 1.2 With `after`, the list returns lines created at or after that time. A line saved in the same millisecond is not lost. The sheet merges by id
- [ ] 1.3 Without `after`, the list is the whole thread, as today
- [ ] 1.4 The doctor still needs the card handed over and in Making. The editor still needs the card handed to them and the Cut check
- [ ] 1.5 `CONTRACTS.md` names `after` on both routes

### 2. The sheet
- [ ] 2.1 The first load asks for the whole thread
- [ ] 2.2 A catch-up asks for the lines after the newest saved line on screen
- [ ] 2.3 A line whose id is already on screen keeps the copy on screen
- [ ] 2.4 A picture that fails to load gets a fresh link once. One broken picture does not start a reload loop

### 3. Verification
- [ ] 3.1 A controller test refuses a bad `after`
- [ ] 3.2 A service test returns only the newer lines, and includes a line at exactly `after`
- [ ] 3.3 A service test still refuses another editor’s card and a card that is not handed over
- [ ] 3.4 A merge test keeps the first copy when the same id arrives again
- [ ] 3.5 A sheet test sends `after` on a catch-up and not on the first load
- [ ] 3.6 Walk: Network shows no second download of a picture during ten checks

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/controllers/social-card-controller.ts` — the doctor’s list handler
- ⚠️ `backend/src/controllers/editor-card-controller.ts` — the editor’s list handler
- ⚠️ `backend/src/services/social-card-service.ts` — `readCardTurns`, `listSocialCardTurns`, `listEditorCardTurns`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts` and the controller tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts` — `listSocialCardTurns`, `listEditorCardTurns`
- ⚠️ `frontend/components/dashboard/social/review-thread.ts`
- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ The editor’s `loadTurns` in `SocialCardPanel.tsx`, only if the time has to be passed through

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-9 and CH-12.
- `after` is optional and additive. Existing callers keep working.
- Controllers validate and call the service. The filter lives in the service.
- Do not cache signed links on the server.

---

## ✅ Acceptance & Verification Criteria

- [ ] A catch-up downloads only the new lines and their pictures
- [ ] A sheet open for more than an hour still shows its pictures
- [ ] Both routes refuse exactly what they refused before

---

## 🔗 Related Tasks

- [`task-soc-61-catch-up.md`](./task-soc-61-catch-up.md) — the checks that call this
- [`task-soc-60-live-carries-login.md`](./task-soc-60-live-carries-login.md) — the wake that calls this

---

**Last Updated:** 2026-11-12
**Pattern:** The existing turn list, with an optional time
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
