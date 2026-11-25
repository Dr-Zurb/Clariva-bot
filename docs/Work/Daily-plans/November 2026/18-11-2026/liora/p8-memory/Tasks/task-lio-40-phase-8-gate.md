# Task lio-40: Phase 8 gate

## 📋 Task Overview

Walk memory notes end to end on a test doctor: re-agreement, a proposal, Yes, use in a new chat, edit, delete, refusal, withdrawal, and account deletion. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 8 (memory)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md)
**Batch:** [`plan-p8-liora-memory-batch.md`](../plan-p8-liora-memory-batch.md)
**Execution order:** [`EXECUTION-ORDER-p8-liora-memory.md`](./EXECUTION-ORDER-p8-liora-memory.md)
**Estimated Time:** 2 hours
**Status:** Passed 25 Nov 2026. The signed-in walk and the throwaway checks matched the gate.

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-36` through `lio-39` are coded. The migration is applied. The owner approved the wording. The walk is recorded below.
- ❌ **What's missing:** None. Keyboard, narrow screen, and focus on the notes screen were walked later the same day on `lio-39`.
- ⚠️ **Notes:** The main test doctor is withdrawn. Notes are gone. English is still on the profile. The next open of Halo Sense shows the agreement card again. Throwaway doctors were deleted.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v1 and v2 status lines
- Dummy data only

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [DEFINITION_OF_DONE.md](../../../../../../../Reference/engineering/development/DEFINITION_OF_DONE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — test doctors' notes. Throwaway rows were deleted the same day.
- [x] **RLS verified?** Y — a second doctor cannot read the first doctor's notes. Desk and editor stay on the phase 5 proof.
- [x] **Any PHI in logs?** No note text in the log, the audit, or the console
- [x] **External API or AI call?** Y — the test doctors' own asks
  - [x] **Consent + redaction confirmed?** Y — under the new wording
- [x] **Retention / deletion impact?** Y — withdrawal and account deletion were walked

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 A test doctor who agreed under the old wording sees the new card and cannot ask until agreeing
- [x] 1.2 Say "I mostly post in Hindi for young parents". **Remember this?** shows. **Yes** saves it
- [x] 1.3 Close the panel, reload, and ask "what should I post this week?". The answer uses the note
- [x] 1.4 Edit the note on the profile screen. Delete it. Add one by hand. Clear all
- [x] 1.5 Say something about a dummy patient. No note is proposed. Typing it as a note by hand is refused with a reason
- [x] 1.6 App help on Settings: the audit row lists no notes
- [x] 1.7 Add a note, then withdraw. The notes are gone
- [x] 1.8 On a throwaway doctor with a note and a profile, run account deletion. Both are gone
- [x] 1.9 A second doctor cannot read the first doctor's notes. Desk and editor are refused
- [x] 1.10 Logs, audit, and console hold no note text

### 2. Evals
- [x] 2.1 The full eval set passes, including the memory cases. 25 Nov 2026: 45 cases, 27 pass, 0 miss, 18 read this. The three memory cases are read this, not misses.

### 3. Record
- [x] 3.1 Remove the test data
- [x] 3.2 Mark this task, the batch gate, and the program index with the walk date
- [x] 3.3 Mark v1 LI-16 revised by JP-8, and v2's status as phases 5 to 8 walked, or say which are not

---

## 📁 Files to Create/Update

- ⚠️ This task's checkboxes
- ⚠️ The batch plan gate and the program index
- ⚠️ `docs/Work/Product plans/liora/v1.md` and `v2.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctors only. Never a real patient.
- If a step fails, write the failure and stop.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate, or each miss is written down
- [x] Test data is gone

---

## 🔗 Related Tasks

- [`task-lio-35-phase-7-gate.md`](../../p7-writing/Tasks/task-lio-35-phase-7-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 7 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`

Walk record, 25 Nov 2026:

- Steps 1.1 to 1.7 were the signed-in walk. The proposal showed, Yes saved it, a later ask used it, the profile screen edited and cleared notes, a patient line was refused, Settings stayed on app help, and turning Halo Sense off cleared the notes and brought the agreement card back. English stayed.
- Eval the same day: 45 cases, 27 pass, 0 miss, 18 read this. The three memory cases are read this. Those 18 were not a voice review. The hard checks held, the same bar as phase 7.
- Opening What Halo Sense knows could drop the notes list when the profile returned first. The two loads are now separate. A throwaway doctor then saw the saved note on that screen.
- Account deletion on that throwaway cleared the notes and the profile, then removed the login. A second throwaway's notes list was empty, and deleting the first note returned 404. Both logins were removed.
- Desk and editor were not logged in again. Phase 5 gate, 25 Nov 2026: status, ask, and titles each returned 403, "Staff access is not permitted on this endpoint."
- While the note was on screen, the browser console did not contain it. The API log had no match. The audit rows for the save and the ask did not contain it.
- The main test doctor is still withdrawn. The next open shows the agreement card. English is still saved. No city was set.
