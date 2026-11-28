# Plan p4 — Clinical AI: scribe and voice

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `p4-scribe` (`cai-17`, `cai-48`, `cai-18`, `cai-19`, `cai-20`, `cai-21`, `cai-22`)

> **Status:** Planned 26 Nov 2026, rewritten the same day after reading the code. Not started. Starts after `cai-06`. Migrations: Possibly one for in-clinic recordings, applied by the owner.
> **Production:** yes. Every feature here is outside medical-device rules (REG doc §4) and ships when its gate passes.
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p3-record/`](../p3-record/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./Tasks/EXECUTION-ORDER-p4-clinical-ai-scribe.md)

---

## Why this phase

Doctors can already dictate into the describe-visit bar, but the audio goes through the browser's speech engine, and nothing listens to the consult itself. This phase measures speech accuracy on Indian mixed-language consults first, moves dictation onto a provider with recorded terms, and adds a scribe that writes down only what was said.

---

## Decision lock

Inherit REG-1…12 and CA-1…13.

| ID | Decision |
|---|---|
| **SC-1** | The scribe writes down only what was said. It never adds a diagnosis, medicine, dose, or finding that nobody said. Unsure means left out. |
| **SC-2** | Every scribed item links to its moment in the transcript. |
| **SC-3** | Medicines come from what the doctor said. Dose, frequency, and duration are filled only if spoken. |
| **SC-4** | Recording in clinic needs patient consent and a visible indicator. Audio is kept only as long as decided. |
| **SC-5** | The speech provider is chosen from measured results, for both dictation and two-person consults. |

---

## Acceptance gate

- [ ] Dictation in the describe-visit bar runs on the chosen provider.
- [ ] No consent: no recording.
- [ ] A dummy Hinglish consult becomes suggestions, each linked to its moment. Nothing appears that was not said.
- [ ] Dictated medicines have blank doses unless spoken.
- [ ] The scribe eval rates are recorded and meet the owner's threshold.

---

## Scope Guard — DO NOT TOUCH

- No suggestion of what the doctor should do.
- No diagnosis inferred from symptoms.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-17`](./Tasks/task-cai-17-speech-evaluation.md) | Speech provider evaluation | M | cai-06 |
| [`cai-48`](./Tasks/task-cai-48-dictation-on-our-provider.md) | Dictation on the chosen provider | M | cai-17 |
| [`cai-18`](./Tasks/task-cai-18-in-clinic-capture.md) | In-clinic capture | M | cai-17 |
| [`cai-19`](./Tasks/task-cai-19-notes-from-what-was-said.md) | Notes from what was said | L | cai-18 |
| [`cai-20`](./Tasks/task-cai-20-prescription-from-speech.md) | Prescription from what the doctor said: harden | M | cai-19 |
| [`cai-21`](./Tasks/task-cai-21-scribe-eval.md) | Scribe eval: omissions and inventions | M | cai-19, cai-20 |
| [`cai-22`](./Tasks/task-cai-22-phase-4-gate.md) | Phase 4 gate | S | cai-17…cai-21, cai-48 |
