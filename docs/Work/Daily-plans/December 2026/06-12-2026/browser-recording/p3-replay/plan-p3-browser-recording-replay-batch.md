# Plan p3 — Browser voice recording: replay

## 6 Dec 2026 — Batch `browser-recording` / `p3-replay` (`bvr-16`…`bvr-20`)

> **Status:** ⏳ Planned 6 Dec 2026. Starts after the Phase 2 gate.
> **Production:** behind the switch until `bvr-20` passes and the owner says go.
> **Prior phase:** [`../p2-capture/`](../p2-capture/plan-p2-browser-recording-capture-batch.md). Inherit BC-1…BC-12.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/browser-recording/v1.md). Inherit BR-1…BR-18.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p3-browser-recording-replay.md`](./Tasks/EXECUTION-ORDER-p3-browser-recording-replay.md)
> **Implementer:** owner's choice. Tasks marked *owner review* touch who may hear patient audio, deletion, or legal text.

---

## Why this phase

After Phase 2 a kept recording exists and nobody can hear it. The whole replay path is built around Twilio:

- **Replay only understands Twilio files.** `recording-access-service.ts` checks for Twilio ids, asks Twilio whether the file is ready, and gets its link from Twilio. The controller rejects anything else.
- **The players assume waiting.** They show "Recording is still processing" and "being prepared", because Twilio made the playable file late. Our file is ready when the consult ends.
- **The doctor's player has a download.** BR-9 says play only.
- **Retention has never run for real.** Hard delete is a dry run. The retention years are "illustrative until confirmed".
- **The documents describe the old world.** The legal shelf, the notices, the privacy policy, and several reference docs say every consult is recorded and that Groq may receive consult audio.

---

## How it works

```
 doctor (history, ended consult)            patient (replay page, from their link)
        │                                          │
        ▼                                          ▼
   ask to play ──▶ the same checks as today ◀── ask to play
                    ├─ is it this person's consult?
                    ├─ was the recording kept?                 (not kept: nothing to play)
                    ├─ doctor: the tick is on        · patient: the choice is locked,
                    │                                  and within 90 days
                    ├─ write the access to the audit trail, before any link
                    └─ short-lived link to our storage                              bvr-16
        │                                          │
   player: play, seek, paused stretches shown, no download                          bvr-17
        │                                          │
   the patient is told ◀──────────────────────────▶ the doctor's dashboard shows it

 years later ──▶ retention ends ──▶ the file is deleted and the deletion is logged  bvr-18
 a patient asks for erasure ──▶ by hand: the voice is deleted, the notes stay      bvr-18
