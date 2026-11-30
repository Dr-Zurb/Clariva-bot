# Task wam-05: WhatsApp opt-in record

## 📋 Task Overview

Record whether a patient agreed to WhatsApp messages from a doctor: yes or no, when, how, and who recorded it. Give the backend one way to read it before a send, and one way to change it (opt in, opt out, and STOP by phone).

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-5
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md) — WS-3
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **New feature** — a migration, a service, and booking APIs that accept the choice

**Current State:**
- ✅ **What exists:**
  - `patients` has a general `consent_status`, `consent_granted_at`, `consent_revoked_at`, and `consent_method` (migrations `005`, `006`). See `DB_SCHEMA.md` ~L153.
  - Patient identity is per doctor (migrations `113`–`115`, `backend/scripts/backfill-perdoctor-patient-identity.ts`).
  - Booking paths: `POST /api/v1/appointments/book`, `POST /api/v1/bookings/public/checkout`, and the desk's `POST /api/v1/patients`.
  - The latest migration on 29 Nov 2026 is `292`.
- ❌ **What's missing:** Any record of channel consent, WhatsApp or other.
- ⚠️ **Notes:** The general consent is for collecting data. It is not consent to WhatsApp messages. Do not reuse it.

**Scope Guard:**
- Expected files touched: one migration and its unit test, an opt-in service, the three booking controllers' Zod schemas and their services, `CONTRACTS.md`, `DB_SCHEMA.md`, `RLS_POLICIES.md`
- No UI (that is `wam-06`)

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md) · [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §C

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — consent state tied to a patient
  - [ ] **RLS verified?** Y — a doctor reads their own patients' state. Writes are server only.
- [ ] **Any PHI in logs?** No. Log the patient id and the new state only.
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — the record goes with the patient record, and follows its deletion rules, including account deletion

---

## ✅ Task Breakdown

### 1. Migration
- [ ] 1.1 Read the patient and consent migrations (`005`, `006`, `113`–`115`) and the migration rules first
- [ ] 1.2 Store the WhatsApp choice for a patient of a doctor: the state (opted in, opted out, or never asked), when it last changed, the method (booking page, desk, STOP reply, visit page), and who recorded it (the patient, or a staff user id)
- [ ] 1.3 RLS as above. Write the rollback note in the file.
- [ ] 1.4 A migration unit test in the style of the existing ones

### 2. Service
- [ ] 2.1 Read: may we WhatsApp this patient for this doctor?
- [ ] 2.2 Set: opt in or opt out, with method and actor. An audit event for each change (COMPLIANCE §D).
- [ ] 2.3 STOP by phone: opts that phone out for every doctor's patient with the same number (last 10 digits, as patient matching does). Returns how many records changed, never which.

### 3. Booking APIs
- [ ] 3.1 The three booking paths accept an optional WhatsApp choice, validated with Zod in the controller
- [ ] 3.2 A missing choice leaves the state unchanged. It is never treated as yes.
- [ ] 3.3 A returning patient who ticks it again is opted in again

### 4. Docs
- [ ] 4.1 `CONTRACTS.md`: the new optional field on each booking request
- [ ] 4.2 `DB_SCHEMA.md` and `RLS_POLICIES.md`: the new storage and its access

### 5. Verification
- [ ] 5.1 Unit tests: never asked means no; opt in, then out; STOP across two doctors; a missing field changes nothing
- [ ] 5.2 Backend type-check and lint for the touched files
- [ ] 5.3 The owner applies the migration. A dummy booking with the choice set shows the state on that patient. Record the date in Notes.

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Business rules and database access in the service. Controllers validate and orchestrate (STANDARDS.md).
- The owner applies the migration. Do not apply it.

---

## ✅ Acceptance & Verification Criteria

- [ ] No send path can treat "never asked" as yes
- [ ] STOP opts a phone out everywhere
- [ ] Every change is audited with method and actor

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`wam-06`](./task-wam-06-opt-in-capture.md) — the UI that sets it
- [`wam-08`](./task-wam-08-webhook.md) — STOP
- [`wam-09`](./task-wam-09-channel-order.md) — reads it before every send

---

**Last Updated:** 2026-11-29
