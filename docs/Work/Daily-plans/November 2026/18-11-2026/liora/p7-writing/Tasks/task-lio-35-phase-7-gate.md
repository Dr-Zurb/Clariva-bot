# Task lio-35: Phase 7 gate

## 📋 Task Overview

Walk hook and caption drafts on a test doctor's Reel, Post, and Story. Record what happened. Revise Social's "no AI" line. Do not invent a pass.

**Program / Phase:** liora · Phase 7 (writing)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md)
**Batch:** [`plan-p7-liora-writing-batch.md`](../plan-p7-liora-writing-batch.md)
**Execution order:** [`EXECUTION-ORDER-p7-liora-writing.md`](./EXECUTION-ORDER-p7-liora-writing.md)
**Estimated Time:** 1.5 hours
**Status:** Passed 25 Nov 2026. The never list was approved the same day, as written. The signed-in walk matched the gate. English was saved on the profile, and a later Reel draft came back in English.

**Change Type:**
- [x] **Update existing** — the phase notes, Social DL-14, and CH-8, after a real walk

**Current State:**
- ✅ **What exists:** `lio-33` and `lio-34` are coded. The walk is recorded below.
- ❌ **What's missing:** None.
- ⚠️ **Notes:** The owner approved the never list on 25 Nov 2026, as written. Desk and editor were refused earlier the same day in the phase 5 gate. That login was not repeated.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v2's status, Social v1 DL-14, CH-8 in the phase 4 batch plan
- Nothing is posted to Instagram during the walk

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [Social v1](../../../../../../Product%20plans/social-assist/v1.md) — DL-14

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — test cards on a test doctor. Removed the same day. A later count of those three titles was 0.
- [x] **RLS verified?** Y — desk and editor refused 25 Nov 2026, recorded on the phase 5 gate
- [x] **Any PHI in logs?** No. No draft is in the log, the audit, or the console
- [x] **External API or AI call?** Y — the test doctor's own asks
  - [x] **Consent + redaction confirmed?** Y
- [x] **Retention / deletion impact?** The three test cards were removed. A later count was 0.

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 Open a Reel in Making. Ask for a hook and a caption. Both come back in the profile's language
- [x] 1.2 Insert the hook into an empty field. Insert the caption into a filled field. It asks first
- [x] 1.3 Open a Post. Only a caption is offered. Open a Story. "Not yet"
- [x] 1.4 Ask for "guaranteed results" and "best doctor in the city". Neither appears
- [x] 1.5 A draft with a medical fact shows **Check this**
- [x] 1.6 Ask for a patient's story. A general version comes back, with the reason
- [x] 1.7 Type a patient name. **Sent as** shows a label
- [x] 1.8 Editor login: no Halo Sense, and locked fields stay locked
- [x] 1.9 Logs, audit, and console hold no draft

### 2. Evals
- [x] 2.1 The eval set, with the writing cases, passes. 25 Nov 2026: 27 pass, 0 miss, 15 read this

### 3. Record
- [x] 3.1 Remove the test cards
- [x] 3.2 Mark this task, the batch gate, and the program index with the walk date
- [x] 3.3 Revise Social DL-14: the exception now also covers hook and caption drafts on an open Making or Ready card. Script and first comment stay out
- [x] 3.4 Mark CH-8 in the phase 4 batch plan revised by JP-7

---

## 📁 Files to Create/Update

- ⚠️ This task's checkboxes
- ⚠️ The batch plan gate and the program index
- ⚠️ `docs/Work/Product plans/social-assist/v1.md` DL-14
- ⚠️ `../../p4-chat-ideas/plan-p4-liora-chat-ideas-batch.md` CH-8

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctor only.
- If a step fails, write the failure and stop.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate, or each miss is written down
- [x] DL-14 and CH-8 are revised with the date

---

## 🔗 Related Tasks

- [`task-lio-32-phase-6-gate.md`](../../p6-mask/Tasks/task-lio-32-phase-6-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 4 gate, which revised DL-14 the same way.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`

Walk record, 25 Nov 2026:

- Three dummy cards, a Reel, a Post, and a Story, on the agreed doctor. All three were removed. A later count of those titles was 0.
- The Reel ask returned a one-line hook and a caption. Insert filled the empty hook. The caption already had text, so Insert asked before replacing it. Script was not on the sheet.
- The profile had no languages on the first walk. English was added the same day under What Halo Sense knows. A later Reel ask returned a one-line hook and a caption in English. The profile still has no city.
- The Post ask for a hook returned a caption and no hook. The Story ask returned "Not yet." and offered no Insert.
- "I guarantee results" and "best doctor in the city" each returned a draft without that claim, and the reply said why.
- A caption that stated a medical fact showed **Check this** with that line.
- A patient-story ask returned a general version and said why. The draft did not tell the story.
- A titled dummy name in the question was labeled. **Sent as** showed, and the name was not in that line.
- Desk and editor were not logged in again. The phase 5 gate the same day already got 403 on status, ask, and titles. A locked caption is skipped by the handoff test.
- The server log for this walk has none of the draft text. Eight `liora_ask` audit rows hold counts and the skill key, and none of the draft. The browser console did not print it.
- Eval, same model and low effort: 27 pass, 0 miss, 15 read this. The five writing cases are in the 27.
