# Task soc-74: One email when it is their turn

## 📋 Task Overview

A job runs every 5 minutes. When one side’s line has sat unread by the other side for 10 minutes, the other side gets one email. At most one per card per person per hour. The email holds no words from the line and no card title. It says there is a new note on a content card, with a link to sign in.

**Program / Phase:** social-assist · Phase 22 (the other person hears about it)
**Batch:** [`plan-p22-social-assist-thread-alerts-batch.md`](../plan-p22-social-assist-thread-alerts-batch.md)
**Execution order:** [`EXECUTION-ORDER-p22-social-assist-thread-alerts.md`](./EXECUTION-ORDER-p22-social-assist-thread-alerts.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-13. A line unread for 10 minutes sends one email. A second line within the hour does not. A failed send leaves `notified_at` empty. The letter has no words and no title. Gate `soc-76` is not walked.

**Change Type:**
- [x] **Create new** — the nudge job, its loop, and its cron route
- [x] **Update existing** — `config/env.ts`, `routes/cron.ts`, `index.ts`

**Current State:**
- ✅ **What exists:** `sendEmail` (Resend, never throws, skips with no key). `getDoctorEmail` in `notification-service.ts`. The editor’s address on their staff login. `social_card_reads` with `read_at` and an empty `notified_at` (`283`). The publish job’s loop and cron route.
- ❌ **What's missing:** A job that finds an unread line older than 10 minutes and sends one email.
- ⚠️ **Notes:** The product note decided “one email when it is the other person’s turn”. Keep the job quiet in the logs. The last commit removed a log line that ran every few seconds.

**Scope Guard:**
- Expected files touched: a new nudge service, a new worker next to `social-card-publish-cron.ts`, `routes/cron.ts`, `index.ts`, `config/env.ts`, `.env.example` if it lists the publish flag, their tests, and `DB_SCHEMA.md` for what `notified_at` means
- No words, no card title, no note, no caption, and no name in the email
- No new table
- Do not change the publish job

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [PRIVACY_BY_DESIGN.md](../../../../../../../Reference/engineering/compliance/PRIVACY_BY_DESIGN.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — `notified_at` on the read row
- [x] **RLS verified?** Y — the job uses the service role. No policy change
- [x] **Any PHI in logs?** No. Log counts only. Never the address, the words, or the title
- [x] **External API or AI call?** Y — Resend. The body names nothing from the card. Close review
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Who gets one
- [ ] 1.1 Look only at Making cards handed to an active editor login with the Cut check
- [ ] 1.2 For each side, find the oldest line from the other side after that side’s read time
- [ ] 1.3 Send when that line is older than 10 minutes, and `notified_at` is empty or earlier than that line
- [ ] 1.4 Never send twice within an hour for the same card and person
- [ ] 1.5 Skip a suspended or deleted editor, a card that has left Making, and a card no longer handed over
- [ ] 1.6 One query finds the candidates. Not one query per card

### 2. The email
- [ ] 2.1 Subject and body say there is a new note on a content card in Halo Aid, and give the sign-in link to the card
- [ ] 2.2 No words from the line, no card title, no note, no caption, no name
- [ ] 2.3 The doctor’s address comes from `getDoctorEmail`. The editor’s comes from their login. Both are read at send time and not stored

### 3. Marking
- [ ] 3.1 Set `notified_at` only when `sendEmail` returns true
- [ ] 3.2 A failed send tries again on the next run, still within the hourly limit

### 4. Running
- [ ] 4.1 A loop every 5 minutes, switched by a new flag in `config/env.ts`, on in production by default, like the publish flag
- [ ] 4.2 `POST /cron/social-card-nudge` with `CRON_SECRET` runs the same job
- [ ] 4.3 A run that sends nothing logs nothing. A run that sends logs the count

### 5. Verification
- [ ] 5.1 A test: a line 11 minutes old and unread sends one email
- [ ] 5.2 A test: a line 9 minutes old sends none
- [ ] 5.3 A test: a read after the line sends none
- [ ] 5.4 A test: a second line within the hour sends none
- [ ] 5.5 A test: a suspended editor gets none
- [ ] 5.6 A test: the subject and body contain neither the line’s words nor the card title
- [ ] 5.7 A test: `notified_at` stays empty when `sendEmail` returns false
- [ ] 5.8 A test: the cron route refuses without `CRON_SECRET`

---

## 📁 Files to Create/Update

- ❌ `backend/src/services/social-card-nudge-service.ts`
- ❌ `backend/src/workers/social-card-nudge-cron.ts`
- ⚠️ `backend/src/routes/cron.ts`
- ⚠️ `backend/src/index.ts` — start and stop the loop next to the publish loop
- ⚠️ `backend/src/config/env.ts`
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md` — what `notified_at` means
- ❌ Tests for the service, the worker, and the cron route

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-24, CH-25, and CH-26.
- Never read `process.env`. Use `config/env.ts`.
- Throw typed errors. The loop catches and logs a run that throws, as the publish loop does.
- Plain text email, as `sendEmail` already sends.

---

## ✅ Acceptance & Verification Criteria

- [ ] A person away from the app hears about a line within 15 minutes
- [ ] Nobody gets more than one email per card per hour
- [ ] Nothing from the card leaves in the email

---

## 📝 Notes

Residual: there is no way to turn these emails off yet. Record it on the batch when the gate passes.

---

## 🔗 Related Tasks

- [`task-soc-69-read-times.md`](../../p21-thread-seen/Tasks/task-soc-69-read-times.md) — the read row and `notified_at`
- [`task-soc-75-in-app-alert.md`](./task-soc-75-in-app-alert.md) — the alert inside the app

---

**Last Updated:** 2026-11-13
**Pattern:** `social-card-publish-cron.ts` and its cron route
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
