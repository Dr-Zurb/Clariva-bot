# Task lio-42: Formatted replies

## 📋 Task Overview

Halo Sense often answers with numbered lists and bold words, and the panel shows the raw characters. Render a small, safe set of formatting in her replies. Never HTML.

**Program / Phase:** liora · Phase 9 (chat feel)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-2
**Batch:** [`plan-p9-liora-chat-feel-batch.md`](../plan-p9-liora-chat-feel-batch.md) — CF-3
**Execution order:** [`EXECUTION-ORDER-p9-liora-chat-feel.md`](./EXECUTION-ORDER-p9-liora-chat-feel.md)
**Estimated Time:** 3 hours
**Status:** Coded 25 Nov 2026. A small renderer in the repo. No markdown library.

**Change Type:**
- [x] **Create new** — a reply renderer
- [x] **Update existing** — the panel's reply body. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Every reply's `text` renders as one `<p className="whitespace-pre-wrap">`. The talk test "shows text as text…" proves `<img src=x onerror=alert(1)>` renders as text and no `<img>` appears. There is no markdown library in `frontend/package.json`.
- ❌ **What's missing:** Paragraphs, bold, italics, and lists.
- ⚠️ **Notes:** Choice: a small renderer in `frontend/components/liora/reply-text.tsx`. No library. The set is paragraphs, bold, italics, and lists, and the renderer builds React elements, so a reply cannot become HTML.

**Scope Guard:**
- Expected files touched: a new renderer under `frontend/components/liora/`, `HaloSensePanel.tsx`, tests, `package.json` only if a library is chosen
- Doctor messages, drafts, hooks, and notes stay plain text. Only her reply `text` is formatted
- No `dangerouslySetInnerHTML`

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — display only
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. What it renders
- [ ] 1.1 Blank lines split paragraphs. Single line breaks stay
- [ ] 1.2 `**bold**` and `*italics*`
- [ ] 1.3 Lines starting `- ` or `* ` become a bulleted list. Lines starting `1. ` become a numbered list
- [ ] 1.4 Anything else, including HTML, links, images, headings, and code fences, shows exactly as typed

### 2. Where
- [ ] 2.1 Her reply `text` in the chat uses it
- [ ] 2.2 **Copy reply** still copies the raw text

### 3. Quality
- [ ] 3.1 Lists are readable at phone width, with the panel's text colours in light and dark
- [ ] 3.2 A screen reader hears a list as a list

### 4. Tests
- [ ] 4.1 The `<img>` test still passes, and a `<script>` line also shows as text
- [ ] 4.2 A reply with a numbered list renders `<ol>` with the right items
- [ ] 4.3 Bold and italics render. An unclosed `**` shows as typed

---

## 📁 Files to Create/Update

- ⚠️ New renderer under `frontend/components/liora/`
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Build React elements, never an HTML string.
- Use the panel's existing text classes and tokens. No new colours.

---

## ✅ Acceptance & Verification Criteria

- [ ] A list shows as a list, and HTML never renders

---

## 🔗 Related Tasks

- [`task-lio-44-pick-titles.md`](./task-lio-44-pick-titles.md) — title lists render as tick boxes instead

---

**Last Updated:** 2026-11-25
**Pattern:** The panel's reply body.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
