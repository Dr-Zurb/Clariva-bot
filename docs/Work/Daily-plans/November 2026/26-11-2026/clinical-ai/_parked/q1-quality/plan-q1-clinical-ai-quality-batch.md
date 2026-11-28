# Plan q1 — Clinical AI: quality system

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `q1-quality` (`cai-23`…`cai-30`)

> **Status:** Planned 26 Nov 2026. Not started. Starts now, beside launch readiness. Migrations: None.
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Runs beside Track A
> **Exec order:** [`Tasks/EXECUTION-ORDER-q1-clinical-ai-quality.md`](./Tasks/EXECUTION-ORDER-q1-clinical-ai-quality.md)

---

## Why this phase

Registration and licensing need a quality system and a device file. It is the slowest part of the pass, so it starts now, mostly as documents in the repo, mapped onto how the team already works (System T: plans, tasks, gates, evals).

---

## Decision lock

Inherit REG-1…12 and CA-1…10.

| ID | Decision |
|---|---|
| **QS-1** | Quality documents live in `docs/Reference/quality/`. They describe how we already work and close gaps; they do not invent a second process. |
| **QS-2** | Software safety classes (IEC 62304) are set per feature. They are separate from the CDSCO device class. |
| **QS-3** | The consultant reviews the pack before anything is filed (CA-10). |

---

## Acceptance gate

- [ ] The consultant has the pack.
- [ ] The consultant's classification for every feature in the register is recorded in the REG doc §4.
- [ ] q2 and q3 scope is decided and written into the product plan.

---

## Scope Guard — DO NOT TOUCH

- No regulated feature is built in this phase.
- Documents only, except the software inventory automation.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-23`](./Tasks/task-cai-23-software-development-plan.md) | Software development plan | M | lr-07 |
| [`cai-24`](./Tasks/task-cai-24-risk-management.md) | Risk management | M | lr-07 |
| [`cai-25`](./Tasks/task-cai-25-change-control-and-acp.md) | Change control and algorithm change protocol | M | lr-07 |
| [`cai-26`](./Tasks/task-cai-26-software-inventory.md) | Software inventory | M | lr-07 |
| [`cai-27`](./Tasks/task-cai-27-complaints-and-monitoring.md) | Complaints, adverse events, and monitoring | M | lr-07 |
| [`cai-28`](./Tasks/task-cai-28-intended-use-statements.md) | Intended-use statements | M | lr-07 |
| [`cai-29`](./Tasks/task-cai-29-validation-plan.md) | Validation plan and datasets | M | lr-07 |
| [`cai-30`](./Tasks/task-cai-30-consultant-pack-and-gate.md) | Consultant pack and q1 gate | S | cai-23…cai-29 |
