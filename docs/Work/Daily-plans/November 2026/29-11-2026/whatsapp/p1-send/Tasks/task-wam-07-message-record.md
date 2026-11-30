# Task wam-07: Message record

## 📋 Task Overview

Keep one record for every patient message we start, on every channel: what moment it was for, which channel, which template, and what happened to it. The webhook updates WhatsApp rows as Meta reports. This is the source for the doctor's delivery view (`wam-15`) and for counting messages (Phase 3).

**Program / Phase:** whatsapp · Phase 1 (send)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/whatsapp/v1.md) — WA-9
**Batch:** [`plan-p1-whatsapp-send-batch.md`](../plan-p1-whatsapp-send-batch.md) — WS-4
**Execution order:** [`EXECUTION-ORDER-p1-whatsapp-send.md`](./EXECUTION-ORDER-p1-whatsapp-send.md)
**Estimated Time:** 4 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **New feature** — a migration and a service

**Current State:**
- ✅ **What exists:**
  - `dispatchFanOut` in `backend/src/services/notification-service.ts` returns one outcome per channel (`FanOutChannelOutcome` in `backend/src/types/notification.ts`). `logFanOutResult` logs it. Nothing is stored.
  - `auditNotificationSent` writes an audit row when any channel sent. It does not say which channel, or whether the message arrived.
  - Retention rules for webhook metadata are in COMPLIANCE.md (processed 30 days, failed 90 days, never the payload).
- ❌ **What's missing:** A stored, per-message record with delivery status.
- ⚠️ **Notes:** Keep this separate from `audit_logs`. Audit says who did what. This says what happened to a message.

**Scope Guard:**
- Expected files touched: one migration and its unit test, a message-record service, `types/notification.ts`, `DB_SCHEMA.md`, `RLS_POLICIES.md`, and COMPLIANCE.md's retention section
- Callers are wired in `wam-08` and `wam-09`

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md) · [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (retention, §D)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — metadata linked to an appointment or prescription. No text, no phone, no link (WS-4).
  - [ ] **RLS verified?** Y — a doctor reads rows for their own appointments. Writes are server only.
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — propose a retention period, for example 13 months so a year of counts is possible. The owner decides. It goes with the doctor's account deletion.

---

## ✅ Task Breakdown

### 1. Migration
- [ ] 1.1 Read the notification and audit migrations and the migration rules first
- [ ] 1.2 One row per message per channel: the doctor, the appointment or prescription it belongs to, the moment (for example the pre-visit stage, booking confirmed, prescription ready), the kind (visit message or extra messaging, WA-8), the channel, the template name and language for WhatsApp, the status (accepted, delivered, read, failed, skipped), the reason for a skip, the provider's error code, the provider's message id, and the time of each status
- [ ] 1.3 Look-up by the provider's message id is fast and unique, so webhook updates find their row
- [ ] 1.4 RLS as above. Write the rollback note in the file.
- [ ] 1.5 A migration unit test

### 2. Service
- [ ] 2.1 Record a send outcome
- [ ] 2.2 Apply a status update by provider message id. Status only moves forward (accepted → delivered → read). Failed can follow accepted or delivered. A late "delivered" after "read" is ignored.
- [ ] 2.3 A doctor-scoped read of a visit's messages, for `wam-15`
- [ ] 2.4 A per-doctor count of WhatsApp messages for a calendar month, split by kind (visit or extra), for Phase 3's ceiling and packs (WA-8). Prescriptions are counted like any other visit message. No API yet.

### 3. Retention
- [ ] 3.1 Propose the retention period in COMPLIANCE.md, owner approves
- [ ] 3.2 Clean-up follows the existing retention worker pattern (`dashboard-events-retention-cron` is the nearest)

### 4. Verification
- [ ] 4.1 Unit tests: record, then update; out-of-order updates; an unknown message id is ignored; the monthly count splits visit and extra
- [ ] 4.2 Backend type-check and lint
- [ ] 4.3 The owner applies the migration. Record the date in Notes.

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No message text, phone number, link, or token in any column
- The owner applies the migration. Do not apply it.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every outcome can be stored, and every WhatsApp status applied
- [ ] Doctors read only their own rows
- [ ] Retention is written down and enforced

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`wam-08`](./task-wam-08-webhook.md) — status updates
- [`wam-09`](./task-wam-09-channel-order.md) — send outcomes
- [`wam-15`](../../p2-visits/Tasks/task-wam-15-delivery-status-for-doctor.md) — the doctor's view

---

**Last Updated:** 2026-11-29
