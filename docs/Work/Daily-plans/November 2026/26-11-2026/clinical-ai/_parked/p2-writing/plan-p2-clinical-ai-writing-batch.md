# Plan p2 — Clinical AI: writing and the patient's language

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `p2-writing` (`cai-49`, `cai-50`, `cai-51`, `cai-07`, `cai-08`, `cai-09`, `cai-10`, `cai-11`)

> **Status:** Planned 26 Nov 2026, rewritten the same day after reading the code. Not started. Starts after `cai-06`. `cai-49` and the fixed tables in `cai-50` need no AI and can start after `lr-07`. Migrations: One (patient preferred language), applied by the owner.
> **Production:** yes. Every feature here is outside medical-device rules (REG doc §4) and ships when its gate passes.
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p1-foundation/`](../p1-foundation/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p2-clinical-ai-writing.md`](./Tasks/EXECUTION-ORDER-p2-clinical-ai-writing.md)

---

## Why this phase

Doctors write the same explanations every day, and many patients read Hindi or Marathi more easily than English. Today the prescription goes out in English only: the PDF uses Helvetica, which cannot print Devanagari, and labels come from English tables. Everything in this phase communicates the doctor's own decisions, so it stays outside device rules.

---

## Decision lock

Inherit REG-1…12 and CA-1…13.

| ID | Decision |
|---|---|
| **WT-1** | Advice drafts send only the condition the doctor chose and the language. Nothing else from the record. |
| **WT-2** | Advice is general patient education: diet, activity, warning signs, when to return. No new medicine, no dose. |
| **WT-3** | Translation keeps the doctor's meaning. Medical terms are marked **Check this**. |
| **WT-4** | Letters and certificates are written with placeholders. Names and IDs are filled on the doctor's screen. |
| **WT-5** | Every AI output is a suggestion under the standard (`cai-04`). The never list applies. |
| **WT-6** | Structured medicine instructions (frequency, food timing, dose units, duration) are translated with fixed, reviewed tables, not AI. AI translates only free text, shown to the doctor before **Send**. |
| **WT-7** | Nothing reaches the patient except through the doctor's **Send**. The patient summary adds nothing the doctor did not decide (Telemedicine Practice Guidelines §5.4). |

---

## Acceptance gate

- [ ] A patient's preferred language is set and shown in the record.
- [ ] A prescription for a Hindi-preferring patient prints medicine instructions in Hindi and English, with correct Devanagari.
- [ ] The patient's share page and the Instagram or email summary use the same language.
- [ ] The doctor previews the patient summary before **Send**. It contains only what the doctor decided.
- [ ] Advice for a doctor-chosen condition in Marathi arrives as a suggestion and is inserted after review, with no dose.
- [ ] A referral letter shows the real name on screen while the model saw only a placeholder.

---

## Scope Guard — DO NOT TOUCH

- No diagnosis, dose, or new medicine in any draft or translation.
- No sending outside the existing **Send** flow.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-49`](./Tasks/task-cai-49-patient-preferred-language.md) | The patient's preferred language | M | lr-07 |
| [`cai-50`](./Tasks/task-cai-50-instructions-in-patient-language.md) | Medicine instructions in the patient's language | L | cai-49 |
| [`cai-51`](./Tasks/task-cai-51-patient-visit-summary.md) | Patient visit summary in their language | M | cai-50 |
| [`cai-07`](./Tasks/task-cai-07-advice-drafts.md) | Advice drafts by condition and language | M | cai-06 |
| [`cai-08`](./Tasks/task-cai-08-translate-advice.md) | Translate the doctor's advice | S | cai-07 |
| [`cai-09`](./Tasks/task-cai-09-referral-letters.md) | Referral letters | M | cai-06 |
| [`cai-10`](./Tasks/task-cai-10-certificates.md) | Certificates | S | cai-06 |
| [`cai-11`](./Tasks/task-cai-11-phase-2-gate.md) | Phase 2 gate | S | cai-07…cai-10, cai-49…cai-51 |
