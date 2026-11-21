# Task soc-57: The card refuses what the check left off

## 📋 Task Overview

Each editor action checks the matching box. **Write** may change the script. **Cut** may see the file and the thread, and may put the next cut on the card. **Schedule** may change the phone caption and propose a time. Without the box, the action is refused. **Mark ready** and **Post** stay refused for every mix.

**Program / Phase:** social-assist · Phase 18 (what the editor may do)
**Batch:** [`plan-p18-social-assist-editor-powers-batch.md`](../plan-p18-social-assist-editor-powers-batch.md)
**Execution order:** [`EXECUTION-ORDER-p18-social-assist-editor-powers.md`](./EXECUTION-ORDER-p18-social-assist-editor-powers.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-11. Cut is required for the file and the thread. Write saves the script. Schedule saves the caption and a time. The card stays in Making.

**Change Type:**
- [x] **Update existing** — the editor card routes

**Current State:**
- ✅ **What exists:** A handed Making card can be opened, and its file, scraps, and frames can be played, by the editor it was handed to. That editor can send a review line and can replace the file. The card stays in Making. The caption is not changed by the next cut. The doctor’s routes still reject an editor session. **Mark ready** and **Post** are not on the editor’s routes. The publish job selects Ready cards only.
- ❌ **What's missing:** A check that the login has **Write**, **Cut**, or **Schedule** for the action. A way for **Write** to save the script, and for **Schedule** to save the caption and the time.
- ⚠️ **Notes:** Depends on `soc-55`. An empty job list means **Cut**, so the file routes that already work keep working. Do not change the publish scan. A time on a Making card must not enter it. Do not log the path, the note, the caption, or the script.

**Scope Guard:**
- Expected files touched: the editor card routes, the words and time they may write, and their tests
- The sheet is `soc-58`
- Do not add a route for **Mark ready** or **Post**
- Do not let the editor change the stage, the handoff, or the note
- The doctor’s routes stay closed to an editor session
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the script, the caption, the time, and the file on a card this editor was given. The note can name a patient. The file can be a patient
- [x] **RLS verified?** Y — service role, and only when the card is handed to this login and the check is on. No new policy
- [x] **Any PHI in logs?** No. Do not log the path, the note, the caption, the script, or the title
- [x] **External API or AI call?** N — nothing is sent to Instagram
- [x] **Retention / deletion impact?** N — this task does not delete the card or the file

---

## ✅ Task Breakdown

### 1. Cut
- [ ] 1.1 The file, a scrap, and a frame are returned only when **Cut** is on
- [ ] 1.2 A review line, a review frame, and the next cut are accepted only when **Cut** is on
- [ ] 1.3 Without **Cut**, no file address is returned
- [ ] 1.4 An empty job list still counts as **Cut**
- [ ] 1.5 Another editor, a typed-name card, a suspended login, and a card that has left Making stay refused

### 2. Write
- [ ] 2.1 **Write** may change the script fields the Making sheet already has
- [ ] 2.2 **Write** may not change the phone caption, the time, the note, the stage, or the handoff
- [ ] 2.3 Without **Write**, a script save is refused

### 3. Schedule
- [ ] 3.1 **Schedule** may change the phone caption and the time the post would go out
- [ ] 3.2 The card stays in Making. The handoff stays. The note stays
- [ ] 3.3 Without **Schedule**, a caption save and a time save are refused
- [ ] 3.4 The publish scan is unchanged. It still selects Ready cards only

### 4. Verification
- [ ] 4.1 A test with **Cut** only still replaces the file and still refuses a script save and a time save
- [ ] 4.2 A test with **Write** only saves the script and is refused a file address
- [ ] 4.3 A test with **Schedule** saves a time, leaves the card in Making, and does not send
- [ ] 4.4 A test refuses **Mark ready** and **Post** for a login that has all three checks

---

## 📁 Files to Create/Update

- ⚠️ The editor card routes that already play the file, send a line, and replace the file
- ⚠️ A words save and a time save on those routes, limited to the fields in EL-19
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — which check each editor action requires

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-19, EL-20, and EL-21.
- The list of cards stays thin. It still does not include the note, the caption, or the thread.
- Opening the card may still return the words, so Draft can show them. The file address is a separate read, and it requires **Cut**.
- Do not change the publish scan to “honor” a time on a Making card.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each action matches the check in EL-19
- [ ] A proposed time does not send
- [ ] **Mark ready** and **Post** stay refused
- [ ] Logs contain no path, note, caption, or script

---

## 🔗 Related Tasks

- [`task-soc-55-editor-powers.md`](./task-soc-55-editor-powers.md) — where the checks are stored
- [`task-soc-58-sheet-locks.md`](./task-soc-58-sheet-locks.md) — the locks that match these refusals
- [Phase 17](../../p17-editor-cut/) — the next cut this task keeps for **Cut**

---

**Last Updated:** 2026-11-11
**Pattern:** The editor seat that already checks the handoff, plus the three checks
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
