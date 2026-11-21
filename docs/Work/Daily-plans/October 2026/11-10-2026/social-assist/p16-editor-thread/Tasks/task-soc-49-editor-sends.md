# Task soc-49: The editor sends on the card they were given

## 📋 Task Overview

The editor can read the thread and send one line on a Making card handed to their login. The route records them as the editor. A frame is a JPEG of the file under review and does not replace the card’s file.

**Program / Phase:** social-assist · Phase 16 (the editor replies)
**Batch:** [`plan-p16-social-assist-editor-thread-batch.md`](../plan-p16-social-assist-editor-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p16-social-assist-editor-thread.md`](./EXECUTION-ORDER-p16-social-assist-editor-thread.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-07. The editor can list and send on a handed card. A frame JPEG does not set the card’s file.

**Change Type:**
- [x] **Update existing** — the doctor’s turn save and the editor’s card read

**Current State:**
- ✅ **What exists:** The doctor can list and add lines on a Making card that has been handed over. The editor can open that card’s file and Resources when it was handed to them. Another editor is refused. The doctor’s upload can mint a JPEG under the card without setting the card’s file.
- ❌ **What's missing:** The editor has no thread read and no send. They cannot mint the JPEG a frame needs.
- ⚠️ **Notes:** The route sets the role. The body must not be able to store the line as the doctor. Do not attach a new file to the card.

**Scope Guard:**
- Expected files touched: the editor thread routes, the shared turn save, the editor still mint, and their tests
- Do not set the card’s file. That is phase 17
- Do not log the message text or a file path
- The doctor’s card routes stay closed to an editor session
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — lines, and a JPEG of a frame, on a card this editor was given
- [x] **RLS verified?** Y — service role, and only when the card is handed to this login. No new policy
- [x] **Any PHI in logs?** No. Do not log the message, the title, or a path
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — clearing the handoff still deletes the lines

---

## ✅ Task Breakdown

### 1. The read
- [x] 1.1 The editor can list the lines on a Making card handed to their login
- [x] 1.2 Each line includes the stored role, the words, the times, the frames, and a Resource pointer
- [x] 1.3 The list does not include the note, the caption, or visit counts
- [x] 1.4 Another editor, a typed-name card, and a suspended login are refused

### 2. The send
- [x] 2.1 The editor can send the same instruction the doctor can: words, times in the sentence, up to six frames, and one Resource already on the card
- [x] 2.2 The saved line records the editor. A body that names the doctor is refused
- [x] 2.3 A frame JPEG is minted the way the doctor’s still is minted. The card’s file is unchanged
- [x] 2.4 A video, or any call that sets the card’s file, is refused
- [x] 2.5 The doctor’s routes still reject an editor session

### 3. Verification
- [x] 3.1 A test saves an editor line and returns it as the editor
- [x] 3.2 A test refuses another editor and a body that names the doctor
- [x] 3.3 A test mints a JPEG and does not change the card’s file

---

## 📁 Files to Create/Update

- ⚠️ Editor routes for the thread on one handed card, beside the existing editor card reads
- ⚠️ The shared turn save, called with the role set by the route
- ⚠️ A JPEG mint for a frame that does not attach the card’s file
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-11 and EL-13.
- Reuse the doctor’s turn save and the existing still mint. Do not build a second message store.
- The screen is `soc-50`.
- Do not upload the next cut.

---

## ✅ Acceptance & Verification Criteria

- [x] The editor can read and send on the card they were given
- [x] The line records the editor, not a name or an email
- [x] The card’s file is unchanged

---

## 🔗 Related Tasks

- [`task-soc-48-who-wrote-the-line.md`](./task-soc-48-who-wrote-the-line.md)
- [`task-soc-46-open-card.md`](../../p15-editor-card/Tasks/task-soc-46-open-card.md)
- [`task-soc-50-two-sides.md`](./task-soc-50-two-sides.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED
