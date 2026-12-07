# Plan p2 — Browser voice recording: capture

## 6 Dec 2026 — Batch `browser-recording` / `p2-capture` (`bvr-08`…`bvr-15`)

> **Status:** ⏳ Planned 6 Dec 2026. Starts when `bvr-03` says go and `bvr-02` has had its final read.
> **Production:** behind the switch. Only the test doctor has recording set to browser until `bvr-20`.
> **Prior phase:** [`../p1-off/`](../p1-off/plan-p1-browser-recording-off-batch.md). Inherit BO-1…BO-6.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/browser-recording/v1.md). Inherit BR-1…BR-18.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p2-browser-recording-capture.md`](./Tasks/EXECUTION-ORDER-p2-browser-recording-capture.md)
> **Implementer:** owner's choice. Tasks marked *owner review* touch a migration, patient audio, the audit trail, or what a patient is told.

---

## Why this phase

After Phase 1 nothing is recorded. This phase builds the new recording:

- **The patient's yes.** Nothing asks the patient today. The waiting room already asks a Yes or No for clinical AI (`ClinicalAiJoinNotice`), which is the pattern to follow.
- **A recorder in the doctor's browser.** None exists. The call rooms hold the two voices as Twilio tracks, which a recorder can read.
- **Somewhere to put the audio.** No storage bucket holds consult audio today. Every upload helper sends a whole file in one request, and the API accepts at most 10 MB per request.
- **The doctor's choice.** No screen asks "keep or not", and nothing stores the answer.
- **Real deletion.** Nothing in the product has ever hard-deleted a recording. Not-kept voice must be gone after 24 hours.

Playback is Phase 3. At the end of this phase a kept recording exists in storage and is listed, but nobody can play it yet.

---

## How it works

```
 patient in the waiting room ──▶ "Allow the doctor to save the voice?"          bvr-09, bvr-11
   ├─ No  ──▶ the consult goes ahead, nothing is captured, the doctor sees why
   └─ Yes ──▶
 consult starts, recording = browser, the browser passed bvr-03
   │
   ├─ recorder starts: doctor's mic + every remote voice                        bvr-10, bvr-11
   │     ├─ a piece every few seconds ──▶ upload permission ──▶ private storage bvr-09
   │     ├─ unconfirmed pieces stay on the device until the server has them     bvr-10
   │     ├─ pause from either side ──▶ recorder pauses, ledger row written      bvr-12
   │     └─ patient changes yes to no ──▶ recorder stops, nothing is kept       bvr-11
   ├─ both sides see: being saved · paused · not being saved                    bvr-11
   │
 consult ends (any of the seven ways)
   ├─ pieces joined into one voice file, gaps recorded, pieces removed          bvr-09
   ├─ the tick: unticked unless the doctor ticks it                             bvr-13
   └─ 24 hours later
         ├─ ticked ──▶ locked, kept
         └─ not ticked ──▶ file deleted, deletion logged                        bvr-14
