# Row-Level Security (RLS) Policies
## Supabase Critical - Define Data Ownership & Access

**⚠️ CRITICAL: RLS is the primary security mechanism. All tables MUST have RLS enabled.**

---

## 🎯 Purpose

This file defines row-level security rules, who can read/write what, JWT claims used, and service role rules.

**This file owns:**
- Row-level security rules
- Who can read/write what
- JWT claims used
- Service role rules

**This file MUST NOT contain:**
- App logic (see ARCHITECTURE.md)
- Controller code (see RECIPES.md)
- Database schema (see DB_SCHEMA.md)

---

## 📋 Related Files

- [DB_SCHEMA.md](../architecture/DB_SCHEMA.md) - Database schema and table definitions
- [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) - Database usage patterns
- [COMPLIANCE.md](./COMPLIANCE.md) - Access control requirements

---

## 🔒 RLS Overview

**Rule:** RLS is enabled on all tables by default.

**Enforcement:**
- RLS policies are checked on every query
- Policies apply to all users **except service role**
- Policies are enforced at database level (not application level)

**CRITICAL:** Service role **can bypass RLS**; therefore its use is **extremely restricted**. Service role should ONLY be used:
- For admin operations that require system-level access
- In server-side functions that require unrestricted access
- With explicit approval and audit logging

**Benefits:**
- Defense in depth (security at database layer)
- Prevents data leakage even if application code has bugs
- Required for compliance (HIPAA)

---

## 👤 User Context

### JWT Claims

**Available in RLS policies:**
- `auth.uid()` - User ID from JWT
- `auth.jwt()` - Full JWT payload
- `auth.role()` - User role ('authenticated' | 'anon' | 'service_role')

**Example:**
```sql
-- Check if user ID matches
auth.uid() = doctor_id

-- Check user role
auth.role() = 'authenticated'
```

---

## 📊 Table Policies

### `appointments` Table

**RLS Enabled:** ✅ Yes

**Read Policy:**
```sql
-- Users can only read their own appointments
CREATE POLICY "Users can read own appointments"
ON appointments FOR SELECT
USING (auth.uid() = doctor_id);
```

**Insert Policy:**
```sql
-- Users can only create appointments for themselves
CREATE POLICY "Users can insert own appointments"
ON appointments FOR INSERT
WITH CHECK (auth.uid() = doctor_id);
```

**Update Policy:**
```sql
-- Users can only update their own appointments
CREATE POLICY "Users can update own appointments"
ON appointments FOR UPDATE
USING (auth.uid() = doctor_id)
WITH CHECK (auth.uid() = doctor_id);
```

**Delete Policy:**
```sql
-- Users can only delete their own appointments
CREATE POLICY "Users can delete own appointments"
ON appointments FOR DELETE
USING (auth.uid() = doctor_id);
```

**Rationale:**
- Doctors own their appointments
- Patients are identified by phone (not user accounts)
- Only appointment owner can access

---

### `care_episodes` Table (migration 036, SFU-02)

**RLS Enabled:** ✅ Yes

**Pattern:** Same as `prescriptions` / `appointments` — ownership via `doctor_id = auth.uid()`.

**Policies (migration 036):**
```sql
CREATE POLICY "Users can read own care episodes"
ON care_episodes FOR SELECT
USING (auth.uid() = doctor_id);

CREATE POLICY "Users can insert own care episodes"
ON care_episodes FOR INSERT
WITH CHECK (auth.uid() = doctor_id);

CREATE POLICY "Users can update own care episodes"
ON care_episodes FOR UPDATE
USING (auth.uid() = doctor_id)
WITH CHECK (auth.uid() = doctor_id);

CREATE POLICY "Users can delete own care episodes"
ON care_episodes FOR DELETE
USING (auth.uid() = doctor_id);
```

**Rationale:**
- Doctors see and manage episode rows for their practice.
- Webhook/worker flows use **service role** (bypasses RLS), consistent with other backend writers.

---

### `opd_queue_entries` Table (migration 028)

**RLS Enabled:** ✅ Yes

**Pattern:** Same ownership as appointments — `doctor_id = auth.uid()`.

