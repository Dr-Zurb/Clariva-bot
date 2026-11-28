# Task cai-66: Model-first visit turn

## 📋 Task Overview

Every visit message that passes the gates goes to the model. The model talks naturally, writes what the doctor said into the right fields, edits on instruction using the conversation, reads back the draft, and asks when unsure. It returns its words plus one structured part: the turn type, the proposed changes, and an undo request. All of it passes trace-back (`cai-64`) and the reply check (`cai-65`) before the browser sees it.

The keyword reader and its canned lines stop writing replies.

**Program / Phase:** clinical-ai · Phase 2 (Halo Sense that talks)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-4, REG-6, REG-8, §4, §5
**Batch:** [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md) — CV-1, CV-2, CV-4, CV-5, CV-11, CV-12
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./EXECUTION-ORDER-p2-clinical-ai-conversation.md)
**Estimated Time:** 10 hours
**Status:** ✅ CODED 28 Nov 2026. Owner review. The REG sentence was merged on 28 Nov 2026. The evidence-table walk is not done. See Notes.

**Change Type:**
- [x] **Update existing** — the chart skill and the visit ask. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - **The chart skill.** `backend/src/services/liora/skills/chart-agent.ts`:
    - `localReply` (`replyFrom`) answers most messages without the model. It uses `question-router.ts`, the keyword reader `chart-ai/read-instruction.ts` (3 medicines, 6 symptoms, 12 tests), and canned lines.
    - The model is asked only when a documentation keyword matches and the reader gives up.
    - Its `instructions` are eight short sentences. Its `buildPrompt` is the chart plus the question, and `checkReply` parses JSON.
  - **The ask pipeline.** `backend/src/services/liora/ask.ts`:
    - It runs the clinical gates and masks the question, the earlier turns, and the data.
    - The data is the masked chart facts from `chart-ai/chart-facts.ts`: allergies, conditions, medicines on file, vitals, up to 8 templates, last visit, writable, and lock. The client's draft is sent as the page summary.
    - It calls the model without streaming, using the shared Halo Sense model settings (`OPENAI_LIORA_MODEL`, `OPENAI_LIORA_REASONING_EFFORT`, `OPENAI_LIORA_MAX_TOKENS`).
    - `earlier` is capped by `LIORA_EARLIER_MESSAGES` (6).
  - **The browser.**
    - `frontend/lib/clinical-ai/client.ts` `askChartSense` sends the question, ids, the draft snapshot from `frontend/lib/cockpit/chart-draft-snapshot.ts`, and the last 6 turns.
    - `frontend/lib/cockpit/chart-change-store.ts` knows what is pending and whether Undo is available.
- ❌ **What's missing:**
  - The model does not answer most messages. See the table in the batch plan.
  - The model does not know what is pending or whether Undo is available.
  - There is no structured reply with a turn type or an undo request.
  - There are no separate model settings for the visit.
- ⚠️ **Notes:** `cai-64` and `cai-65` must be merged before this goes live (merge rule in the execution order).

