# Task bvr-20: Close gate

## 📋 Task Overview

Walk the whole feature as a doctor and as a patient, from booking to the end of retention. Confirm the legal and compliance conditions. Then the owner decides whether real doctors get it.

**Program / Phase:** browser-recording · Phase 3 (replay)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-15
**Batch:** [`plan-p3-browser-recording-replay-batch.md`](../plan-p3-browser-recording-replay-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p3-browser-recording-replay.md`](./EXECUTION-ORDER-p3-browser-recording-replay.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `bvr-01`…`bvr-19` done. Recording set to browser for the test doctor only.
- ❌ **What's missing:** The full walk, and the owner's decision.
- ⚠️ **Notes:** This gate reviews access to patient audio, the audit trail, and deletion. Run it at the highest review level in `AGENTS.md`.

**Scope Guard:**
- Dummy patients and team voices only
- This task does not switch recording on for real doctors. The owner does, afterwards, and the date is recorded here.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Dummy data only
  - [ ] **RLS verified?** Y — re-check the bucket and the capture record with a doctor's token and a second doctor's token
- [ ] **Any PHI in logs?** Check the server logs for the whole walk
- [ ] **External API or AI call?** Twilio for the calls. Confirm no audio went to any AI provider.
- [ ] **Retention / deletion impact?** Y — both deletions are walked

---

## ✅ Task Breakdown

### 1. Conditions before the walk
- [ ] 1.1 A lawyer's answer to `bvr-01` questions 1, 3 and 4 is recorded, with who gave it. The owner's answers of 6 Dec 2026 are already there.
- [ ] 1.2 The notice and the attestation carry approved, non-draft versions
- [ ] 1.3 The clean-up job is on the scheduler and has run in the last day
- [ ] 1.4 The storage region is written down (product plan, owner decision 5)

### 2. The walk
- [ ] 2.1 Phase 3's acceptance gate, each item in order
- [ ] 2.2 One full story on a computer: book, see the notice, say yes in the waiting room, video consult, pause, resume, end, tick, change the tick, lock, doctor plays, patient plays, patient is told
- [ ] 2.3 The same story for a voice consult
- [ ] 2.4 One consult left unticked: nothing to play, and the file is gone
- [ ] 2.6 One consult where the patient says no, and one where the patient changes yes to no: nothing is kept from either
- [ ] 2.7 One erasure request handled by hand, from the runbook
- [ ] 2.5 Recording switched off again: the product behaves as at the end of Phase 1, and kept recordings still play

### 3. Review
- [ ] 3.1 Another doctor's token cannot read the capture record, list the bucket, or get a link
- [ ] 3.2 A patient's token cannot reach another patient's recording
- [ ] 3.3 The audit trail tells the whole story of one consult, with no patient detail in it
- [ ] 3.4 Twilio's list shows no recording for any walked room
- [ ] 3.5 [`DEFINITION_OF_DONE.md`](../../../../../../../Reference/engineering/development/DEFINITION_OF_DONE.md), the sections on logging, database, audit, and compliance

### 4. Record and decide
- [ ] 4.1 Results in Notes, with the date
- [ ] 4.2 Residuals stated plainly: devices not offered, retention deletion still off, anything counsel has not answered
- [ ] 4.3 Update the product plan status, the program README, and `tracks.md`
- [ ] 4.4 The owner's decision on go-live, and its date

---

## ✅ Acceptance & Verification Criteria

- [ ] Every item has a recorded result
- [ ] No open failure in access, audit, or deletion
- [ ] The owner's decision is written down

---

## 📝 Notes

---

**Last Updated:** 2026-12-06
