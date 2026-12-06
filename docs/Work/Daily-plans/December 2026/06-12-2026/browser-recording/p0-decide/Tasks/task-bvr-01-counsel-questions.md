# Task bvr-01: Questions for counsel

## 📋 Task Overview

Put the voice-recording questions into the L9 counsel packet, send them, and record the answer. BR-15 keeps recording off for real doctors until an answer is recorded.

**Program / Phase:** browser-recording · Phase 0 (decide)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-3, BR-5, BR-6, BR-7, BR-8, BR-15
**Batch:** [`plan-p0-browser-recording-decide-batch.md`](../plan-p0-browser-recording-decide-batch.md) — BD-3
**Execution order:** [`EXECUTION-ORDER-p0-browser-recording-decide.md`](./EXECUTION-ORDER-p0-browser-recording-decide.md)
**Estimated Time:** 30 minutes of owner time
**Status:** ✅ **ANSWERED by the owner, 6 Dec 2026.** Not an outside lawyer. Questions 1, 3 and 4 still go to a lawyer before real doctors use recording (BR-15).

**Change Type:**
- [x] **Docs only** — `tracks.md`

**Current State:**
- ✅ **What exists:**
  - `tracks.md` L9 (DPDP Act and health data), status `NEXT`. Its next action asks whether the doctor attestation covers AI on the transcript.
  - REC-D2 in the rec-v2 charter asks counsel to approve mandatory, undeletable audio as a disclosure with no consent. `task-rec-12` owns it and is pending.
  - Retention values seeded by migration `058`: India general 3 years, children until age 21, gynaecology 7 years. The archival runbook calls them "illustrative until confirmed".
  - `COMPLIANCE.md` has no section on recordings. Its general rules: 7-year default for appointments, medical retention outranks deletion, soft delete then hard delete.
- ❌ **What's missing:** Any question about voice that the doctor chooses to keep, or about deleting voice that is not kept.
- ⚠️ **Notes:** Two old questions go away with BR-2 and BR-4: REC-D2, and "attestation versus AI on the transcript". Say so in L9 so nobody sends them.

**Scope Guard:**
- Briefing points only. Counsel writes any legal wording.
- Expected files touched: `docs/Work/Business/tracks.md`

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N (a message to counsel)
- [ ] **Retention / deletion impact?** N. The answers set retention later.

---

## ✅ Task Breakdown

### 1. Add the questions to L9
- [x] ✅ 1.1 Describe the design in four lines - **Completed: 2026-12-06**
- [x] ✅ 1.2 The eight questions, with the owner's answer to each, are in `tracks.md` L9 - **Completed: 2026-12-06**
  - 1.2.1 **Notice or consent.** Is telling the patient before the call enough, or must the patient agree, and how often?
  - 1.2.2 **Deleting what is not kept.** Is voice that is deleted within 24 hours a medical record that had to be kept?
  - 1.2.3 **How long a kept recording is kept.** For adults, for children, and by speciality.
  - 1.2.4 **No delete by the doctor.** May a kept recording be undeletable by the doctor? What happens when the patient asks for erasure?
  - 1.2.5 **Patient access.** Must the patient be able to hear a kept recording? Is 90 days acceptable? Is telling the patient about each clinic replay required or allowed?
  - 1.2.6 **Where it is stored.** Does the law ask for anything about the region?
  - 1.2.7 **Other people in the call.** An attendant, a parent, or an invited guest.
  - 1.2.8 **Gaps.** Does the patient or the record need to say the recording can miss parts?
- [x] ✅ 1.3 REC-D2 and the "attestation versus AI on the transcript" question are marked withdrawn in L9 - **Completed: 2026-12-06**
- [x] ✅ 1.4 The product plan is linked from L9 - **Completed: 2026-12-06**

