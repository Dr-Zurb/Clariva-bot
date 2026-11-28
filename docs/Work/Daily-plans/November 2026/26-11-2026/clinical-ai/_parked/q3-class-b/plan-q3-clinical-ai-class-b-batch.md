# Plan q3 — Clinical AI: Class B candidates

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `q3-class-b` (`cai-40`…`cai-45`)

> **Status:** Planned 26 Nov 2026. Not started. Starts after `cai-39`. `cai-40` can start after `cai-34`. Migrations: None in production.
> **Production:** locked. Nothing in this phase runs in production before registration or licence (REG-2, LK-1).
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../q2-class-a/`](../q2-class-a/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-q3-clinical-ai-class-b.md`](./Tasks/EXECUTION-ORDER-q3-clinical-ai-class-b.md)

---

## Why this phase

Interaction and dose checks, differential suggestions, and next-test suggestions drive clinical management and need a licence. Building them now, locked out of production, with a clinical-investigation protocol ready, shortens the path to the licence.

---

## Decision lock

Inherit REG-1…12, CA-1…10, and LK-1…4.

| ID | Decision |
|---|---|
| **CB-1** | Interaction, allergy, and dose rules come from a licensed or verified drug knowledge source, not from a language model. |
| **CB-2** | Every suggestion shows its basis and source, so the doctor can review it. |
| **CB-3** | The live Safety check is handled by the consultant's view (REG-12). This phase builds its licensed successor. |
| **CB-4** | Real-patient use starts only under clinical-investigation permission (MD-22/MD-23). |

---

## Acceptance gate

- [ ] In staging, interaction and dose checks flag the planted issues in the case library with sources.
- [ ] Differential and next-test suggestions show their basis and citations.
- [ ] The clinical-investigation protocol is drafted and reviewed by the consultant.
- [ ] Production refuses all three modules.

---

## Scope Guard — DO NOT TOUCH

- Production stays locked.
- No real patients, no doctor demos, until the test licence and permission.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-40`](./Tasks/task-cai-40-drug-knowledge-source.md) | Drug knowledge source | M | cai-34 |
| [`cai-41`](./Tasks/task-cai-41-interaction-and-dose-checks.md) | Interaction, allergy, and dose checks (locked) | L | cai-40 |
| [`cai-42`](./Tasks/task-cai-42-differential-suggestions.md) | Differential suggestions with sources (locked) | L | cai-39 |
| [`cai-43`](./Tasks/task-cai-43-next-test-suggestions.md) | Next-test suggestions (locked) | M | cai-39 |
| [`cai-44`](./Tasks/task-cai-44-clinical-investigation-protocol.md) | Test licence and clinical-investigation protocol | M | cai-41, cai-42, cai-43 |
| [`cai-45`](./Tasks/task-cai-45-phase-q3-gate.md) | Phase q3 gate | S | cai-44 |