**Policies:**
```sql
CREATE POLICY "Doctors can read own opd queue entries"
  ON opd_queue_entries FOR SELECT
  USING (doctor_id = auth.uid());

CREATE POLICY "Doctors can insert own opd queue entries"
  ON opd_queue_entries FOR INSERT
  WITH CHECK (doctor_id = auth.uid());

CREATE POLICY "Doctors can update own opd queue entries"
  ON opd_queue_entries FOR UPDATE
  USING (doctor_id = auth.uid())
  WITH CHECK (doctor_id = auth.uid());

CREATE POLICY "Doctors can delete own opd queue entries"
  ON opd_queue_entries FOR DELETE
  USING (doctor_id = auth.uid());
```

**Rationale:**
- Queue rows belong to the doctor; patient access is via **server-side APIs** (service role), not patient JWT.
- `service_role` bypasses RLS for backend admin client.

---

### `payments` Table

**RLS Enabled:** ✅ Yes

**Read Policy:**
```sql
-- Doctors can read payments for their appointments
CREATE POLICY "Doctors can read own payments"
ON payments FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM appointments
    WHERE appointments.id = payments.appointment_id
    AND appointments.doctor_id = auth.uid()
  )
);
```

**Insert Policy:**
```sql
-- Service role only (webhook worker creates payment records)
CREATE POLICY "Service role can insert payments"
ON payments FOR INSERT
WITH CHECK (auth.role() = 'service_role');
```

**Update Policy:**
```sql
-- Service role only (webhook worker updates status)
CREATE POLICY "Service role can update payments"
ON payments FOR UPDATE
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
```

**Delete Policy:** None (payments are immutable; no delete)

**Rationale:**
- Doctors read payments via appointments (doctor-only)
- Webhook worker (service role) creates/updates on payment events
- No user can insert/update payments directly

---

### `webhook_idempotency` Table

**RLS Enabled:** ✅ Yes

**Read Policy:**
```sql
-- Service role only (no user access)
CREATE POLICY "Service role can read webhook idempotency"
ON webhook_idempotency FOR SELECT
USING (auth.role() = 'service_role');
```

**Insert Policy:**
```sql
-- Service role only
CREATE POLICY "Service role can insert webhook idempotency"
ON webhook_idempotency FOR INSERT
WITH CHECK (auth.role() = 'service_role');
```

**Update Policy:**
```sql
-- Service role only
CREATE POLICY "Service role can update webhook idempotency"
ON webhook_idempotency FOR UPDATE
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
```

**Rationale:**
- Webhook processing is system-level (not user-level)
- No user should access webhook data
- Prevents data leakage

---

### `audit_logs` Table

**RLS Enabled:** ✅ Yes

**Read Policy:**
```sql
-- Users can read their own audit logs
-- Admins can read all audit logs
CREATE POLICY "Users can read own audit logs"
ON audit_logs FOR SELECT
USING (
  auth.uid() = user_id OR
  auth.jwt() ->> 'role' = 'admin'
  
  -- **CRITICAL:** Admin role claim MUST be minted server-side only (never client-controlled)
  -- Admin role claim MUST be mapped from a database table (e.g., user_roles table)
  -- NEVER trust client-provided role claims without server-side verification
);
```

**Insert Policy:**
```sql
-- Service role only (application inserts audit logs)
CREATE POLICY "Service role can insert audit logs"
ON audit_logs FOR INSERT
WITH CHECK (auth.role() = 'service_role');
```

**Update/Delete Policy:**
```sql
-- No updates or deletes (immutable audit trail)
-- No policy = no access (default deny)
```

**Rationale:**
- Audit logs must be immutable (append-only)
- Users can review their own audit history
- Admins need full access for compliance reviews

---

### `patients` Table

**RLS Enabled:** ✅ Yes (migration 002)

**Current MVP:** Service role used for all writes (webhook worker creates/updates patients). Doctors can read patients linked to their conversations.

**Read Policy:**
```sql
-- Doctors can read patients linked to their conversations
CREATE POLICY "Doctors can read linked patients"
ON patients FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM conversations
    WHERE conversations.patient_id = patients.id
    AND conversations.doctor_id = auth.uid()
  )
);
```

