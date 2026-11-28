# Plan — Launch readiness

## 26 Nov 2026 — Batch `launch-readiness` (`lr-01`…`07`)

> **Status:** Planned 26 Nov 2026. Not started. Single batch, one gate. No migration.
> **Product plan:** [`v1.md`](../../../../Product%20plans/clinical-ai/v1.md) — Track 0
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6, §11
> **Exec order:** [`Tasks/EXECUTION-ORDER-launch-readiness.md`](./Tasks/EXECUTION-ORDER-launch-readiness.md)

---

## Why this batch

The launch is doctors on social media (REG-1). Halo Sense phases 5–12 are built but exist only on one laptop, Render runs the old build, models used by chart helpers shut down on 14 Jan 2027, and the data duties that apply now (CERT-In) have no runbook. This batch makes the launch real and safe. It comes before any clinical AI work.

---

## Decision lock

Inherit REG-1…12.

| ID | Decision |
|---|---|
| **LR-1** | Nothing is committed or pushed without the owner's approval. No secret file is ever committed. |
| **LR-2** | Facts about hosting and vendors are written with the date checked. Unknown is written as unknown. |
| **LR-3** | No infrastructure moves in this batch. Findings go to the owner. |
| **LR-4** | Live copy makes no clinical-AI claim (REG-6). |

---

## Acceptance gate

- [ ] Phases 5–12 are on a branch with a pull request. No secret is committed.
- [ ] Render runs the new build with the Halo Sense settings. `lio-54` is walked on Render or its misses are written.
- [ ] `SUBPROCESSORS.md` lists every patient-data vendor with region and terms.
- [ ] No model default points at a model shut down on 14 Jan 2027.
- [ ] The incident runbook exists and has been practised once.
- [ ] Live copy makes no clinical-AI claim and does not market the Safety check.
- [ ] The owner has recorded the trademark check status for "Halo".

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lr-01`](./Tasks/task-lr-01-save-the-work.md) | Save the work on a branch | S |  |
| [`lr-02`](./Tasks/task-lr-02-hosting-and-vendors.md) | Hosting, vendors, and the data map | M |  |
| [`lr-03`](./Tasks/task-lr-03-deploy-and-walk.md) | Deploy and walk on Render | M | lr-01, lr-04 |
| [`lr-04`](./Tasks/task-lr-04-model-shutdown.md) | Move off models that shut down | M |  |
| [`lr-05`](./Tasks/task-lr-05-incident-runbook.md) | Incident runbook | M | lr-02 |
| [`lr-06`](./Tasks/task-lr-06-copy-check.md) | Copy check: no clinical-AI claims | S |  |
| [`lr-07`](./Tasks/task-lr-07-launch-readiness-gate.md) | Launch readiness gate | S | lr-01…lr-06 |