```

---

## Decision lock

Inherit BR-1…BR-18 and BO-1…BO-6. Phase-local:

| ID | Decision |
|---|---|
| **BC-1** | **Audio goes straight from the browser to storage.** The server hands out short-lived permission for each piece and fixes the path. The API's 10 MB request limit is not raised. |
| **BC-2** | **The bucket is private.** No doctor and no patient can read or list it. Only the server reads it. |
| **BC-3** | **Paths hold ids only.** No name, phone, or date of birth in any path, log line, or audit row. |
| **BC-4** | **A closed tab loses seconds, not the consult.** A piece is cut every few seconds and sent at once. `bvr-03` sets the number. |
| **BC-5** | **A reload keeps what was recorded.** Pieces the server has not confirmed stay on the device and are sent after the reload. Recording starts again as a new stretch. The gap is recorded. |
| **BC-6** | **One recorder per consult.** A second doctor tab does not record. |
| **BC-7** | **The file is indexed the moment it exists.** A voice file is in the artifact index before anyone decides anything, so no file can exist that deletion cannot find. |
| **BC-8** | **The 24 hours start when the consult ends**, not when the doctor looks at the tick. |
| **BC-9** | **The 24-hour deletion does not use the retention flag.** `ARCHIVAL_HARD_DELETE_ENABLED` guards deletion of kept records at the end of retention. Deleting not-kept voice always runs when recording is set to browser. |
| **BC-10** | **Fail safe.** If the clean-up job has not run, a not-kept file still cannot be played, and an error is logged for any not-kept file older than 26 hours. |
| **BC-11** | **A maximum length.** One validated config value caps a recording. The owner set two hours (6 Dec 2026). At the cap the recorder stops and both sides are told. |
| **BC-12** | **Muted means silent.** While the doctor is muted, the doctor's side of the file is silent. |
| **BC-13** | **No yes, no capture.** The server refuses to start a capture unless the patient's yes for that consult is recorded. The check is on the server, not only on the screen. |
| **BC-14** | **A yes can become a no.** If the patient changes their answer during the call, the recorder stops, no tick is offered, and whatever was captured is deleted by the clean-up job. Decided by the owner, 6 Dec 2026 (BR-3). |

---

## Acceptance gate

On every device that passed `bvr-03`, with a test doctor and a dummy patient:

- [ ] The patient sees the notice on the booking page, and is asked Yes or No in the waiting room, for video and for voice, in English and in Hindi
- [ ] The patient says No: the consult runs, nothing is captured, no file exists, and the doctor sees that the patient did not allow it
- [ ] The patient says Yes, then changes to No mid-call: recording stops, no tick is offered, and the file is gone after the clean-up runs
- [ ] A capture request with no recorded yes is refused by the server
- [ ] A video consult and a voice consult each leave one voice file with both voices, clear and in step
- [ ] Both sides see the "being saved" mark. It changes within a few seconds on pause, resume, and failure.
- [ ] Either side pauses. Nothing said during the pause is in the file. The gap is recorded. Auto-resume after five minutes works.
- [ ] The doctor reloads mid-call. The audio from before the reload is in the file, and recording continues.
- [ ] The doctor closes the tab. At most the seconds set in `bvr-03` are lost. The patient sees that voice is no longer being saved.
- [ ] A browser that did not pass `bvr-03` runs the consult with nothing recorded, and both sides see that
- [ ] Every way of ending a call leaves the tick unticked. The doctor can tick it at the end, and from the ended consult.
- [ ] The doctor changes the tick twice within the window. Each change is in the audit trail with who and when.
- [ ] After the window (shortened on the test server), a not-kept file is gone from storage, and its deletion is logged
- [ ] After the window, a kept file is still there and the choice can no longer be changed, by screen or by API
- [ ] Twilio's list shows no recording for any of these rooms
- [ ] Server logs from the walk hold no name, phone, or audio link
- [ ] With the switch off, everything behaves as at the end of Phase 1

---

## Scope Guard — DO NOT TOUCH

- No playback. That is Phase 3.
- No transcript and no AI call on audio (BR-2)
- No saved video (BR-1)
- No "always keep" setting
- No rewrite of `VideoRoom.tsx` or `VoiceConsultRoom.tsx`. The recorder attaches through a shared hook. The two rooms' duplicated call wiring stays as it is.
- The old Twilio recording code stays, switched off (BO-5)
- Ignore the numbered duplicate files (`* 2.ts` and so on). Do not edit or delete them.

---

## Owner decisions in this phase

1. **The maximum length** of one recording (BC-11). Answered 6 Dec 2026: two hours.
2. **The storage bucket.** The owner creates it, or approves the migration that does. Record which, and the file size limit set on it.
3. **The scheduler.** Today's recording jobs run only when an outside scheduler calls the server. The owner confirms the scheduler is set up to call the new clean-up job (`bvr-14`).

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`bvr-08`](./Tasks/task-bvr-08-storage-and-capture-record.md) | Storage and the capture record | M | — | owner (migration) |
| [`bvr-09`](./Tasks/task-bvr-09-upload-and-assemble.md) | The patient's answer, upload in pieces, and joining them | L | bvr-08, bvr-03 | owner (patient audio) |
| [`bvr-10`](./Tasks/task-bvr-10-browser-recorder.md) | The browser recorder | L | bvr-03 | owner |
| [`bvr-11`](./Tasks/task-bvr-11-rooms-notice-and-indicator.md) | Recorder in both call rooms, the patient's Yes or No, and the mark | L | bvr-09, bvr-10, bvr-02 | owner (patient-facing text) |
| [`bvr-12`](./Tasks/task-bvr-12-pause-on-browser-capture.md) | Pause and resume on browser recording | M | bvr-11 | owner |
| [`bvr-13`](./Tasks/task-bvr-13-keep-or-discard.md) | Keep or not: the tick and the 24-hour window | L | bvr-08, bvr-11 | owner (audit) |
| [`bvr-14`](./Tasks/task-bvr-14-clean-up-job.md) | The 24-hour clean-up job | M | bvr-08, bvr-09 | owner (deletion) |
| [`bvr-15`](./Tasks/task-bvr-15-phase-2-gate.md) | Phase 2 gate | S | all above | — |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COMPLIANCE.md`](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (§B classification, §C consent, §D audit, §F data lifecycle, §H encryption) · [`CONTRACTS.md`](../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [`DB_SCHEMA.md`](../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [`RLS_POLICIES.md`](../../../../../../Reference/engineering/compliance/RLS_POLICIES.md) · [`MIGRATIONS_AND_CHANGE.md`](../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [`FRONTEND_STANDARDS.md`](../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md)

---

**Last Updated:** 2026-12-06