**Insert/Update/Delete Policy:**
```sql
-- Service role only (created/updated via webhook/conversation flow)
CREATE POLICY "Service role can insert patients" ...
CREATE POLICY "Service role can update patients" ...
CREATE POLICY "Service role can delete patients" ...
```

**Rationale:**
- Patients are created by webhook worker (no user context) → service role for writes
- Doctors access patients only via their conversations (defense in depth)

---

### `conversations` Table

**RLS Enabled:** ✅ Yes (migration 002)

**Read Policy:**
```sql
-- Doctors can read their own conversations
CREATE POLICY "Doctors can read own conversations"
ON conversations FOR SELECT
USING (auth.uid() = doctor_id);
```

**Insert/Update/Delete Policy:**
```sql
-- Service role only (created/updated via webhook)
CREATE POLICY "Service role can insert conversations" ...
CREATE POLICY "Service role can update conversations" ...
CREATE POLICY "Service role can delete conversations" ...
```

**Rationale:**
- Conversations are created by webhook worker → service role for writes
- Doctors own their conversations (doctor_id = auth.uid())
- `automated_messaging_opted_out_at` (migration 239) is covered by the existing row policies — no new policy.

---

### `messages` Table

**RLS Enabled:** ✅ Yes (migration 002)

**Read Policy:**
```sql
-- Doctors can read messages from their own conversations
CREATE POLICY "Doctors can read messages from own conversations"
ON messages FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM conversations
    WHERE conversations.id = messages.conversation_id
    AND conversations.doctor_id = auth.uid()
  )
);
```

**Insert/Update/Delete Policy:**
```sql
-- Service role only (created via webhook)
CREATE POLICY "Service role can insert messages" ...
CREATE POLICY "Service role can update messages" ...
CREATE POLICY "Service role can delete messages" ...
```

**Rationale:**
- Messages are created by webhook worker → service role for writes
- Doctors access messages only via their conversations

---

## 🔑 Service Role Rules

### When to Use Service Role

**Service role MUST be used for:**
- Webhook processing (no user context)
- System-level operations (background jobs)
- Admin operations (when explicitly required)
- Audit log insertion (application-level, not user-level)

**Service role MUST NOT be used for:**
- ❌ User-initiated requests (use user context)
- ❌ Bypassing RLS "for convenience"
- ❌ Operations that should respect user permissions

**Example:**
```typescript
// ✅ CORRECT - Service role for webhook processing
const { data } = await supabaseAdmin
  .from('webhook_idempotency')
  .insert({ eventId, provider, status: 'processing' });

// ❌ WRONG - Service role to bypass user permissions
const { data } = await supabaseAdmin
  .from('appointments')
  .select('*'); // Bypasses RLS - WRONG
```

---

## 👥 Ownership Rules

### Appointment Ownership

**Rule:** Appointments belong to doctors (users).

**Enforcement:**
- `doctor_id` column must match `auth.uid()`
- RLS policy enforces `auth.uid() = doctor_id`
- Application code must validate ownership (defense in depth)

**Patient Data:**
- Patients are identified by phone (not user accounts)
- Patient data is stored encrypted
- Patient data is accessible only to appointment owner (doctor)

---

## 🔐 Permission Model

### Read Permissions

**Users can read:**
- Their own appointments
- Their own audit logs

**Users cannot read:**
- Other users' appointments
- Webhook data
- Other users' audit logs (unless admin)

---

### Write Permissions

**Users can write:**
- Their own appointments (create, update, delete)

**Users cannot write:**
- Other users' appointments
- Webhook data
- Audit logs (application-only)

---

### Admin Permissions

**Admins can read:**
- All appointments (for compliance reviews)
- All audit logs (for compliance reviews)

**Admins cannot write:**
- Appointments (unless explicitly allowed)
- Audit logs (immutable)

**Admin Detection:**
```sql
-- Check admin role in JWT
auth.jwt() ->> 'role' = 'admin'
```

---

### `visit_lab_order_fulfillments` Table (migration 238)

**RLS Enabled:** ✅ Yes

**Policies:** `auth.uid() = doctor_id` (SELECT / INSERT / UPDATE / DELETE).

**Access:** Doctor JWT matches `doctor_id`. Desk staff write through the service-role backend (`upsertLabOrderFulfillments`). Same defence-in-depth pattern as `visit_documents` (233).

