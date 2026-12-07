# Task bvr-15: Phase 2 gate

## 📋 Task Overview

Walk every Phase 2 acceptance item with a test doctor and a dummy patient, on every device that passed `bvr-03`. Listen to the files. Check storage, the audit trail, and the logs.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md)
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — Acceptance gate
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Verification** — fixes found here are small and in scope, or become new tasks

**Current State:**
- ✅ **What exists:** `bvr-08`…`bvr-14` merged. The migration applied by the owner. The clean-up job scheduled. Recording set to browser for the test doctor's server only.
- ❌ **What's missing:** The walk.
- ⚠️ **Notes:** There is no player yet. To listen, the walker fetches the file from storage with server access, on a team machine, and deletes the copy afterwards.

**Scope Guard:**
- Dummy patients and team voices only
- Recording stays off for every real doctor

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Dummy data only
- [ ] **Any PHI in logs?** Check the server logs during the walk: no name, no phone, no audio link
- [ ] **External API or AI call?** Y — Twilio, for the test calls. No AI call on audio.
- [ ] **Retention / deletion impact?** Y — the walk proves the 24-hour deletion

---

## ✅ Task Breakdown

### 1. Set up
- [ ] 1.1 A test doctor and a dummy patient, on two team devices
- [ ] 1.2 The test server's window shortened, so the lock and the deletion can be seen in one sitting

### 2. Walk the batch plan's acceptance gate
- [ ] 2.1 Each item in [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md), in order, on each passing device
- [ ] 2.2 For each: what you did, what happened, pass or fail
- [ ] 2.3 Listen to each file from start to end

### 3. Check behind the screens
- [ ] 3.1 Storage: the kept file is there, the not-kept file is gone, no pieces are left over
- [ ] 3.2 The audit trail: capture started and stopped, each choice, each deletion
- [ ] 3.3 Twilio's list: no recording for any walked room
- [ ] 3.4 Server logs: nothing that identifies a patient

### 4. Record
- [ ] 4.1 Results in Notes, with the date and the devices
- [ ] 4.2 Update the batch plan's status line and the program README
- [ ] 4.3 Residuals stated plainly. For example: phones were not offered because they failed `bvr-03`.
- [ ] 4.4 Delete the local copies of the test files

---

## ✅ Acceptance & Verification Criteria

- [ ] Every gate item has a recorded result on every passing device
- [ ] Failures are fixed or turned into tasks before Phase 3 starts

---

## 📝 Notes

---

**Last Updated:** 2026-12-06
