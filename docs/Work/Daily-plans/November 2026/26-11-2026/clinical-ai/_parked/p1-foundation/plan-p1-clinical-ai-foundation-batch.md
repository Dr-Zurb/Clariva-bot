# Plan p1 — Clinical AI: foundation

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `p1-foundation` (`cai-46`, `cai-47`, `cai-01`, `cai-02`, `cai-04`, `cai-03`, `cai-05`, `cai-06`)

> **Status:** Planned 26 Nov 2026, rewritten the same day after reading the code. Not started. Starts after `lr-07`. `cai-46` and `cai-47` can start at once: they close live gaps. Migrations: One or two (consent records, clinical agreement), applied by the owner.
> **Production:** yes. Every feature here is outside medical-device rules (REG doc §4) and ships when its gate passes.
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Depends on [`../../launch-readiness/`](../../../launch-readiness/README.md)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p1-clinical-ai-foundation.md`](./Tasks/EXECUTION-ORDER-p1-clinical-ai-foundation.md)

---

## Why this phase

Every clinical AI feature needs the same base: the patient's consent, the doctor's clinical agreement and switch, a sealed Halo Sense on the record, one standard for suggestions the doctor accepts, and a router that keeps clinical questions on the right side of the device line. This phase also closes two privacy gaps in AI that is already live in the record: the chart parsers send a dictated patient name to OpenAI (they only remove phone numbers and emails), and the dictation mic uses the browser's speech recognition, which in Chrome sends audio to Google.

---

## Decision lock

Inherit REG-1…12 and CA-1…13.

| ID | Decision |
|---|---|
| **FD-1** | Chart mode needs all three: the clinical switch on, the doctor's clinical agreement, and the patient's consent for the purpose in use. |
| **FD-2** | The chart chat is sealed (CA-2). It is not the Social chat, keeps no notes, and ends when the doctor leaves the patient. |
| **FD-3** | The one-patient data class stays refused for every skill except chart skills, which declare exactly which chart facts they read. |
| **FD-4** | One suggestion standard for every AI output in the record, old and new: marked, sourced, accepted or edited or rejected by the doctor, audited without values. Pending suggestions left at **Send** are discarded with a notice. |
| **FD-5** | Uncertain questions are treated as clinical. The facts-only reply names no diagnosis, dose, ranking, or next test of its own. |
| **FD-6** | Every AI call from the record, existing parsers included, masks identity first with the Halo Sense mask and the doctor's own patient names. |
| **FD-7** | Dictation audio goes only to a provider whose terms are recorded. Until `cai-48`, the owner's interim decision applies (`cai-47`). |

---

## Acceptance gate

- [ ] A dummy patient without consent: chart mode is unavailable and says why.
- [ ] With consent: Halo Sense opens on the record. "What could this be?" gets recorded facts with links and no diagnosis.
- [ ] A dummy patient name dictated or typed into the describe-visit bar never reaches the model.
- [ ] The dictation interim decision is applied and recorded.
- [ ] Existing proposals (describe-visit groups, ICD proposal, complaint refine, lab verify) follow the suggestion standard and write audit events without values.
- [ ] Leaving the patient ends the chat. The Social chat is untouched. Switching clinical AI off removes every clinical entry point.

---

## Scope Guard — DO NOT TOUCH

- No transcription, document, or writing features (later phases).
- No diagnosis, dose, or next-test suggestion of any kind.
- No behaviour regression in existing parsers: the same inputs give the same structured outputs.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-46`](../../p1-agent/Tasks/task-cai-46-mask-chart-parsers.md) | Mask the chart AI parsers | M | lr-07 |
| [`cai-47`](./Tasks/task-cai-47-dictation-interim.md) | Dictation: interim decision | S | lr-07 |
| [`cai-01`](../../p1-agent/Tasks/task-cai-01-patient-notice-and-consent.md) | Patient AI notice and consent | M | lr-07 |
| [`cai-02`](../../p1-agent/Tasks/task-cai-02-clinical-switch-and-agreement.md) | Clinical switch, agreement, and provider terms | M | lr-07 |
| [`cai-04`](./Tasks/task-cai-04-suggestion-standard.md) | One suggestion standard, with sources and audit | M | lr-07 |
| [`cai-03`](../../p1-agent/Tasks/task-cai-03-chart-mode.md) | Chart mode for Halo Sense | L | cai-01, cai-02 |
| [`cai-05`](../../p1-agent/Tasks/task-cai-05-clinical-question-router.md) | Clinical question router and facts-only reply | M | cai-03, cai-04 |
| [`cai-06`](./Tasks/task-cai-06-phase-1-gate.md) | Phase 1 gate | S | cai-05, cai-46, cai-47 |
