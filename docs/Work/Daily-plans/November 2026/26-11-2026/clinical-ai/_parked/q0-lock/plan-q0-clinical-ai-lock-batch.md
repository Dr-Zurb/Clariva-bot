# Plan q0 — Clinical AI: licence lock and staging

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `q0-lock` (`cai-31`…`cai-34`)

> **Status:** Planned 26 Nov 2026. Not started. Starts now, beside launch readiness. Staging needs the owner to provision services. Migrations: None in production. Staging gets its own database.
> **Production:** locked. Nothing in this phase runs in production before registration or licence (REG-2, LK-1).
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Runs beside Track A
> **Exec order:** [`Tasks/EXECUTION-ORDER-q0-clinical-ai-lock.md`](./Tasks/EXECUTION-ORDER-q0-clinical-ai-lock.md)

---

## Why this phase

The licensed product can be built now only if it can never reach production or a real patient before registration or licence. This phase builds that wall in code, a staging environment with no real patient data, and a library of synthetic cases to build and validate against.

---

## Decision lock

Inherit REG-1…12, CA-1…10, and LK-1…4.

| ID | Decision |
|---|---|
| **LK-1** | Every regulated module has its own switch. In production the switch is refused unless that module's registration or licence number is recorded in validated config. The server checks this at start-up and fails fast. |
| **LK-2** | Staging holds synthetic patients only. No production data is ever copied into it. |
| **LK-3** | No doctor outside the team uses, sees a demo of, or is trained on a regulated module until the test licence (MD-13) is granted (guidance §12.1). Team members building it may use staging. |
| **LK-4** | Synthetic cases are reviewed by a medically trained reviewer and versioned. |

---

## Acceptance gate

- [ ] Production start-up fails if any regulated switch is on without a recorded number.
- [ ] No regulated entry point appears in the production build.
- [ ] Staging runs with synthetic patients only.
- [ ] The synthetic case library exists, reviewed and versioned.

---

## Scope Guard — DO NOT TOUCH

- No regulated feature logic in this phase.
- No production data in staging.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-31`](./Tasks/task-cai-31-licence-lock.md) | The licence lock | M | lr-07 |
| [`cai-32`](./Tasks/task-cai-32-staging-environment.md) | Staging environment with synthetic patients | M | lr-07 |
| [`cai-33`](./Tasks/task-cai-33-synthetic-case-library.md) | Synthetic case library | M | cai-32 |
| [`cai-34`](./Tasks/task-cai-34-phase-q0-gate.md) | Phase q0 gate | S | cai-31, cai-32, cai-33 |
