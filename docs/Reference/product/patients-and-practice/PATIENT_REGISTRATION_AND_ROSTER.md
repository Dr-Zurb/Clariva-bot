# Patient registration vs early intake (doctor roster)

**Audience:** Engineers, product, and support. **Scope:** What “registered” means for the **doctor dashboard Patients list**, versus ongoing bot **intake** (data collection, reminders, consent). This note does **not** replace the full booking narrative — see [APPOINTMENT_BOOKING_FLOW.md](../booking/APPOINTMENT_BOOKING_FLOW.md).

---

## Two ideas (do not conflate)

| Concept | Meaning |
|--------|---------|
| **Early intake** | Conversation state, fields collected, consent where applicable, reminders, and persistence needed to convert visits — analogous to a saved cart. A row may exist on `patients` and be linked to a conversation **before** the doctor should treat them as “on the panel.” |
| **Registered (roster / Patients list)** | For the **default doctor Patients API**, a patient appears only when they are linked to that doctor (appointments and/or conversations) **and** they have a **non-null `medical_record_number` (MRN)**. MRN is assigned via the same idempotent path used after first payment or after no-payment booking completion (migration 046 RPC `assign_patient_mrn`). |

**Important:** Not everyone who chats with the bot appears in **Patients**. Merged placeholder rows stay excluded by existing name/phone rules.

---

## How MRN gets assigned (summary)

| Path | Trigger |
|------|---------|
| **Paid online booking** | Payment success webhook → `assignMrnAfterPayment` (existing). |
| **₹0, waived, or no payment step** | Booking finalized without gateway capture → `ensurePatientMrnIfEligible` (delegates to the same RPC; no-op if MRN already set). |

Paid and zero-fee paths both converge on the same idempotent assignment — retries do not create duplicate MRNs.

---

## Daily plan & task links

- **Context & principles:** [15-04-2026 daily README](../Work/Daily-plans/April%202026/15-04-2026/README.md)
- **List filter (MRN gate):** [task-01](../Work/Daily-plans/April%202026/15-04-2026/task-01-patients-list-mrn-filter.md)
- **Zero-fee / no-payment MRN:** [task-02](../Work/Daily-plans/April%202026/15-04-2026/task-02-mrn-zero-fee-booking-complete.md)

---

## Deferred: doctor-created patients

Manual “add patient” from the doctor UI is **out of scope** until roster rules are finalized. See [deferred-doctor-ui-add-patient-2026-04.md](../../../Work/capture/features/patients/deferred-doctor-ui-add-patient-2026-04.md).

---

## Internal runbook (dashboard vs operations)

- **Doctor dashboard — Patients** — Shows **registered** patients (MRN present), subject to merge filters. Use this list when the doctor asks “who is on my panel from the bot.”
- **Operations / nurture** — Conversations, reminders, and stored intake data may still be relevant for follow-up **even when** the patient is not yet on the Patients list. Low visibility in the dashboard does not mean “no record.”

---

## Large lists (thousands of patients)

*Added 13 Dec 2026.* The list must load in about 2 to 3 seconds for a clinic with 10,000 rows. Rules that keep it that way:

- **Who is on the list:** patients registered under the doctor, plus patients linked to the doctor by an appointment or a conversation. The desk lookup (`lean=true` with `q` or an identity field) covers only patients registered under the doctor, so do not use it where the full list is expected.
- **Reading many rows:** use `fetchAllPages` in `backend/src/utils/bulk-reads.ts`. It reads 1,000 rows at a time, the pages after the first together. Give every paged query a unique sort column.
- **Never put every patient id in one request.** Over a few hundred ids the request fails. Read the doctor's rows and match in memory, or split the ids with `idChunks` and `mapLimited`.
- **Patients page:** one request loads the first 200 patients (latest visit first), which fills pages 1 to 4. Later pages, searches and filters ask the server.
- **Top search (Cmd-K):** sends the typed text as `q` after a short pause and asks for 8 patients.
- **When it fails:** the page retries once, or stops waiting after 25 seconds, then shows the error with Retry. The top search says it did not load. It must never say "No results" after a failure, because the clinic could then register the patient twice.

## Tiles on the Patients page

*Added 13 Dec 2026.* Each tile shows the number of patients that its filter lists. The tile and the filter use one rule and leave out the same people: archived, merged, unregistered, and not linked to the doctor. Two things to know:

- **Archived patients are never counted,** even if they are overdue or have an unfinished consult. Restore the patient to see them in a tile again.
- **Follow-up overdue:** a prescription asked the patient back by a date, that date has passed, and the patient has no appointment with the doctor on or after it. A cancelled or missed appointment does not count, so the patient stays overdue. One that is booked ahead does count. The tile, the filter and the badge on the row all use `overdueFollowUps` in `backend/src/utils/follow-up-overdue.ts`.

---

## Implementation pointers (code)

- `listPatientsForDoctor`, `listPatientsForDoctorFiltered` — `backend/src/services/patient-service.ts`
- Tile counts — `computePatientsKpis` in `backend/src/services/patient-overview-service.ts`
- Patients page data — `frontend/hooks/queries/usePatientsListQuery.ts`
- Top search — `frontend/lib/search/patients.ts`
- `assignMrnAfterPayment` / `ensurePatientMrnIfEligible` — `backend/src/services/patient-service.ts`
- Payment webhook MRN — `backend/src/workers/webhook-worker.ts`
- Zero-amount slot completion — `backend/src/services/slot-selection-service.ts`
- Free-of-cost booking — `backend/src/services/appointment-service.ts` (`bookAppointment`)

### See also

- [ANALYTICS_INTAKE_VS_REGISTERED.md](./ANALYTICS_INTAKE_VS_REGISTERED.md) — optional funnel analytics (intake vs registered)

---

**Last updated:** 2026-12-13
