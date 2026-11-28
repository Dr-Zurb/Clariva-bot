# Plan q2 — Clinical AI: Class A candidates

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `q2-class-a` (`cai-35`…`cai-39`)

> **Status:** Planned 26 Nov 2026. Not started. Starts after `cai-34` and `cai-06`. Migrations: None in production.
> **Production:** locked. Nothing in this phase runs in production before registration or licence (REG-2, LK-1).
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../q0-lock/`](../q0-lock/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-q2-clinical-ai-class-a.md`](./Tasks/EXECUTION-ORDER-q2-clinical-ai-class-a.md)

---

## Why this phase

Features that inform clinical management for non-critical conditions are likely Class A, which needs registration rather than a licence. Building them now, locked out of production, means the registration can be filed as soon as the consultant confirms the class.

---

## Decision lock

Inherit REG-1…12, CA-1…10, and LK-1…4.

| ID | Decision |
|---|---|
| **CA2-1** | Inform only: aggregate and list options with citations. No ranking, no "most likely", no dose. |
| **CA2-2** | Guideline content comes from a versioned, citable source library. Every option shows its source. |
| **CA2-3** | The consultant's classification may change the design. Rework is expected and accepted. |

---

## Acceptance gate

- [ ] In staging, the clinical summary aggregates a synthetic patient's record with links.
- [ ] Guideline options for a doctor-confirmed condition list options with citations and no ranking or dose.
- [ ] Validation results meet the plan's criteria.
- [ ] Production refuses both modules.

---

## Scope Guard — DO NOT TOUCH

- Production stays locked.
- No doctor demos without the test licence.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-35`](./Tasks/task-cai-35-guideline-source-library.md) | Guideline source library | M | cai-34 |
| [`cai-36`](./Tasks/task-cai-36-clinical-summary.md) | AI clinical summary (locked) | M | cai-34, cai-06 |
| [`cai-37`](./Tasks/task-cai-37-guideline-options.md) | Guideline options with citations (locked) | L | cai-35, cai-36 |
| [`cai-38`](./Tasks/task-cai-38-class-a-validation.md) | Class A validation on synthetic cases | M | cai-36, cai-37 |
| [`cai-39`](./Tasks/task-cai-39-phase-q2-gate.md) | Phase q2 gate | S | cai-38 |