### 2. Send and record
- [ ] 2.1 The owner takes questions 1, 3 and 4 to a lawyer, in the sitting already queued for L9 and L10
- [ ] 2.2 Record the date under L9
- [x] ✅ 2.3 The owner's answers are recorded under L9, with the date - **Completed: 2026-12-06**
- [x] ✅ 2.4 BR-3, BR-7, BR-8, BR-17 and the new BR-18 in the product plan carry the answers - **Completed: 2026-12-06**
- [ ] 2.5 When the lawyer answers, record a short summary under L9, and change the product plan if the lawyer disagrees
- [ ] 2.6 The owner looks up which region the Supabase project is in, and records it under L9 and in the product plan (owner decision 5)
- [ ] 2.7 Two more questions for the same sitting, raised by `bvr-18` on 6 Dec 2026:
  - 2.7.1 **A child seen by any doctor.** The age-21 rule sits on the paediatrics policy row only, so a child seen by a general physician gets 3 years. Should until-21 apply to every child, whatever the doctor's speciality? If yes, a migration aligns the policy table before retention deletion is ever switched on.
  - 2.7.2 **A doctor's account deletion.** The owner chose to keep the patients' kept recordings until retention ends, as part of the medical record. COMPLIANCE.md §F says to delete with the doctor's account. Which is right, and who becomes the custodian?

---

## ✅ Acceptance & Verification Criteria

- [x] The eight questions are in L9
- [x] The two withdrawn questions are marked
- [x] The owner's answers and their date are recorded
- [ ] The date questions 1, 3 and 4 went to a lawyer is recorded
- [ ] The lawyer's answer, its date, and who gave it are recorded
- [ ] The storage region is recorded

---

## 📝 Notes

**6 Dec 2026 — the owner's answers.** The owner accepted the planner's recommendation on each. The planner is not a lawyer. Four points were checked against public sources that day: when the data law's consent duties start, what the telemedicine guidelines ask a doctor to keep, the 3-year record rule, and that routine care is not among the data law's exceptions to consent. The rest is the planner's reading.

1. **The patient agrees with a tap before each consult.** A notice is not enough. India's data law makes consent the normal basis, consent needs a clear action, and routine consults are not among its exceptions. Those duties apply from 13 May 2027. For a child, a parent or guardian answers. *Lawyer to confirm.*
2. **Deleting not-kept voice within 24 hours is fine.** The telemedicine guidelines ask the doctor to keep a log of the consult, the notes, the prescription, and the reports used. Nothing found requires a recording of the call.
3. **3 years from the consult for an adult, until age 21 for a child, no separate rule by speciality.** The 2002 regulations state 3 years only for admitted patients and set nothing for outpatients. Age 21 is reasoning, three years after turning 18; no rule was found that states it. *Lawyer to confirm.*
4. **The doctor cannot delete. A patient's erasure request deletes the voice**, and keeps the notes and prescription, unless the doctor says there is a complaint or a legal claim. By hand through the Grievance Officer in v1. The legal-claim exception is the planner's understanding of the Act and was not checked that day. *Lawyer to confirm.*
5. **90 days of self-serve listening, then on request through the clinic.** The regulations expect records within 72 hours of a valid request. Telling the patient about each clinic replay stays.
6. **In India if we can.** The planner's understanding is that the law does not force it today; not checked that day. The region is still to be looked up.
7. **A guest sees a notice and joining is their yes.** The doctor tells anyone else in the room; the attestation gains a clause for it.
8. **Gaps are shown in the record.** The patient is told only that voice "may be saved".

Sources read on 6 Dec 2026: Legal 500 and Taxmann on the DPDP Rules 2025 timeline, Taxmann on Section 7, the Telemedicine Practice Guidelines 2020 and the PSA Legal FAQ on them, LawBhoomi on medical records, Medical Dialogues on the NMC draft.

---

## 🔗 Related Tasks

- [`bvr-02`](./task-bvr-02-notice-and-attestation-wording.md) — the wording counsel may change
- [`bvr-18`](../../p3-replay/Tasks/task-bvr-18-retention-and-erasure.md) — uses the retention answer
- [`bvr-20`](../../p3-replay/Tasks/task-bvr-20-close-gate.md) — checks the answer is recorded

---

**Last Updated:** 2026-12-06
