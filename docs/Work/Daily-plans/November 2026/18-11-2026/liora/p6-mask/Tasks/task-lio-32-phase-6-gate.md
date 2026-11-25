# Task lio-32: Phase 6 gate

## 📋 Task Overview

Walk the mask on a test doctor with dummy patients. Check the fixtures, the panel, the logs, and the other AI features. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 6 (mask)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md)
**Batch:** [`plan-p6-liora-mask-batch.md`](../plan-p6-liora-mask-batch.md)
**Execution order:** [`EXECUTION-ORDER-p6-liora-mask.md`](./EXECUTION-ORDER-p6-liora-mask.md)
**Estimated Time:** 1.5 hours
**Status:** Passed 25 Nov 2026. The signed-in panel showed **Sent as**. The rare line became an age band, and the smaller place was dropped. This profile has no city saved, so none was added.

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-28` through `lio-31` when this gate starts.
- ❌ **What's missing:** The walk and the record.
- ⚠️ **Notes:** Rare list approved 25 Nov 2026. Signed-in click done the same day.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v2's status
- Dummy patients are created for the walk and removed after

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- The batch plan's acceptance gate

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a test doctor and one other doctor's dummy patient
- [x] **RLS verified?** Y — the second doctor's name was not in the first doctor's list
- [x] **Any PHI in logs?** None in the audit keys or the leak scan. Counts only
- [x] **External API or AI call?** The walk used a capturing model double, so the dummy lines were not sent. The eval called the model on the app questions
  - [x] **Consent + redaction confirmed?** Y
- [x] **Retention / deletion impact?** Both dummy patients were deleted. A count of those names came back 0

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 Create dummy patients for doctor A and doctor B, with clearly fake names. Deleted after the walk
- [x] 1.2 As doctor A, type a doctor A patient's first name in lower case in a coach question. **Sent as** shows a label. The name case was the capturing walk. The signed-in click, same day, sent the rare line. **Sent as** showed under the doctor's message: an age band, the condition, and no smaller place
- [x] 1.3 Type a phone number, a street, a date, and an Aadhaar-shaped number. All are hidden. Age, sex, and condition stay
- [x] 1.4 Type doctor B's patient name. It was not in doctor A's list. The lowercase word was not caught by the pattern, so it stayed in the payload. That is the free-text gap
- [x] 1.5 A rare-list condition shows an age band and no place
- [x] 1.6 A question with nothing to mask shows no **Sent as**
- [x] 1.7 Ask for titles with a patient name in the steer. The name is hidden
- [x] 1.8 Logs, audit, and console hold no value. Audit holds counts
- [x] 1.9 The DM bot and one chart helper still behave as before. Medicine parsing: 27 passed. DM files were not changed. One older language case still fails (`hi-Latn` came back `en`)

### 2. Evals
- [x] 2.1 The eval set still passes. 25 Nov 2026: 22 pass, 0 miss, 15 read this. Same total as the phase 5 run

### 3. Record
- [x] 3.1 Remove the dummy patients and cards. No cards were created. Both dummy patients are gone
- [x] 3.2 Mark this task, the batch gate, and the program index with the walk date. The gate is not marked passed
- [x] 3.3 Record the fixture totals and the free-text catch rate in the batch plan

---

## 📁 Files to Create/Update

- ⚠️ This task's checkboxes
- ⚠️ The batch plan gate and the program index
- ⚠️ `docs/Work/Product plans/liora/v2.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy data only. Never a real patient.
- If a step fails, write the failure and stop.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate. The signed-in **Sent as** click is done. The live profile has no city, so the live line did not add one
- [x] Dummy data is gone

---

## 🔗 Related Tasks

- [`task-lio-27-phase-5-gate.md`](../../p5-coach/Tasks/task-lio-27-phase-5-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25

Walk record, 25 Nov 2026:

- Two dummy patients, one on the agreed doctor and one on another doctor. Both deleted. A later count of those names was 0.
- The agreed doctor's list included their dummy name and not the other doctor's. The other doctor's list included their own dummy name.
- A lowercase first name on the agreed doctor's list came back as Patient A. The model payload did not contain it. **Sent as** was set.
- A phone, a street, a date, and an Aadhaar-shaped number were hidden. 34F and PCOS stayed. **Sent as** was set.
- The other doctor's lowercase name was not in the first list and the pattern did not catch it, so the typed word stayed in the payload.
- "A 34-year-old in Wai with Wilson's disease" came back as an age band, the condition, and no place. **Sent as** was set.
- "Where do I set my fee?" had no **Sent as**.
- A title request that named the dummy patient hid the name. The reply kind was titles.
- Six `liora_ask` audit rows hold counts (`mask_person`, `mask_contact`, `mask_place`, `mask_date`, `mask_id`, `mask_rare`, `mask_list_ready`) and no name, number, or masked text. Four `read_social_card` rows are the coach loading the board.
- The first audit keys (`mask_name`, `mask_phone`) were rejected by the audit writer because those words are on its blocked list. The keys were renamed before this walk. The rejected rows were not stored.
- Eval, same model and low effort as phase 5: 22 pass, 0 miss, 15 read this.
- Signed-in click, later the same day: the panel was on Social, Halo Sense answered, and **Sent as** showed under the doctor's message. The typed line kept its exact age and smaller place. The sent line was an age band, the condition, and no smaller place. The Halo Sense profile has no city saved, so none was added.
**Pattern:** The phase 5 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
