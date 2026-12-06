# Plan p1 — Browser voice recording: off

## 6 Dec 2026 — Batch `browser-recording` / `p1-off` (`bvr-04`…`bvr-07`)

> **Status:** 🟡 Code for `bvr-04`…`06` written 6 Dec 2026; not committed, not deployed. `bvr-07` (test server, browser walk, Twilio console) is next.
> **Production:** yes. After this phase no consult is recorded and none is transcribed.
> **Prior phase:** [`../p0-decide/`](../p0-decide/plan-p0-browser-recording-decide-batch.md). This phase does not wait for it.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/browser-recording/v1.md). Inherit BR-1…BR-18.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p1-browser-recording-off.md`](./Tasks/EXECUTION-ORDER-p1-browser-recording-off.md)
> **Implementer:** owner's choice. Tasks marked *owner review* change what goes into the medical record or what a patient is told. The owner reviews them before merge.

---

## Why this phase

Today's recording costs money on every consult and rests on wording nobody approved:

- **Every video and voice consult starts a Twilio recording.** Video: `consultation-session-service.ts` ~L145. Voice: `voice-session-twilio.ts` ~L183, where a failure to start recording stops the call.
- **Every ended consult is queued for a transcript**, from three places, and a timer in the server picks the queue up (`voice-transcription-worker.ts`, started from `index.ts`).
- **The booking page tells patients "Every consult is audio-recorded".** The doctor must accept "You cannot disable this" before starting a consult. Both are drafts.
- **The in-app guide already says the opposite**: "Recordings and notes written from a recording are not offered today" (`liora/guide/guide.ts` ~L69).

This phase makes the product do what the guide says. It takes ₹8.83 off each consult that would have been recorded. It ships before the browser recorder exists, so for a while no consult is recorded at all. The owner said yes to that on 6 Dec 2026: the product has not launched, and no real patient has been recorded.

---

## How it works

```
 one config value: recording = off | twilio                                    bvr-04
   off (the default)
     ├─ a consult starts ──▶ Twilio room, no recording rule, nothing recorded
     ├─ pause · resume · save video ──▶ refused with a clear answer
     ├─ doctor attestation ──▶ not asked for
     └─ a consult ends ──▶ no transcript queued, no audio sent to any provider  bvr-05

 screens                                                                        bvr-06
     ├─ booking page ──▶ no recording line
     ├─ call screen ──▶ no "being saved" mark, no Pause, no "save video" offer
     └─ after the call ──▶ no recording row for a new consult

 old test recordings ──▶ deleted by the owner in the Twilio console             bvr-07
```

---

## Decision lock

Inherit BR-1…BR-18. Phase-local:

| ID | Decision |
|---|---|
| **BO-1** | **Off is the default.** With nothing set, a server records nothing. `twilio` stays as a value so the old behaviour can be brought back without a deploy. It is for rollback only. |
| **BO-2** | **Prove it at Twilio.** "Off" is accepted only when Twilio's own list shows no recording and no composition for a test room. Code comments disagree about what Twilio records when no rule is set (`twilio-recording-rules.ts` ~L57 against ~L283). |
| **BO-3** | **The screens ask the server.** Whether recording is on comes from the server at run time. No build-time flag in the frontend. |
| **BO-4** | **Old recordings are test data and get deleted.** Owner, 6 Dec 2026: the product has not launched, and every recording at Twilio is a test. After the walk in `bvr-07` the owner deletes every recording and composition in the Twilio console. Nothing has to keep them playing. An old test consult must then show no error screen; with recording off it shows no recording row at all (owner, 6 Dec 2026). |
| **BO-5** | **No code is removed here.** No table, column, or endpoint is removed. Old code paths stay, switched off. The one deletion is the owner's, of test recordings at Twilio (BO-4). |
| **BO-6** | **Transcription off by default too.** The transcript switch defaults to off, so no environment can send consult audio to a provider by accident. |

---

## Acceptance gate

- [ ] A video consult and a voice consult with a dummy patient run from start to end with recording off
- [ ] Twilio's list shows no recording and no composition for either room
- [ ] No transcript row is created for either consult, and no request goes to Groq, Deepgram, or OpenAI for transcription
- [ ] The booking page shows no recording line
- [ ] The call screens show no "being saved" mark, no Pause item, and no "save video" offer, for doctor and patient
- [ ] A doctor who never accepted the attestation can start a consult
- [ ] After the call, a new consult shows no recording row and no "being prepared" message
- [ ] The owner has deleted the test recordings and compositions in the Twilio console, and the date is written down
- [ ] An old test consult whose recording was deleted shows no recording row and no error screen
- [ ] Setting the value to `twilio` on a test server brings recording back
- [ ] The owner has confirmed in the Twilio console that the composition hook is off and that rooms do not record by default

---

## Scope Guard — DO NOT TOUCH

- No browser recorder. That is Phase 2.
- No change to the text-consult chat, its attachments, or its export
- No removal of code, tables, endpoints, or transcripts (BO-5). The owner's deletion of test recordings at Twilio is the only deletion.
- No change to retention rules or to `ARCHIVAL_HARD_DELETE_ENABLED`
- No change to the legal shelf beyond the booking line and the status notes in `bvr-07`. The new wording arrives in `bvr-19`.
- Ignore the numbered duplicate files (`* 2.ts` and so on). Do not edit or delete them. Report whole-repo `tsc` errors from them; they are not a gate here.

---

## Owner decisions in this phase

1. **Ship before the recorder exists.** Answered 6 Dec 2026: yes. Until Phase 3 closes, no consult is recorded at all.
2. **The Twilio console check** in `bvr-07`. Only the owner can see the console.
3. **Deleting the test recordings at Twilio** after the walk (BO-4). Only the owner can. It cannot be undone.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`bvr-04`](./Tasks/task-bvr-04-recording-switch.md) | The recording switch, and Twilio records nothing | M | — | owner |
| [`bvr-05`](./Tasks/task-bvr-05-transcription-off.md) | Transcription off | S | — | owner |
| [`bvr-06`](./Tasks/task-bvr-06-screens-when-off.md) | Screens and the booking page when recording is off | M | bvr-04 | owner (patient-facing text) |
| [`bvr-07`](./Tasks/task-bvr-07-phase-1-gate.md) | Phase 1 gate | S | all above | — |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COMPLIANCE.md`](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (§F data lifecycle, external AI) · [`CONTRACTS.md`](../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md) · the [stop-composition-hook runbook](../../../../../../Reference/engineering/operations/setup/stop-composition-hook-runbook.md)

---

**Last Updated:** 2026-12-06