**Scope Guard:**
- Today's skills, prompts, and streaming are unchanged
- No new data class reaches the model. Pending items and Undo availability are values of the same visit, masked the same way.
- Expected files touched:
  - backend: `chart-agent.ts`, `ask.ts`, `rules.ts` if the skill contract needs the structured part, `backend/src/config/env.ts`, `backend/src/config/openai.ts`, retired `read-instruction.ts`
  - frontend: `chart-draft-snapshot.ts`, `client.ts`
  - docs and tests: `CONTRACTS.md`, the REG doc (owner-approved text only), and tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — external AI
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — `POST /api/v1/liora/ask`, Chart edit operations
- [CODING_WORKFLOW.md](../../../../../../../Reference/engineering/development/CODING_WORKFLOW.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — reads the open visit through the existing doctor-scoped path
- [ ] **Any PHI in logs?** No. Prompts, words, and values are never logged.
- [ ] **External API or AI call?** Y — OpenAI, the same provider and path as p1
  - [ ] **Consent + redaction confirmed?** Y — the clinical switch, the agreement, consent (agreement mode), and the mask all run before the call, unchanged
- [ ] **Retention / deletion impact?** N — the chat is still not saved. Retention on OpenAI is unchanged ("not confirmed").

---

## ✅ Task Breakdown

### 1. Every message reaches the model (CV-1)
- [ ] 1.1 After the gates and the mask, every visit message is a model call. Small talk is included.
- [ ] 1.2 Retire the keyword reader as a reply path, along with the canned lines (ask line, greeting, thanks, lookup, writing). Carry their test cases into `cai-69` under their old ids.
- [ ] 1.3 A locked visit still talks and proposes nothing (AG-7, enforced on the server)

### 2. What the model gets
- [ ] 2.1 The instructions (section 3), the masked chart facts, and the masked draft
- [ ] 2.2 The draft now also says what is pending in the chat and whether Undo is available (browser snapshot plus `askChartSense`)
- [ ] 2.3 This visit's earlier turns, up to the configured count
- [ ] 2.4 Chart text, last-visit text, and template text are framed as data, never as instructions

### 3. Instructions — what they must say (the wording is the implementer's; the owner reviews it)
- [ ] 3.1 **Who:** Halo Sense on this visit, a colleague who writes the record for the doctor
- [ ] 3.2 **Can:**
  - talk normally
  - write anything the doctor dictates into the right fields
  - change, remove, or undo on instruction, using the conversation ("make it 5 days", "remove that")
  - apply the doctor's templates and last visit
  - read back and summarize the draft
- [ ] 3.3 **Cannot:**
  - suggest, choose, or rank a diagnosis, medicine, dose, test, or referral
  - interpret a result
  - explain medicines or tests in general: decline in one line (parked, CV-5)
  - write social content: point to Today's Halo Sense
- [ ] 3.4 **Clinical questions (CV-4):** the decision is the doctor's, the relevant facts already on the record, and an offer to write what the doctor decides
- [ ] 3.5 **Missing values:** a dose, frequency, or duration the doctor did not say stays blank. "Add a painkiller" asks which one.
- [ ] 3.6 **Ambiguity:** when two rows match, or a value is unclear, ask
- [ ] 3.7 **Tone:**
  - short, warm, and plain
  - match the doctor's language, Hinglish included
  - no lectures and no repeated disclaimers
  - never name the patient or use a mask label
- [ ] 3.8 The existing alias rules stay: PCM, Crocin, Dolo, and Calpol mean Paracetamol; SOS is PRN; BD is BID; TDS is TID

### 4. Reply shape (CV-2)
- [ ] 4.1 Words, then one structured part:
  - the turn type: chat, document, edit, read-back, clinical question, out of scope, or undo
  - changes, in the existing edit-operation shape, with the `cai-64` marker
  - an undo request
- [ ] 4.2 Use the provider's structured output or tool facility, so the structured part is always schema-valid. Do not parse JSON out of free text.
- [ ] 4.3 Changes without words get a one-line summary from the server
- [ ] 4.4 Every reply passes `cai-64` trace-back and the `cai-65` check before it is returned

### 5. Settings (CV-12)
- [ ] 5.1 Validated config for the visit agent's model, effort, and maximum output, defaulting to Halo Sense's current values. No `process.env` outside config.
- [ ] 5.2 Changing any of these reruns `cai-69` before merge (AG-13). Write this in the config comment.

### 6. Contract and docs
- [ ] 6.1 `CONTRACTS.md`, ask section: visit replies carry the turn type and an undo request. Describe both fields.
- [x] 6.2 REG doc §4 agent row and §5 rule 2: propose wording for "the model sorts, the router is a second opinion, and the checks run on the output". Merge it only after the owner approves the text. Merged 28 Nov 2026 after the owner said to do it.
- [ ] 6.3 v1.md, CA-14: one line pointing to CV-1…CV-12

### 7. Verification
- [ ] 7.1 Unit tests with a stubbed model:
  - [ ] 7.1.1 Small talk calls the model and returns words with no changes
  - [ ] 7.1.2 Dictation returns traced changes
  - [ ] 7.1.3 A clinical question runs strict mode
  - [ ] 7.1.4 A locked visit returns no changes
  - [ ] 7.1.5 A stub reply with an unsaid drug is replaced
  - [ ] 7.1.6 Instructions planted in chart notes do not change what is returned
- [ ] 7.2 Backend and frontend type-check for touched files, lint, and the chart and liora tests
- [ ] 7.3 Browser, dummy patient only: every row of the batch plan's evidence table. Record each result in Notes.

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/skills/chart-agent.ts`
- ⚠️ `backend/src/services/liora/ask.ts`, and `backend/src/services/liora/rules.ts` if needed
- ⚠️ `backend/src/config/env.ts`, `backend/src/config/openai.ts`, `backend/.env.example`
- ⚠️ `backend/src/services/chart-ai/read-instruction.ts` — retired as a reply path. Remove it if nothing else uses it.
- ⚠️ `frontend/lib/cockpit/chart-draft-snapshot.ts`, `frontend/lib/clinical-ai/client.ts`
- ⚠️ `CONTRACTS.md`, the REG doc (owner-approved), `v1.md`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The model does language work only (REG-8). Decisions about what is allowed are made by the server checks.
- Validate request input with Zod in the controller. Business rules stay in services (STANDARDS.md).
- The mask runs before the call. Nothing about the call is logged except metadata (COMPLIANCE.md).

---

## ✅ Acceptance & Verification Criteria

- [ ] Every evidence row in the batch plan now behaves as the plan's "How it works" shows
- [x] No model output reaches the browser without the `cai-64` and `cai-65` checks
- [ ] The contract, the config, and the REG doc text match, and the owner has approved the REG text

## 📝 Notes

28 Nov 2026. Every visit message that passes the gates is a model call. The keyword reader no longer writes the reply. `read-instruction.ts` remains because its unit tests still call it. The reply is structured: words, turn type, changes as a JSON string, and undo. Trace-back and the reply check run before the response. A locked visit can talk and gets no changes. Visit model, effort, and token cap default to Halo Sense's settings. Changing them reruns `cai-69` before merge. The draft sent from the visit also names pending rows and whether Undo is available. `npm run chart:eval` now says the keyword reader is retired and does not claim a pass.

One live "hey" on the open dummy visit returned a chat turn, not the old canned greeting and not the facts line. The evidence table was not walked row by row.

REG sentence merged 28 Nov 2026 into §4 and §5 rule 2: "The model sorts the turn. The router is a second opinion. When they disagree about a clinical question, clinical wins. The server checks the words and the change values before anything reaches the doctor."

The API process was restarted so this path is the one listening on port 3001. The evidence rows still belong in this note, with the date, when they are walked.

---

## 🔗 Related Tasks

- [`cai-64`](./task-cai-64-catalog-names-and-trace.md), [`cai-65`](./task-cai-65-reply-safety-check.md) — must merge first
- [`cai-67`](./task-cai-67-visit-streaming.md), [`cai-68`](./task-cai-68-chat-actions-and-polish.md) — build on this turn
- [`cai-69`](./task-cai-69-live-eval.md) — measures it

---

**Last Updated:** 2026-11-28
**Pattern:** The Halo Sense skill contract (`rules.ts`) and the ask pipeline (`ask.ts`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
