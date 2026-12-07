# Plan p0 — Browser voice recording: decide

## 6 Dec 2026 — Batch `browser-recording` / `p0-decide` (`bvr-01`…`bvr-03`)

> **Status:** ⏳ Planned 6 Dec 2026. `bvr-01` answered by the owner the same day; a lawyer confirms questions 1, 3 and 4. `bvr-02` waits for a final read. `bvr-03` not run.
> **Production:** no. Nothing here changes the product.
> **Prior phase:** none.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/browser-recording/v1.md). Inherit BR-1…BR-18.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p0-browser-recording-decide.md`](./Tasks/EXECUTION-ORDER-p0-browser-recording-decide.md)
> **Implementer:** the owner for `bvr-01` and `bvr-02`. An agent drafts, the owner decides.

---

## Why this phase

Three things have to be known before the recorder is built:

- **What the law asks.** The old question for counsel was about mandatory recording. The new design is a different question: voice is captured, held for at most 24 hours, and kept only when the doctor chooses.
- **What the patient and the doctor are told.** The current patient line says "Every consult is audio-recorded". The current doctor clause says "You cannot disable this". Both become false.
- **Whether a browser can do it.** No code in the repo records in a browser. Phones are the risk: a phone browser may stop recording when the screen locks.

---

## How it works

```
 bvr-01  questions to counsel ──▶ answer recorded in tracks.md L9 ──▶ gates real doctors (BR-15)
 bvr-02  wording drafts ──▶ owner approves ──▶ used by bvr-11 and bvr-19
 bvr-03  trial in real browsers ──▶ device list (BR-14), file format, file size ──▶ go or no-go for Phase 2
```

---

## Decision lock

Inherit BR-1…BR-18. Phase-local:

| ID | Decision |
|---|---|
| **BD-1** | **The trial is throwaway.** `bvr-03` runs on a local branch with a test page. Nothing from it is merged. Team voices only. Files are deleted at the end. |
| **BD-2** | **A device passes only if every trial step passes on it.** A device that records but loses audio when the tab is in the background does not pass. |
| **BD-3** | **Counsel writes legal wording.** `bvr-01` sends briefing points. `bvr-02` holds product copy that counsel may change. |

---

## Acceptance gate

- [x] The questions and the owner's answers are in `tracks.md` L9 (6 Dec 2026)
- [ ] The date questions 1, 3 and 4 went to a lawyer is recorded, and so is the lawyer's answer
- [ ] The patient texts, in English and Hindi, and the doctor attestation have had the owner's final read, and carry a version date in the product plan
- [ ] The trial has a result for each device: pass or fail, with the reason
- [ ] The file format, the measured size per minute, and the longest gap after a tab closes are written down
- [ ] BR-14 in the product plan lists the devices that passed
- [ ] A plain go or no-go for Phase 2

---

## Scope Guard — DO NOT TOUCH

- No product code is merged in this phase
- No change to today's recording. That is Phase 1.
- No real patient and no real consult audio

---

## Owner decisions in this phase

1. **Who answers `bvr-01`.** Answered 6 Dec 2026: the owner now, and a lawyer for questions 1, 3 and 4 before real doctors.
2. **The wording** in `bvr-02`. Approved with two changes on 6 Dec 2026. The final read is open.
3. **Which region our database and file storage are in.** Still open. The owner looks it up in the Supabase dashboard.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`bvr-01`](./Tasks/task-bvr-01-counsel-questions.md) | Questions for counsel | S | — | owner |
| [`bvr-02`](./Tasks/task-bvr-02-notice-and-attestation-wording.md) | Patient notice and doctor attestation wording | S | — | owner |
| [`bvr-03`](./Tasks/task-bvr-03-browser-capture-trial.md) | Trial: recording in real browsers | M | — | owner reads the result |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`COMPLIANCE.md`](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (§C consent, §F data lifecycle) · [`Legal/shown/booking-and-recording.md`](../../../../../../Legal/shown/booking-and-recording.md) · the [rec-v2 charter](../../../../August%202026/17-08-2026/recording-governance-v2/plan-recording-governance-v2-charter.md)

---

**Last Updated:** 2026-12-06