**Writes:** Upsert or delete one row per `(appointment_id, order_id)`. `document_id` ON DELETE CASCADE returns an uploaded order to pending.

---

### `visit_payments` Table (migration 223, reversal columns 225)

**RLS Enabled:** ✅ Yes

**Policies:** None. Deny-all for `anon` / `authenticated`.

**Access:** Service-role backend only (`collectVisitPayment`, `recordTillReversal`, `getDeskHisab`). Staff and doctors reach it through `allowStaff` + `resolveActingDoctor`. No `auth.uid()` policies.

**Writes:** INSERT only. UPDATE/DELETE are blocked by trigger (`reject_visit_payments_mutation`). Reversal is a new row (`method = reversal`), never an update of the collect.

---

### `visit_narrative_provenance` Table (migration 224)

**RLS Enabled:** ✅ Yes

**Policies:** None. Deny-all for `anon` / `authenticated`.

**Access:** Service-role backend only. Doctor scoping is at the endpoint (`vnt-03` / `vnt-04` writers). No `auth.uid()` policies.

**Writes:** INSERT only from the application. UPDATE always raises. Direct DELETE raises. `ON DELETE CASCADE` from `consultation_transcripts` (and session / appointment) is the sole erase path.

---

## `social_card_reads` (migration 283)

**RLS Enabled:** ✅ Yes

**Policies:**
- `social_card_reads_select` — `SELECT` where `doctor_id = auth.uid()` or `editor_can_read_social_card_turn(card_id)`. That function is the check from migration 282: the active editor this Making card was handed to, when that login can cut. An empty capability list counts as cut.

**Writes:** No insert, update, or delete policy. The service role writes the time. The row holds a time, not words and not a name.

**Realtime:** The table is in `supabase_realtime` so an open sheet hears the other side’s read. The client asks the server. It does not trust the pushed row.

## `social_card_pings` (migration 284)

**RLS Enabled:** ✅ Yes

**Policies:**
- `social_card_pings_select` — `SELECT` where `doctor_id = auth.uid()` or `editor_user_id = auth.uid()`. The editor login is written on the row when the wake is written. This does not use `editor_can_read_social_card_turn`, because that check is false after the handoff ends and the editor’s open sheet still has to hear it.

**Writes:** No insert, update, or delete policy. The service role writes the wake. The row holds a kind and a time. No words, no path, and no title. Rows older than a day are deleted by the nudge job. Deleting the card deletes them.

**Realtime:** The table is in `supabase_realtime`. The client asks the server for the card. It does not show the pushed row.

## `social_card_changes` (migration 285)

**RLS Enabled:** ✅ Yes

**Policies:**
- `social_card_changes_select` — `SELECT` where `doctor_id = auth.uid()` or `editor_can_read_social_card_turn(card_id)`. That function is the check from migration 282. It is not rewritten here.

**Writes:** No insert, update, or delete policy. The service role writes the row. A round holds at most 30 rows, drafts counted together, and a card holds at most 150 (migration `286`). A turn pointer, when set, is a turn on the same card. Deleting that turn clears the pointer. Deleting the card deletes the rows.

## `social_card_timeline` (migration 286)

**RLS Enabled:** ✅ Yes

**Policies:**
- `social_card_timeline_select` — `SELECT` where `doctor_id = auth.uid()` or `editor_can_read_social_card_turn(card_id)`. That function is the check from migration 282. It is not rewritten here.

**Writes:** No insert, update, or delete policy. The service role writes the step. A step is a kind, numbers, a role, and a time. No words, no name, and no file path. Deleting the card deletes the steps. Ending a handoff and **Mark ready** do not.

**Realtime:** The table is in `supabase_realtime`. The client asks the server for the card. It does not show the pushed row.

**Realtime:** The table is in `supabase_realtime`. The client asks the server for the list. It does not show the pushed row. The line is not logged.

## Storage — `social-card-files` (migration 247)

Private bucket for a marketing file on a social card. Path starts with `{doctor_id}/`. Doctors get SELECT-own on that first folder. No INSERT, UPDATE, or DELETE policies. The service role mints the signed upload URL and deletes the object when the card or the file is removed. The original file name is not stored.

