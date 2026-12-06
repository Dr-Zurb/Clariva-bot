# Task bvr-07: Phase 1 gate

## 📋 Task Overview

Walk every Phase 1 acceptance item on the deployed product with a test doctor and a dummy patient. Check Twilio's own list. Bring the documents that describe today's recording in line with what now happens.

**Program / Phase:** browser-recording · Phase 1 (off)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md)
**Batch:** [`plan-p1-browser-recording-off-batch.md`](../plan-p1-browser-recording-off-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p1-browser-recording-off.md`](./EXECUTION-ORDER-p1-browser-recording-off.md)
**Estimated Time:** 3 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `bvr-04`…`bvr-06` merged and deployed.
- ❌ **What's missing:** The walk, the Twilio check, and the document updates.
- ⚠️ **Notes:** Documents disagree today about the composition hook. `tracks.md` G3 and the 4 Dec price sheet say it was turned off on 3 Nov. The header of the stop-composition-hook runbook, the 3 Nov repricing note, and `PRICING_MODEL_DECISIONS.md` say it is on. Only the Twilio console settles it.

**Scope Guard:**
- Dummy patients only
- Documents: status lines and factual corrections only. The new legal wording is `bvr-19`.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Dummy data only
- [ ] **Any PHI in logs?** Check the server logs during the walk: no name, no phone, no audio link
- [ ] **External API or AI call?** Y — Twilio, for the test calls
- [ ] **Retention / deletion impact?** Y — the owner deletes the test recordings at Twilio

---

## ✅ Task Breakdown

### 0. Server settings (owner, before the walk)
- [ ] 0.1 On every server, `VOICE_TRANSCRIPTION_ENABLED` is not set to `true` or `1` (if it is, consult audio still goes to the transcript providers)
- [ ] 0.2 `RECORDING_MODE=off` is set on the live server explicitly, so the settings show it is off on purpose (owner, 6 Dec 2026)

### 1. Walk the batch plan's acceptance gate
- [ ] 1.1 Each item in [`plan-p1-browser-recording-off-batch.md`](../plan-p1-browser-recording-off-batch.md), in order
- [ ] 1.2 For each: what you did, what happened, pass or fail

### 2. The Twilio console (owner)
- [ ] 2.1 The two test rooms show no recording and no composition
- [ ] 2.2 The composition hook `haloaid-consult-audio` is off
- [ ] 2.3 The account's default room settings do not record participants
- [ ] 2.4 Write down what the console showed, with the date
- [ ] 2.5 After the walk: delete every recording and composition in the console (BO-4). They are all test data. This cannot be undone. Write down the date and how many were deleted.
- [ ] 2.6 Open one old test consult afterwards: it shows no recording row and no error (owner, 6 Dec 2026: no row rather than "unavailable")

### 3. Documents
- [ ] 3.1 `tracks.md` G3: recording and transcription are off, with the date
- [ ] 3.2 The stop-composition-hook runbook header, and the hook lines in the 3 Nov note and `PRICING_MODEL_DECISIONS.md`: match what the console showed
- [ ] 3.3 `Legal/shown/booking-and-recording.md`: the booking page no longer shows the audio line, and the attestation is not asked for
- [ ] 3.4 The rec-v2 program README: recording is switched off, with a link to this program
- [ ] 3.5 The 4 Dec price sheet line "The code records every session today"
- [ ] 3.6 The program README and the batch plan status lines

### 4. Record
- [ ] 4.1 Results in Notes, with the date
- [ ] 4.2 Residuals stated plainly. For example: the notices still say "Groq may receive consult audio" until `bvr-19`.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every gate item has a recorded result
- [ ] The console check and the deletion of test recordings are recorded by the owner
- [ ] Failures are fixed or turned into tasks before Phase 2 starts

---

## 📝 Notes

---

**Last Updated:** 2026-12-06