```

---

## Decision lock

Inherit BR-1…BR-18, BO-1…BO-6, BC-1…BC-12. Phase-local:

| ID | Decision |
|---|---|
| **BP-1** | **One set of checks.** Kept browser voice goes through the same access checks, audit rows, rate limit, and notices as Twilio recordings do today. No second, lighter path. |
| **BP-2** | **The doctor can play while the tick is on.** Before the lock that means a ticked recording. A play in that time is logged and the patient is told, even if the doctor later unticks. |
| **BP-3** | **The patient can play once the choice is locked,** for 90 days from the end of the consult (BR-8). After that the player tells them to ask the clinic. v1 builds no screen for that request. |
| **BP-4** | **No download for anyone.** The doctor player's download control is removed. |
| **BP-5** | **The old Twilio path is not extended.** The test recordings were deleted in Phase 1 (BR-16). The old replay code stays as it is. Nothing in this phase has to keep it working beyond its existing tests. |
| **BP-6** | **Retention deletion stays off until a lawyer confirms the years.** The owner's answer is 3 years for an adult and until age 21 for a child (BR-7). `ARCHIVAL_HARD_DELETE_ENABLED` remains false. This phase proves the deletion works on a test server. |
| **BP-8** | **Erasure by hand.** A patient's erasure request for a kept recording goes to the Grievance Officer. Once the doctor confirms there is no complaint or claim, an operator deletes that one recording, with a reason, and it is logged (BR-18). No button for the patient or the doctor. |
| **BP-7** | **Legal text gets a new version.** Changed notices and the changed attestation carry new version dates. Anyone who accepted the old text is asked again (`Legal/README.md`). |

---

## Acceptance gate

With a test doctor and a dummy patient:

- [ ] The doctor plays a kept recording from the ended consult and from history
- [ ] The patient plays the same recording from their replay page, after the lock, and is refused before it
- [ ] The patient is refused after 90 days (clock moved on a test server), and is told to ask the clinic
- [ ] A not-kept consult offers nothing to play, to either side
- [ ] Every play and every refusal is in the access audit trail. The patient is told of the doctor's play. The doctor's dashboard shows the patient's play.
- [ ] The player shows the paused stretches and the gaps. It has no download control.
- [ ] No "being prepared" or "processing" message appears for browser voice
- [ ] A link stops working after its short life. Another doctor's token cannot get a link.
- [ ] On a test server with retention deletion on and the clock moved: the kept file is deleted, the deletion is logged, and the timeline says so
- [ ] A patient account deletion cuts that patient's access at once, and raises an erasure request for their kept recordings
- [ ] An erasure request handled by hand: that one recording is deleted from storage, the notes and prescription stay, and the deletion is logged with its reason
- [ ] A recording on hold for a complaint or claim cannot be deleted that way
- [ ] The legal shelf, the notices, the privacy policy, and the reference docs describe what the product now does
- [ ] A lawyer's answer to `bvr-01` questions 1, 3 and 4 is recorded, and the attestation carries a version that is not a draft

---

## Scope Guard — DO NOT TOUCH

- No transcript, no AI on audio, no saved video (BR-1, BR-2)
- No download, export, or share
- No work on the old Twilio replay path (BP-5)
- `ARCHIVAL_HARD_DELETE_ENABLED` stays false in production (BP-6)
- The video replay code check (OTP) is for saved video only. It is not added to voice.
- Ignore the numbered duplicate files (`* 2.ts` and so on). Do not edit or delete them.

---

## Owner decisions in this phase

1. **Go-live.** After `bvr-20`, the owner says whether recording is switched to browser for real doctors.
2. **Re-asking.** Who must accept the new attestation, and when they are asked (BP-7).
3. **The retention years.** The owner's answer is 3 years for an adult and until age 21 for a child (6 Dec 2026). A lawyer confirms. Until then the seeded values stay, and deletion at the end of retention stays off.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`bvr-16`](./Tasks/task-bvr-16-replay-from-our-storage.md) | Replay from our storage | L | Phase 2 gate | owner (access to patient audio) |
| [`bvr-17`](./Tasks/task-bvr-17-players.md) | Players for the doctor and the patient | M | bvr-16 | owner |
| [`bvr-18`](./Tasks/task-bvr-18-retention-and-erasure.md) | Retention and erasure cover kept voice | M | Phase 2 gate | owner (deletion) |
| [`bvr-19`](./Tasks/task-bvr-19-legal-and-reference-docs.md) | Legal, compliance, and reference docs | M | bvr-16, bvr-18, bvr-02 | owner (legal text) |
| [`bvr-20`](./Tasks/task-bvr-20-close-gate.md) | Close gate | S | all above, bvr-01 | owner |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COMPLIANCE.md`](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (§D audit, §E access, §F data lifecycle) · [`CONTRACTS.md`](../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [`DEFINITION_OF_DONE.md`](../../../../../../Reference/engineering/development/DEFINITION_OF_DONE.md) · [`Legal/README.md`](../../../../../../Legal/README.md) · the [archival runbook](../../../../../../Reference/engineering/operations/setup/recording-archival-activation-runbook.md)

---

**Last Updated:** 2026-12-06