## Storage — `clinic-branding` (migration 212)

Private bucket. Path `{doctor_id}/logo.{png|jpg}`. Doctors get SELECT-own on the first folder segment (`auth.uid()`). No INSERT/UPDATE/DELETE policies — writes go through the service-role backend (signed upload URL + register). Public patients read via the HMAC-gated `/api/v1/public/prescriptions/:id/logo` route, never `getPublicUrl`.

## `liora_agreements` (migration 287)

**RLS Enabled:** ✅ Yes

**Policies:**
- `liora_agreements_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role writes the version and the times. The row holds a date stamp and two times. No message. A desk login is not the doctor, so it reads nothing. Deleting the account deletes the row.

## `liora_daily_usage` (migration 287)

**RLS Enabled:** ✅ Yes

**Policies:**
- `liora_daily_usage_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role adds the day's numbers through `liora_count_ask`. The row holds counts and token totals. No words. A desk login reads nothing. Deleting the account deletes the rows.

## `clinical_ai_daily_usage` (migration 292)

**RLS Enabled:** ✅ Yes

**Policies:**
- `clinical_ai_daily_usage_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role adds the day's visit numbers through `clinical_ai_count_ask`. The row holds counts and token totals. No words and no patient id. A desk login reads nothing. Deleting the account deletes the rows. Migration 292 was applied on 28 Nov 2026.

## `liora_profiles` (migration 288)

**RLS Enabled:** ✅ Yes

**Policies:**
- `liora_profiles_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role writes city, languages, and claims. Specialty is not in this table. A desk login reads nothing. Deleting the account deletes the row. Migration `288` applied 21 Nov 2026.

## `liora_ratings` (migration 290)

**RLS Enabled:** ✅ Yes

**Policies:**
- `liora_ratings_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role writes the skill, the rating, the model, the page kind, and the time. The row holds no question and no answer. A desk login reads nothing. Deleting the account deletes the rows. The owner applied migration `290` on 25 Nov 2026.

## `clinical_ai_agreements` (migration 291)

**RLS Enabled:** ✅ Yes. Not applied yet. The owner reviews the file before it is applied.

**Policies:**
- `clinical_ai_agreements_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role writes the version and the times. The row holds a date stamp and two times. No message. A desk login reads nothing. Deleting the account deletes the row.

## `clinical_ai_consents` (migration 291)

**RLS Enabled:** ✅ Yes. Not applied yet. The owner reviews the file before it is applied.

**Policies:**
- `clinical_ai_consents_select_own` — `SELECT` where `doctor_id = auth.uid()`.

**Writes:** No insert, update, or delete policy. The service role writes the notice version, the purpose (`chart` or `teleconsult`), the capture (`join`, `link`, `qr`, or `verbal`), and the times. No name and no note text. Another doctor’s id matches no row. Deleting the account or the patient deletes the row. Withdrawal sets `withdrawn_at`. It does not delete the visit note.

## Handout library (migrations 302 to 304)

- `doctor_handouts`, `doctor_handout_versions` and `doctor_handout_folders`: `SELECT` where `doctor_id = auth.uid()`.
- `prescription_handouts`: `SELECT` where the prescription is the doctor's own.
- `handout_share_links`: no policy. Only the server can read the codes.
- No write policy on any of them. The service role writes.
- Storage bucket `doctor-handouts`: private, no storage policy. The server makes every upload and download link.

---

## My notes (migrations 307, 308)

- `doctor_note_pages` and `doctor_note_pictures`: `SELECT` where `doctor_id = auth.uid()`. Clinic staff have no access.
- No write policy. The service role writes.
- `note_pictures_to_delete()`: only the service role can run it.
- Storage bucket `doctor-note-pictures`: private, no storage policy. The server saves each picture and makes each link.

---

## What a doctor agreed to (migration 311)

- `doctor_agreements` and `doctor_agreement_later`: row security on, no policy. Only the server reads and writes, for the doctor in the token. Staff logins are refused.

---

## Help requests (migration 309)

- `support_requests`, `support_messages` and `support_bugs`: row security on, no policy. Only the server reads and writes, and it checks who is asking: a person gets what they sent, an admin gets all.
- `record_app_crash()`: only the service role can run it.
- Storage bucket `support-photos`: private, no storage policy. The server saves each photo and makes each link.

