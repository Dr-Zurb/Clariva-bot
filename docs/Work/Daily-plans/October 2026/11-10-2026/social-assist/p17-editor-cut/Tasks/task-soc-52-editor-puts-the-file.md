# Task soc-52: The editor puts the next file on the card

## 📋 Task Overview

The editor can put the next file on a Making card handed to their login. That object becomes the card’s file. The card stays in Making. The caption, the schedule, and the handoff stay. The frame mint still does not set the file.

**Program / Phase:** social-assist · Phase 17 (the cut comes back)
**Batch:** [`plan-p17-social-assist-editor-cut-batch.md`](../plan-p17-social-assist-editor-cut-batch.md)
**Execution order:** [`EXECUTION-ORDER-p17-social-assist-editor-cut.md`](./EXECUTION-ORDER-p17-social-assist-editor-cut.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-07. The editor can mint and attach a JPEG, PNG, WebP, MP4, or MOV on a handed card. The card stays in Making. A WebM and another card’s path are refused. The frame mint still does not set the file.

**Change Type:**
- [x] **Update existing** — the doctor’s attach and the editor’s card seat

**Current State:**
- ✅ **What exists:** The doctor can mint an upload for a card and then attach that object as the card’s file. The attach replaces the file and removes the previous object. It does not change the stage, the caption, or the schedule. The editor can play that file and can mint a JPEG frame. The frame mint does not set the file. Another editor, a typed-name card, a suspended login, and a card that has left Making are already refused on the open page.
- ✅ **What's missing:** Nothing in this task. The screen is `soc-53`. The walk is `soc-54`.
- ⚠️ **Notes:** No new migration. `file_path` already exists. Do not rewrite `268`, `277`, `278`, `279`, or `280`. Do not log the path.

**Scope Guard:**
- Expected files touched: the editor file routes, the shared attach, and their tests
- The screen is `soc-53`
- Do not let the frame mint set the card’s file
- Do not log the path
- The doctor’s card routes stay closed to an editor session
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the file on a card this editor was given
- [x] **RLS verified?** Y — service role, and only when the card is handed to this login. No new policy
- [x] **Any PHI in logs?** No. Do not log the path, the title, or the message
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — the previous object is removed the way the doctor’s attach already removes it. The card, the lines, and Resources stay

---

## ✅ Task Breakdown

### 1. The mint
- [x] 1.1 The editor can mint an upload for a Making card handed to their login
- [x] 1.2 The file is a JPEG, PNG, WebP, MP4, or MOV. A video over 100 MB, and a photo over 10 MB, are refused by the check the board already uses
- [x] 1.3 WebM, and anything else that ready check already refuses, is refused
- [x] 1.4 Another editor, a typed-name card, a suspended login, and a card that has left Making are refused

### 2. The attach
- [x] 2.1 The editor can attach the object they just minted. It becomes the card’s file
- [x] 2.2 The card stays in Making. The caption, the schedule, the handoff, the review lines, and Resources stay
- [x] 2.3 The previous object is removed the way the doctor’s attach already removes it. An older cut is not kept
- [x] 2.4 A path that was not minted for this card is refused
- [x] 2.5 The frame mint still does not set the card’s file. The doctor’s routes still reject an editor session
- [x] 2.6 The audit names the upload or the file field. The path is not logged

### 3. Verification
- [x] 3.1 A test attaches an MP4 on a handed card and leaves the card in Making
- [x] 3.2 A test refuses another editor, a WebM, and a path from another card
- [x] 3.3 A test mints a frame JPEG and leaves the card’s file unchanged

---

## 📁 Files to Create/Update

- ⚠️ Editor routes for the mint and the attach, beside the existing editor card reads
- ⚠️ The doctor’s attach, called only after the card is handed to this login
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the editor can replace the file on a card they were given

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-14 and EL-15.
- Reuse the doctor’s mint and attach. Do not build a second store.
- The screen is `soc-53`.
- Do not add a column. Do not take a migration.

---

## ✅ Acceptance & Verification Criteria

- [x] A handed card receives the next file and stays in Making
- [x] The caption, the schedule, and the handoff are unchanged
- [x] The path is not logged
- [x] No new migration

---

## 🔗 Related Tasks

- [`task-soc-46-open-card.md`](../../p15-editor-card/Tasks/task-soc-46-open-card.md)
- [`task-soc-49-editor-sends.md`](../../p16-editor-thread/Tasks/task-soc-49-editor-sends.md)
- [`task-soc-53-review-plays-the-cut.md`](./task-soc-53-review-plays-the-cut.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED
