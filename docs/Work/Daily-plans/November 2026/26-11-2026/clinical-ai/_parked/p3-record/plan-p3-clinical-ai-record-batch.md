# Plan p3 — Clinical AI: the record

> **🅿️ Parked 26 Nov 2026 — do not start.** The owner made the Halo Sense agent in the record the first phase and is reviewing everything else. See [`../README.md`](../README.md).

## 26 Nov 2026 — Batch `clinical-ai` / `p3-record` (`cai-12`, `cai-13`, `cai-14`, `cai-15`, `cai-16`)

> **Status:** Planned 26 Nov 2026, rewritten the same day after reading the code. Not started. Starts after `cai-06`. Migrations: Possibly one for document storage, applied by the owner.
> **Production:** yes. Every feature here is outside medical-device rules (REG doc §4) and ships when its gate passes.
> **Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p2-writing/`](../p2-writing/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p3-clinical-ai-record.md`](./Tasks/EXECUTION-ORDER-p3-clinical-ai-record.md)

---

## Why this phase

Doctors need the patient's history fast. Much of the display already exists (trends, results flowsheet, growth charts, consult timeline, lab extraction with verification). This phase connects it to Halo Sense, extends document reading beyond labs, and keeps everything to information management, with no interpretation of our own.

---

## Decision lock

Inherit REG-1…12 and CA-1…13.

| ID | Decision |
|---|---|
| **RC-1** | Ask the record answers from stored records with a link to each source. It does not interpret. "Is this high?" shows the lab's own flag and range only. |
| **RC-2** | Trend questions open the existing charts. No new interpretive text. |
| **RC-3** | Document reading extracts as written, with the lab's own flags, as suggestions with the page shown. |
| **RC-4** | Photo and scanned-document reading stays off until CA-8 holds, with its own switch. |

---

## Acceptance gate

- [ ] "Last HbA1c?" answers with value, date, and link.
- [ ] "Show BP trend" opens the existing trend chart.
- [ ] A dummy discharge summary and an old prescription become suggestions with page links, then accepted into the record.
- [ ] Photo reading is unavailable unless CA-8 holds.

---

## Scope Guard — DO NOT TOUCH

- No interpretation, risk scoring, or abnormal-trend judgement of our own.
- No new image analysis.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-12`](./Tasks/task-cai-12-ask-the-record.md) | Ask the record | M | cai-06 |
| [`cai-13`](./Tasks/task-cai-13-trends-from-chart-mode.md) | Trends and timeline from chart mode | S | cai-12 |
| [`cai-14`](./Tasks/task-cai-14-record-reader-documents.md) | Record reader for documents | L | cai-06 |
| [`cai-15`](./Tasks/task-cai-15-record-reader-photos.md) | Record reader for photos | M | cai-14 |
| [`cai-16`](./Tasks/task-cai-16-phase-3-gate.md) | Phase 3 gate | S | cai-12…cai-15 |