---

## `consult_voice_captures` (migration 296)

**RLS Enabled:** ✅ Yes. Applied by the owner on 6 Dec 2026. A read-only check that day: the anon key reads 0 rows and lists 0 objects. A doctor-token check waits for the first real row.

**Policies:**
- `consult_voice_captures_select_own_doctor`: `SELECT` where `session_id` is one of the doctor's own `consultation_sessions` (`doctor_id = auth.uid()`).

**Writes:** No insert, update, or delete policy. The service role writes:
- the patient's answer (`yes`, `no` or `withdrawn`), who gave it, the notice version and language;
- the capture times, length, size and gaps;
- the keep tick, who set it, when, and when it locks;
- the deletion time and reason.

The row holds no file path, no name and no free text. A patient reads nothing directly; the server answers for them. Another doctor reads nothing. Deleting the session deletes the row. The voice file itself is guarded separately by `recording_artifact_index`, which restricts session deletion.

## Storage — `consult-voice` (migration 296)

Private bucket for consult voice recorded in the doctor's browser. Audio types only (`audio/webm`, `audio/mp4`, `audio/ogg`), with a 100 MB cap per object. Both limits are set in the migration and are provisional until the `bvr-03` trial. **No storage policy of any kind.** No doctor or patient can read, list, write, or delete. The server mints a signed upload URL for one fixed path per piece and is the only reader. The first folder is the consultation session id; keys hold ids and numbers only. Not kept means the server deletes the object.

## Older recording tables

Documented 6 Dec 2026 (browser-recording `bvr-19`). Columns are in [DB_SCHEMA.md](../architecture/DB_SCHEMA.md#older-recording-tables-twilio-recording-rec-v2). The service role writes every one of them. Patients and doctors reach recordings only through the server.

| Table | Migration | RLS | Policies |
|---|---|---|---|
| `signed_url_revocation` | `054` | ✅ Enabled | None. Service role only. |
| `account_deletion_audit` | `054` | ✅ Enabled | None. Service role only. |
| `regulatory_retention_policy` | `055` | ✅ Enabled | None. Service role only. |
| `recording_artifact_index` | `056` | ✅ Enabled | None. Service role only. |
| `archival_history` | `057` | ✅ Enabled | None. Service role only. |
| `consultation_transcripts` | `061` | ✅ Enabled | None. Service role only. No new rows while transcription is off (`bvr-05`). |
| `consultation_recording_audit` | `064` | ⚠️ **Not enabled in any migration** | None. The migration calls it service-role-only, but no migration runs `ENABLE ROW LEVEL SECURITY` on it (checked 6 Dec 2026). Migration `300` (written 6 Dec 2026, **not yet applied**) turns it on with no policy. Open item for the owner: apply `300`. |
| `recording_access_audit` | `065` | ✅ Enabled | None. Service role only. |
| `video_escalation_audit` | `070` | ✅ Enabled | `video_escalation_audit_select_participants`: `SELECT` where the session's `doctor_id = auth.uid()` or its `patient_id = auth.uid()`. |
| `video_otp_window` | `070` | ✅ Enabled | `video_otp_window_select_self`: `SELECT` where `patient_id = auth.uid()`. |
| `video_replay_otp_attempts` | `074` | ✅ Enabled | None. Service role only. |
| `doctor_recording_attestation` | `210` | ✅ Enabled | None. Service role only. |

## 🚫 Never Do These

**AI Agents MUST NEVER:**
- ❌ Disable RLS "for testing"
- ❌ Use service role to bypass user permissions
- ❌ Create policies that allow all users access
- ❌ Skip ownership validation in application code
- ❌ Expose user data to other users

**Rationale:**
- RLS is defense in depth
- Service role bypasses all security
- Broad access violates compliance
- Application validation can have bugs (use RLS as backup)

---

## 📝 Version

**Last Updated:** 2026-01-30  
**Version:** 1.1.0

---

## See Also

- [DB_SCHEMA.md](../architecture/DB_SCHEMA.md) - Table definitions
- [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) - Database usage patterns
- [COMPLIANCE.md](./COMPLIANCE.md) - Access control requirements