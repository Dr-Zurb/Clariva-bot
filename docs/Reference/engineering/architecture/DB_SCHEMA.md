# Database Schema
## Stop Agents from Inventing Columns

**⚠️ CRITICAL: This schema is authoritative. Do not add columns without explicit approval.**

---

## 🎯 Purpose

This file documents all database tables, columns, types, relationships, and indexes.

**This file owns:**
- Tables
- Columns
- Types
- Relationships
- Indexes
- "Never store X" notes

**This file MUST NOT contain:**
- SQL migrations (those are generated code)
- Business logic (see ARCHITECTURE.md)
- RLS policies (see RLS_POLICIES.md)

---

## 📋 Related Files

- [RLS_POLICIES.md](../compliance/RLS_POLICIES.md) - Row-level security rules
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Database usage patterns
- [COMPLIANCE.md](../compliance/COMPLIANCE.md) - PHI storage requirements

---

## 🗄️ Schema Overview

**Database:** Supabase (PostgreSQL)

**Auth:** Supabase Auth (separate from application schema)

**RLS:** Enabled on all tables (see RLS_POLICIES.md)

---

## 📊 Tables

### `appointments`

**Purpose:** Store appointment bookings

**Columns:**
```sql
id                  UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id           UUID NOT NULL REFERENCES auth.users(id)
patient_id          UUID NULL REFERENCES patients(id) ON DELETE SET NULL  -- e-task-5: resolve patient for payment confirmation DM
patient_name        TEXT NOT NULL  -- Encrypted at rest (platform-level, Supabase encryption-at-rest)
patient_phone       TEXT NOT NULL  -- Encrypted at rest (platform-level, Supabase encryption-at-rest)
appointment_date    TIMESTAMPTZ NOT NULL
status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'no_show'))  -- no_show: migration 031 (OPD-08)
reason_for_visit    TEXT NULL  -- Patient main complaint/symptom (required for new bookings; migration 016)
previsit_context    JSONB NULL -- migration 243 (clk-09): illness chips since, course, tried, aim. NULL if skipped. Not a copy of reason_for_visit.
notes               TEXT NULL  -- Optional patient extras + doctor default_notes (migration 016)
related_appointment_id UUID NULL REFERENCES appointments(id) ON DELETE SET NULL  -- migration 031: same-day return / link to prior visit
opd_event_type      TEXT NOT NULL DEFAULT 'standard' CHECK (opd_event_type IN ('standard', 'return_after_completed'))  -- migration 031
transferred_payment_from_appointment_id UUID NULL REFERENCES appointments(id) ON DELETE SET NULL  -- migration 031: fee entitlement audit
episode_id          UUID NULL REFERENCES care_episodes(id) ON DELETE SET NULL  -- migration 036 (SFU-02): linked course of care
catalog_service_key TEXT NULL  -- migration 036 (SFU-02): matches catalog service_key for pricing / episode matching
care_episode_completion_processed_at TIMESTAMPTZ NULL  -- migration 037 (SFU-04): episode open/increment applied once for this visit
created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
-- Also: teleconsultation columns (021–023); OPD early invite (029): opd_early_invite_expires_at, opd_early_invite_response; OPD doctor delay (030): opd_session_delay_minutes
```

**Indexes:**
- `idx_appointments_doctor_id` ON `doctor_id`
- `idx_appointments_appointment_date` ON `appointment_date`
- `idx_appointments_doctor_status_date` ON `(doctor_id, status, appointment_date)` - **Composite index for common query pattern (filter by doctor + status + date)**
- `idx_appointments_patient_id` ON `patient_id` (e-task-5)
- `idx_appointments_episode_id` ON `episode_id` (SFU-02)

**Relationships:**
- `doctor_id` → `auth.users(id)` (many-to-one)
- `patient_id` → `patients(id)` (optional; used for payment confirmation DM)
- `episode_id` → `care_episodes(id)` (optional; SFU follow-up pricing)

**Never Store:**
- ❌ Patient DOB (not needed for appointments)
- ❌ Social security numbers
- ❌ Insurance information
- ❌ Medical records (not appointment system)

**RLS:** Enabled (see RLS_POLICIES.md)

---

### `care_episodes` (migration **036**, SFU-02)

**Purpose:** Course of care for **patient + doctor + `catalog_service_key`**: follow-up counters, eligibility window, and **locked fee snapshot** when the index visit completes. Lifecycle (create / transition / link index appointment) is implemented in **SFU-04**.

**Columns:**
```sql
id                      UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
patient_id              UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE
catalog_service_key     TEXT NOT NULL  -- slug; matches service catalog service_key
status                  TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exhausted', 'expired', 'closed'))
started_at              TIMESTAMPTZ NOT NULL DEFAULT now()
eligibility_ends_at     TIMESTAMPTZ NULL
followups_used          INTEGER NOT NULL DEFAULT 0
max_followups           INTEGER NOT NULL  -- copy from policy at creation
price_snapshot_json     JSONB NOT NULL  -- per-modality minor units at index completion
index_appointment_id    UUID NULL REFERENCES appointments(id) ON DELETE SET NULL  -- unique when set
created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_care_episodes_patient_id` ON `patient_id`
- `idx_care_episodes_active_lookup` ON `(doctor_id, patient_id, catalog_service_key)` **WHERE** `status = 'active'`
- `idx_care_episodes_index_appointment_id_unique` — partial UNIQUE on `index_appointment_id` WHERE **NOT NULL**

**Relationships:**
- `doctor_id` → `auth.users(id)`
- `patient_id` → `patients(id)`
- `index_appointment_id` → `appointments(id)` (optional; index / opening visit)
- Referenced by `appointments.episode_id`

**Never Store:**
- ❌ PHI beyond linkage IDs (keep clinical content on appointments / other tables)

**RLS:** Enabled (doctor owns via `doctor_id`; see RLS_POLICIES.md). Service role bypasses for workers.

---

### `patients`

**Purpose:** Store patient information (PHI). Supports placeholder patients per platform user (e-task-3). **Identity is per-doctor** (migrations 113–115, rcp-25→rcp-29): the same Instagram sender can have a distinct row under each doctor.

**Columns:**
```sql
id                  UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id           UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL  -- Owning doctor for platform-linked rows (migration 113, rcp-25). NULL for legacy global rows and book-for-other / manual patients (platform NULL).
name                TEXT NOT NULL  -- Encrypted at rest (platform-level)
phone               TEXT NOT NULL  -- Encrypted at rest (platform-level)
date_of_birth       DATE           -- Optional
gender              TEXT           -- Optional
guardian_name       TEXT           -- Optional PHI; father / spouse / other related name (migration 208)
guardian_relation   TEXT           -- Optional; father | spouse | mother | son | daughter (migration 208)
alt_phone           TEXT           -- Optional PHI; second contact, last-10 when set (migration 208)
address             TEXT           -- Optional PHI; free-text address / locality (migration 208)
platform            TEXT           -- Platform name for placeholder lookup (e.g. instagram) - migration 004
platform_external_id TEXT          -- Platform user ID (e.g. Instagram PSID) - migration 004
consent_status      TEXT DEFAULT 'pending' CHECK (consent_status IN ('pending', 'granted', 'revoked'))  -- migration 005
consent_granted_at  TIMESTAMPTZ    -- When consent was granted - migration 005
consent_revoked_at  TIMESTAMPTZ    -- When consent was revoked - migration 006
consent_method      TEXT           -- How consent was obtained (e.g. instagram_dm, owned_booking_page) - migration 005
registered_via      TEXT           -- bot | front_desk | booking_for_other | import | doctor | public_clinic (migration 242). Not PHI. NULL = unknown.
created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_patients_platform` ON `platform` (migration 004)
- `idx_patients_platform_external_id_col` ON `platform_external_id` (migration 007; single-column lookup)
- `idx_patients_doctor_id` ON `doctor_id` (migration 113)
- `idx_patients_alt_phone` ON `alt_phone` **WHERE** `alt_phone IS NOT NULL` (migration 208)
- `idx_patients_doctor_platform_external_id` UNIQUE ON `(doctor_id, platform, platform_external_id)` **WHERE** `platform IS NOT NULL` (migration 113) — **the per-doctor platform identity constraint.** Book-for-other / manual rows (`platform = NULL`) are excluded, so multiple doctors can each have manual patients with the same phone without collision.

**Identity history (do not re-add the dropped index):**
- The legacy **global** `idx_patients_platform_external_id` UNIQUE ON `(platform, platform_external_id)` (migration 004 / renamed 007) was **narrowed to legacy rows only** in migration 114, then **DROPPED** in migration 115 after the `backfill-perdoctor-patient-identity.ts` backfill. Per-doctor uniqueness is now enforced solely by `idx_patients_doctor_platform_external_id`. Do **not** assume global `(platform, platform_external_id)` uniqueness.

**Relationships:**
- `doctor_id` → `auth.users(id)` (nullable; owning doctor for platform-linked rows)
- Referenced by `conversations.patient_id`

**RLS:** Enabled (doctor owns via `doctor_id`; legacy global rows pre-backfill have `doctor_id = NULL`). See RLS_POLICIES.md.

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) Section C (consent), Section F (lifecycle/revocation); migrations 113–115 and `backend/scripts/backfill-perdoctor-patient-identity.ts`

---

### `conversations`

**Purpose:** Store conversation threads between patients and doctors. Links platform DMs to doctor/patient.

**Columns:**
```sql
id                      UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
patient_id              UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE
platform                TEXT NOT NULL CHECK (platform IN ('facebook', 'instagram', 'whatsapp'))
platform_conversation_id TEXT NOT NULL   -- Platform-specific conversation ID
status                  TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'closed'))
metadata                JSONB           -- Conversation state (step, lastIntent, collectedFields). No PHI. (migration 004)
automated_messaging_opted_out_at TIMESTAMPTZ  -- mca-06; NULL = not opted out. Not PHI.
created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Unique constraint:** `(doctor_id, platform, platform_conversation_id)`

**Indexes:**
- `idx_conversations_doctor_id` ON `doctor_id`
- `idx_conversations_patient_id` ON `patient_id`
- `idx_conversations_platform` ON `platform`
- `idx_conversations_platform_conversation_id` ON `platform_conversation_id`

**Relationships:**
- `doctor_id` → `auth.users(id)`
- `patient_id` → `patients(id)`
- Referenced by `messages.conversation_id`

**RLS:** Enabled (doctor-only read; service role for writes; see RLS_POLICIES.md)

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) Section G (conversation state, no PHI in metadata)

---

### `visit_page_links`

**Purpose:** One-hour short code for an Instagram clinic link. Stands in for the signed booking token so the chat message stays short. Not PHI. The code is a capability and must not be logged.

**Columns:**
```sql
code             TEXT PRIMARY KEY
conversation_id  UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE
doctor_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
purpose          TEXT NULL CHECK (purpose IN ('times', 'change'))
expires_at       TIMESTAMPTZ NOT NULL
created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
```

**RLS:** Enabled with no policies. Service role only.

---

### `social_cards`

**Purpose:** One marketing card for a doctor (soc-03, soc-05, soc-07, soc-10, soc-11, soc-12, soc-13, soc-20). Column, title, optional format and topic, the words, an optional file key, an optional time, an optional durable page code, an optional pasted Instagram URL once posted, and a visit count. Not a patient record. Ready requires the file. A time requires Ready and the file, or a posted card keeping the time it went out. Posted requires the URL and has no file. A named column does not hold a file or a time.

**Columns:**
```sql
id          UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
stage       TEXT NOT NULL DEFAULT 'thoughts'
            CHECK (stage IN ('thoughts', 'chosen', 'making', 'ready', 'custom', 'posted'))
title       TEXT NOT NULL
format      TEXT NULL CHECK (format IS NULL OR format IN ('post', 'reel', 'story'))
topic       TEXT NULL
words       JSONB NOT NULL DEFAULT '{}'
file_path   TEXT NULL
source_url  TEXT NULL
axoaid_reason TEXT NULL  -- why AxoAid added it (migration 313), 1-200 characters, NULL on a card a person made. Do not log
scheduled_at TIMESTAMPTZ NULL
make_at     TIMESTAMPTZ NULL
editor_name TEXT NULL
editor_staff_id UUID NULL REFERENCES clinic_staff(id) ON DELETE SET NULL
handoff     TEXT NULL
link_code   TEXT NULL
instagram_url TEXT NULL
visit_count INTEGER NOT NULL DEFAULT 0
column_id   UUID NULL REFERENCES social_columns(id) ON DELETE RESTRICT
deleted_at  TIMESTAMPTZ NULL
publish_attempt_at TIMESTAMPTZ NULL
publish_error TEXT NULL
instagram_media_id TEXT NULL
thumb_path  TEXT NULL
created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `social_cards_doctor_updated_idx` ON `(doctor_id, updated_at DESC)`
- `social_cards_link_code_idx` UNIQUE ON `(link_code)` WHERE `link_code IS NOT NULL`

**Check:** `social_cards_ready_has_file` — `ready` has a `file_path`. Any other stage may have one. `social_cards_time_needs_file` — `scheduled_at` may be set on a Making card, on a Ready card that has a file, or on a posted card that keeps the time it went out. A time on Making is a proposal. The publish job still selects Ready cards only, so that time does not send. `social_cards_make_at_stage` — `make_at` is set only on Chosen or Making. It is when to start making, and it is not a publish. Moving the card off those columns clears it. `social_cards_handoff_stage` — `handoff` is null, or `with_editor` while the card is Making. `editor_name` is set only then. It is the display name, not an email. `editor_staff_id` is the staff link when the card was handed to an editor login. It is null for a typed name, and it becomes null when that login is deleted. The card stays. Do not log the name. `social_card_turns` is one instruction. `writer` is `doctor` or `editor`. `cut` is the cut on the card when the line was saved, empty when that cut is unknown, and at least 1 when set (migration `286`). A line saved before the editor could write, or a line with no writer, stays the doctor’s. The column stores the role, not a name or an email. The line is the text, an optional moment, an optional later end, an optional Resource on that card, and an optional `still_path`. That path is one JPEG of a frame from the file under review. `still_ms` is that frame's time. `still_marks` is a list of arrows, lines, circles, boxes, rounded boxes, triangles, highlights, pen strokes, and short labels, each with a hex color and `by` (`doctor` or `editor`), as fractions of the frame, so the JPEG stays clean. Several frames on one message live in that same object as `frames`, and the first path stays in `still_path`. A stroke can be thin, medium, or thick. A label can be bold and turned. It is not a Resource and it does not post. Deleting the card, or moving it off Making, deletes the lines and those stills. Do not log the text or the path. A new line wakes the open sheet. The doctor can read their own lines. The editor this card was handed to can read them when that login can cut, and an empty capability list counts as cut. Writes stay on the server. `social_card_reads` is one read time per side per card. `reader` is `doctor` or `editor`. `read_at` is that time. `notified_at` is when that side was last emailed about an unread line. It stays empty until a send succeeds. A line unread for 10 minutes sends one email, and not again within the hour. The email has no words and no card title. `social_card_pings` is one wake when a handed card’s file, words, handoff, or stage changes. `kind` is `file`, `words`, `handoff`, or `stage`. `editor_user_id` is the editor login the wake was written for, or empty. The row holds no words, no path, and no title. Deleting the card deletes the wakes. A wake older than a day is deleted by the nudge job. The doctor reads their wakes. The editor login on the row reads that wake, including after the handoff ends. Writes stay on the server. `social_card_changes` is one agreed change on a handed card. `body` is one line of 1–200 characters. `added_by` is `doctor` or `editor`. `turn_id` points at a line on the same card, and deleting that line clears the pointer and leaves the row. `at_ms`, `end_ms`, and `still_index` are copied from that line. `still_index` is 0–5 or empty. `done_by` and `done_at` are both empty or both set. `cut` is empty while the row is current, and a number from 1 once **Next cut** has folded it. `round` is empty while the row is a draft, `0` for the brief, and `1` or more once it belongs to a sent round (migration `286`). A round holds at most 30 rows, drafts counted together, and a card holds at most 150. Deleting the card deletes the rows. Clearing the review lines clears them too. `social_card_timeline` is one step of a handed card: `handed`, `cut`, `sent`, `doctor_file`, `ready`, or `taken_back`. It stores the handoff number, a cut or round number, the copied rounds number, whether a cut was requested, whether a round was extra, and who (`doctor` or `editor`). A card cannot have two cuts with the same number, or two sends of the same round in one handoff. It holds no words, no names, and no file paths. It survives **Mark ready** and the end of a handoff, and it goes when the card is deleted. The doctor reads their steps. The handed editor who can cut reads that card, through the same check as the lines. Writes stay on the server. The doctor reads their rows. The handed editor who can cut reads that card’s rows, through the same check as the lines. Writes stay on the server. Do not log `body`. `social_cards_source_url_len` — `source_url` is empty or 1–500 characters. It is an inspiration link, not the Instagram post. Do not log it. Do not log the object key. `publish_error` is null, `not_connected`, or `meta_rejected`. `instagram_media_id` is the id from a send. Pasting a URL does not set it. `thumb_path` is the small picture kept after the file is removed. Do not log either.

**Link code:** `link_code` is unique when set. No expiry and no conversation. It is not a `visit_page_links` row. Do not log the value.

**Bin:** `deleted_at` hides the card from the board. The file stays so it can be restored. Delete on a binned card, or Empty bin, removes that row, its file, and its code immediately. Thirty days later the service does the same for anything still in the bin.

**Posted:** `social_cards_posted_has_url` — a card that is not `posted` has no `instagram_url`. A `posted` card may have none, which is how a doctor marks “I’ll post it” done, or a link of 1–500 characters. Pasting the URL does not call Instagram. Do not log the URL.

**Visits:** `visit_count` is bookings that started from this card’s code. It is a number. The card has no patient, phone, or appointment id. Deleting an appointment does not rewind the count. A new card from Use again starts at 0.

**Link bookings:** `social_card_link_bookings` stores the calendar day of a booking from a card’s page link. Columns are `id`, `doctor_id`, `card_id`, `booked_on`, `appointment_id`, `created_at`. `appointment_id` dedupes and is never returned and never logged. There is no patient column. RLS owner select where `doctor_id = auth.uid()`.

**Instagram numbers:** `social_card_stats` is one row per card: views, reach, likes, comments, saves, shares, watch time, and when it was measured. An empty cell is unmeasured. `social_account_days` is one row per doctor per day: the follower count that day, and that day’s views when Instagram returns a daily series. `social_account_reach` stores reach, interactions, and views for 7, 30, and 90 days, including the previous window. Those views are the period total. Daily reach is not added. `doctor_instagram.insights_status` is null, `ready`, or `missing`. No comment text. RLS owner select on `doctor_id`.

**File store:** private bucket `social-card-files`. Object key is `{doctor_id}/{object_id}.ext` or `{doctor_id}/{card_id}/{object_id}.ext`. SELECT-own on the first folder. No storage write policies. Not the visit-document bucket and not clinic branding.

**Pile:** `social_card_scraps` holds the extra files on a thought. Ten photos, ten videos, ten audio clips, and ten documents. `position` is 0–39. The key is `{doctor_id}/{card_id}/{object_id}.ext`. Do not log the key. RLS owner select and modify where `doctor_id = auth.uid()`.

**RLS:** Enabled. Owner select and modify where `doctor_id = auth.uid()`. Service role still filters by `doctor_id`.

**See:** [CONTRACTS.md](./CONTRACTS.md) social cards.

---

### `social_columns`

**Purpose:** Columns on the doctor’s board (soc-20). The four opening columns are thoughts, chosen, making, and ready. A named column has kind `custom` and sits immediately before Ready. Not a patient record. Do not log the name.

**Columns:**
```sql
id          UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
kind        TEXT NOT NULL CHECK (kind IN ('thoughts', 'chosen', 'making', 'ready', 'custom'))
name        TEXT NOT NULL
position    INTEGER NOT NULL CHECK (position >= 0)
created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
UNIQUE (doctor_id, position)
```

**Indexes:**
- `social_columns_one_opening_idx` UNIQUE ON `(doctor_id, kind)` WHERE `kind <> 'custom'`

**RLS:** Enabled. Owner select and owner modify where `doctor_id = auth.uid()`. Deleting the account deletes the columns. Deleting a named column does not delete its cards; the service moves those cards to thoughts first. `social_cards.column_id` is `ON DELETE RESTRICT`.

**See:** [CONTRACTS.md](./CONTRACTS.md) social cards.

---

### `messages`

**Purpose:** Store individual messages in conversations. PHI in content (encrypted at rest).

**Columns:**
```sql
id                      UUID PRIMARY KEY DEFAULT gen_random_uuid()
conversation_id         UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE
platform_message_id     TEXT NOT NULL   -- Platform-specific message ID
sender_type             TEXT NOT NULL CHECK (sender_type IN ('patient', 'doctor', 'system'))
content                 TEXT NOT NULL   -- Encrypted at rest (platform-level)
intent                  TEXT            -- Extracted intent (e.g. book_appointment, greeting)
created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Unique constraint:** `(conversation_id, platform_message_id)`

**Indexes:**
- `idx_messages_conversation_id` ON `conversation_id`
- `idx_messages_created_at` ON `created_at`
- `idx_messages_platform_message_id` ON `platform_message_id`

**Relationships:**
- `conversation_id` → `conversations(id)`

**RLS:** Enabled (doctor read via conversation; service role for writes; see RLS_POLICIES.md)

**Never Store:**
- ❌ Raw prompts or responses with PHI in application logs

---

### `webhook_idempotency`

**Purpose:** Prevent duplicate webhook processing

**Columns:**
```sql
event_id            TEXT PRIMARY KEY  -- Platform ID or hash
provider            TEXT NOT NULL CHECK (provider IN ('facebook', 'instagram', 'whatsapp', 'razorpay', 'paypal'))
received_at         TIMESTAMPTZ NOT NULL DEFAULT now()
status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed'))
processed_at        TIMESTAMPTZ
correlation_id      TEXT NOT NULL  -- Request correlation ID
error_message       TEXT
retry_count         INTEGER NOT NULL DEFAULT 0
```

**Indexes:**
- `idx_webhook_idempotency_provider` ON `provider`
- `idx_webhook_idempotency_status` ON `status`
- `idx_webhook_idempotency_received_at` ON `received_at`

**Never Store:**
- ❌ Webhook payload (contains PII) - use dead letter table if needed
- ❌ Patient identifiers in any form
- ❌ Message content (contains PHI)

**RLS:** Enabled (service role only - no user access)

**Retention:**
- Processed webhooks: 30 days
- Failed webhooks: 90 days

**See:** [WEBHOOKS.md](../operations/WEBHOOKS.md) "Idempotency Strategy" section

**Payment webhooks (e-task-4):** Use provider='razorpay' or 'paypal' for payment gateway idempotency.

---

### `payments`

**Purpose:** Store payment records for appointment fees. Supports dual gateway (Razorpay India, PayPal International).

**Columns:**
```sql
id                  UUID PRIMARY KEY DEFAULT gen_random_uuid()
appointment_id      UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
gateway             TEXT NOT NULL CHECK (gateway IN ('razorpay', 'paypal'))
gateway_order_id    TEXT NOT NULL   -- Gateway order/reference ID
gateway_payment_id  TEXT            -- Gateway payment ID (if different)
amount_minor        BIGINT NOT NULL -- Amount in smallest unit (paise INR, cents USD)
currency            TEXT NOT NULL   -- INR, USD, EUR, GBP
status              TEXT NOT NULL CHECK (status IN ('pending', 'captured', 'failed', 'refunded'))
created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_payments_appointment_id` ON `appointment_id`
- `idx_payments_gateway` ON `gateway`
- `idx_payments_gateway_order_id` ON `gateway_order_id` (for webhook reconciliation)

**Relationships:**
- `appointment_id` → `appointments(id)`

**Never Store:**
- ❌ Card numbers, CVV, full PAN
- ❌ Raw payment payloads

**RLS:** Enabled (doctor-only read via appointment; service role for writes)

**See:** [EXTERNAL_SERVICES.md](../operations/EXTERNAL_SERVICES.md) Payment Gateway section

---

### `doctor_settings` (e-task-4.1; extended 012, 025, **028 OPD**, **033 Instagram pause / RBH-09**, **035 SFU-01 service catalog**)

**Purpose:** Per-doctor practice, fees, booking rules, payouts, **OPD mode** (`slot` vs `queue`), **Instagram receptionist pause** (human handoff), and optional **structured service offerings** (modalities + follow-up policy JSON).

**Columns (summary — see migrations):**
```sql
doctor_id               UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
appointment_fee_minor   BIGINT NULL
appointment_fee_currency TEXT NULL
country                 TEXT NULL
practice_name           TEXT NULL
public_slug             TEXT NULL  -- migration 241; unique when set; URL-safe booking path (/d/:slug); not PHI
timezone                TEXT NOT NULL DEFAULT 'Asia/Kolkata'
slot_interval_minutes   INTEGER NOT NULL DEFAULT 15
max_advance_booking_days INTEGER NOT NULL DEFAULT 90
min_advance_hours       INTEGER NOT NULL DEFAULT 0
business_hours_summary  TEXT NULL
cancellation_policy_hours INTEGER NULL
max_appointments_per_day INTEGER NULL
booking_buffer_minutes  INTEGER NULL
welcome_message         TEXT NULL
specialty               TEXT NULL
social_enquiries        TEXT NOT NULL DEFAULT 'yes'  -- migration 232; CHECK (yes | not_yet); Instagram required when yes
address_summary         TEXT NULL
share_address_on_instagram BOOLEAN NULL  -- migration 240; NULL = share when address_summary is set; false = letterhead only
consultation_types      TEXT NULL
service_offerings_json  JSONB NULL  -- migration 035; Zod shape `serviceCatalogV1` in backend (version, services[], modalities, optional followup_policy)
default_notes           TEXT NULL
payout_schedule         TEXT NULL  -- per_appointment | daily | weekly | monthly (025)
payout_minor            BIGINT NULL  -- (025)
razorpay_linked_account_id TEXT NULL  -- (025)
opd_mode                TEXT NOT NULL DEFAULT 'slot'  -- CHECK (slot | queue); migration 028
opd_policies            JSONB NULL   -- optional keys (OPD-08): `slot_join_grace_minutes` (int; patient join window after scheduled start, slot mode); `reschedule_payment_policy` (`forfeit` | `transfer_entitlement`); `queue_reinsert_default` (`end_of_queue` | `after_current`); `medicine_combo_resets` (map habit-signature → ISO; count reset, no PHI); `complaint_combo_resets` (map habit-signature → ISO; count reset, no PHI); `investigation_habit_resets` (map test key such as `panel:cbc` → ISO; count reset, no PHI); `medicine_pack_dismissals` (map pack-signature → ISO); `medicine_pack_suggestion_seen` (string[] of pack signatures); plus earlier queue caps
instagram_receptionist_paused BOOLEAN NOT NULL DEFAULT false  -- migration 033; pause DM + comment automation
instagram_receptionist_pause_message TEXT NULL  -- optional custom patient DM when paused (RBH-09)
logo_path               TEXT NULL  -- clinic-branding-v1 / 211; Storage key in bucket `clinic-branding`, never a URL
logo_version            INTEGER NOT NULL DEFAULT 0  -- 211; bumped on each logo register
qualifications          TEXT NULL  -- 211; letterhead degrees line
letterhead_preset       TEXT NOT NULL DEFAULT 'classic'  -- 211; classic | centred | preprinted
letterhead_accent_color TEXT NULL  -- 211; #RRGGBB
page_size               TEXT NOT NULL DEFAULT 'a4'  -- 211; a4 | a5
preprint_margin_top_mm  INTEGER NOT NULL DEFAULT 40  -- 211
preprint_margin_bottom_mm INTEGER NOT NULL DEFAULT 30  -- 211
visit_writing_mode      TEXT NOT NULL DEFAULT 'soap'  -- migration 297 (prescribe-pad); CHECK (soap | prescribe); UI-only; a doctor with no row reads soap unless PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM is set and the account is newer (pad-14)
prescribe_section_order JSONB NOT NULL DEFAULT '[]'  -- 297; array of tab-qualified section names ("plan:medications", "subjective:custom_block:<uuid>"); empty = canonical Prescribe page; independent of the SOAP tab orders
prescribe_section_hidden JSONB NOT NULL DEFAULT '[]'  -- 297; delta array of tab-qualified section names hidden on the Prescribe page
exam_cards              JSONB NOT NULL DEFAULT '[]'  -- 305; array of exam card ids in the doctor's order ("skin", "general"); empty = starting cards for the speciality; UI-only; CHECK is an array
created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_doctor_settings_doctor_id` ON `doctor_id`

**Relationships:**
- `doctor_id` → `auth.users(id)` (one-to-one)

**RLS:** Enabled (doctor read/insert/update own row; service role can read for worker)

**See:** e-task-4.1-per-doctor-payment-settings.md; **e-task-opd-01** (OPD modes); **SFU-01** (`service-catalog-schema.ts`, `PATCH` doctor settings)

---

### `availability` (migration **001**, visit types **244**)

**Purpose:** Weekly blocks a doctor is bookable. Each row is one day and time range. Migration 244 adds which visit types that block covers. Existing rows default to all four types. Not PHI.

**Columns added in 244:**
```sql
in_clinic  BOOLEAN NOT NULL DEFAULT true
video      BOOLEAN NOT NULL DEFAULT true
voice      BOOLEAN NOT NULL DEFAULT true
text       BOOLEAN NOT NULL DEFAULT true
```

Instagram timings are built from these rows. `doctor_settings.business_hours_summary` is no longer the timings source.

---

### `doctor_instagram` (migrations **011**, **020**, **034** / RBH-10)

**Purpose:** Per-doctor Meta Page / Instagram Business link and Page access token. Webhook resolves `instagram_page_id` → `doctor_id`.

**RBH-10 (034):** Optional health cache (no message bodies): `instagram_health_checked_at`, `instagram_health_level` (`ok` \| `warning` \| `error` \| `unknown`), `instagram_health_error_code`, `instagram_token_expires_at`, `instagram_last_dm_success_at`. See `docs/Reference/engineering/operations/setup/instagram-setup.md` (Dashboard health).

---

### `opd_queue_entries` (migration 028)

**Purpose:** Queue-mode OPD: **one row per appointment** with token number and status for a given **session_date** (calendar day in doctor context). Used when `doctor_settings.opd_mode = 'queue'`. No PHI.

**Columns:**
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
appointment_id        UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
session_date          DATE NOT NULL
token_number          INTEGER NOT NULL
position              INTEGER NOT NULL DEFAULT 0
status                TEXT NOT NULL DEFAULT 'waiting'
  CHECK (status IN ('waiting','called','in_consultation','completed','skipped','missed','cancelled'))
created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
UNIQUE (appointment_id)
```

**Indexes:**
- `idx_opd_queue_entries_doctor_session_token` UNIQUE ON `(doctor_id, session_date, token_number)`
- `idx_opd_queue_entries_doctor_session` ON `(doctor_id, session_date)`
- `idx_opd_queue_entries_doctor_id` ON `doctor_id`

**Never store:**
- ❌ Free-text patient complaints in this table (use `appointments`)

**RLS:** Enabled (doctor-only CRUD on own `doctor_id`; backend uses service role). See [RLS_POLICIES.md](../compliance/RLS_POLICIES.md).

---

### `prescriptions` (migration 026)

**Purpose:** Store prescription records per appointment. PHI: diagnosis, medications, clinical notes. Doctor creates structured SOAP and/or photo prescription; sends to patient.

**Columns:**
```sql
id                      UUID PRIMARY KEY DEFAULT gen_random_uuid()
appointment_id          UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
patient_id              UUID NULL REFERENCES patients(id) ON DELETE SET NULL  -- Denormalized for list-by-patient
doctor_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
type                    TEXT NOT NULL CHECK (type IN ('structured', 'photo', 'both'))
cc                      TEXT NULL   -- Chief complaint (SOAP Subjective); built from `complaints`, title and duration
hopi                    TEXT NULL   -- History of present illness; what the complaint cards add, then the doctor's note
provisional_diagnosis   TEXT NULL   -- SOAP Assessment
investigations          TEXT NULL   -- Plan: labs, imaging ordered
follow_up               TEXT NULL   -- Plan: when to return
patient_education       TEXT NULL   -- Plan: advice, lifestyle
clinical_notes          TEXT NULL   -- Plan: additional notes
custom_subsections      JSONB NULL  -- Subjective custom sections (migration 144)
assessment_custom_sections JSONB NULL  -- migration 177
plan_custom_sections    JSONB NULL  -- migration 177
objective_custom_sections JSONB NULL  -- migration 299 (prescribe-pad pad-10); { id, title, body, children[] }; rows saved before keep that text in examination_findings
sent_to_patient_at      TIMESTAMPTZ NULL  -- When sent via DM/email
attested_at             TIMESTAMPTZ NULL  -- Finish stamp (migration 226). Print and send do not set this (RXL-Q1 reversed 2026-09-09). Null on drafts and historical rows — no backfill.
version                 INTEGER NULL      -- Revision number (migration 231 / rxl-21). Advances on re-issue only. Null on drafts and historical rows — no backfill.
supersedes_id           UUID NULL REFERENCES prescriptions(id) ON DELETE SET NULL
superseded_by_id        UUID NULL REFERENCES prescriptions(id) ON DELETE SET NULL
revision_reason         TEXT NULL         -- Required on a revision at write time (RXL-Q8). Presets: treatment_change · item_added · other. Null on Version 1 and historical rows.
issued_at               TIMESTAMPTZ NULL  -- First issued hand-over of this row. Not attested_at, not printed_at.
printed_at              TIMESTAMPTZ NULL  -- Delivery event; requisition print may set this without attesting.
created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_prescriptions_appointment_id` ON `appointment_id`
- `idx_prescriptions_patient_id` ON `patient_id`
- `idx_prescriptions_doctor_id` ON `doctor_id`
- `idx_prescriptions_created_at` ON `created_at` DESC
- `idx_prescriptions_supersedes_id` ON `supersedes_id` WHERE NOT NULL (migration 231)
- `idx_prescriptions_superseded_by_id` ON `superseded_by_id` WHERE NOT NULL (migration 231)

**Relationships:**
- `appointment_id` → `appointments(id)`
- `patient_id` → `patients(id)` (denormalized)
- `doctor_id` → `auth.users(id)`
- `supersedes_id` → `prescriptions(id)` ON DELETE SET NULL
- `superseded_by_id` → `prescriptions(id)` ON DELETE SET NULL

**PHI:** Diagnosis, medications (via prescription_medicines), clinical notes. 7-year retention per COMPLIANCE.

**RLS:** Enabled (doctor-only via doctor_id). See RLS_POLICIES.md.

---

### `prescription_medicines` (migration 026)

**Purpose:** Medicines prescribed in a prescription.

**Columns:**
```sql
id              UUID PRIMARY KEY DEFAULT gen_random_uuid()
prescription_id UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE
medicine_name   TEXT NOT NULL
dosage          TEXT NULL
route           TEXT NULL    -- e.g. Oral, Topical
frequency       TEXT NULL    -- e.g. BD, TDS
duration        TEXT NULL    -- e.g. 5 days
instructions    TEXT NULL    -- e.g. After food
sort_order      INTEGER NOT NULL DEFAULT 0
created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_prescription_medicines_prescription_id` ON `prescription_id`

**Relationships:**
- `prescription_id` → `prescriptions(id)` ON DELETE CASCADE

**RLS:** Enabled (via parent prescription ownership).

---

### `prescription_attachments` (migration 026)

**Purpose:** Photo attachments (handwritten Rx, lab reports) for prescriptions. file_path = Supabase Storage path.

**Columns:**
```sql
id              UUID PRIMARY KEY DEFAULT gen_random_uuid()
prescription_id UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE
file_path       TEXT NOT NULL   -- Supabase Storage object path
file_type       TEXT NULL       -- e.g. image/jpeg
caption         TEXT NULL
uploaded_at     TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_prescription_attachments_prescription_id` ON `prescription_id`

**Relationships:**
- `prescription_id` → `prescriptions(id)` ON DELETE CASCADE

**RLS:** Enabled (via parent prescription ownership).

**PHI:** Stored images may contain handwritten prescription with diagnosis/meds.

---

### Handout library (migrations 302 to 304)

A doctor's own patient guides, and the QR page that shows them. Columns and checks are in `302_doctor_handouts.sql` and `303_doctor_handout_folders.sql`.

| Table | Holds |
|---|---|
| `doctor_handout_folders` | A folder. `parent_id` is the folder it is in, or null at the top level. Two folders in use in the same place cannot share a name. `removed_at` puts it in the trash, and everything in it gets the same time. |
| `doctor_handouts` | One guide: title, `folder_id`, how often it was given. `removed_at` hides it from new visits. `withdrawn_at` also hides it from patients, and is set only on a removed guide. |
| `doctor_handout_versions` | Every file or link a guide has had. The highest `version` is the current one. Rows are never changed. |
| `prescription_handouts` | A guide given at a visit. `version_id` is what the doctor gave that day. |
| `handout_share_links` | The 16-character code in the QR, one per prescription, with `expires_at`. |

**Files:** private bucket `doctor-handouts`, at `{doctor_id}/{uuid}.{ext}`. PDF, JPEG, PNG or WebP up to 10 MB, and since 304 MP4 or MOV up to 50 MB. The bucket has one limit, 100 MB, so the server checks both. The Supabase project itself refuses any file over 50 MB. A video also gets a smaller copy at `{doctor_id}/{uuid}.play.mp4`, which no table mentions.

**RLS:** a doctor can read their own rows in every table but the last. `handout_share_links` has no policy. The service role does all writes.

**Not here:** a file added for one patient stays in `prescription_attachments` under `advice/`. It is never on the QR page.

**Do not log:** the code, the title, the link, or the file path.

---

### `doctor_note_pages` (migration 307)

My notes: the pages a doctor writes for themselves. Not part of a patient's record. Replaces `doctor_own_notes` (306), which 307 drops.

A row has either a `day` (one page a day for each doctor) or a `title` (a page the doctor named, up to 80 characters), never both. `lines` is a JSON list of `{ id, kind, text, done }`, in order, some with `indent`, `marks` or `picture` (CONTRACTS.md, My notes). Rows from before 308 need no change. `version` goes up on every save, so two screens cannot overwrite each other. `is_empty` is worked out from `lines`. Deleting the doctor's login deletes the rows.

**RLS:** a doctor can read their own rows. The service role does all writes. **Do not log** `title` or `lines`.

---

### `doctor_note_pictures` (migration 308)

One row for each picture in My notes: `id`, `doctor_id`, `unused_since`, `created_at`. The file has the same id in the private bucket `doctor-note-pictures`, up to 4 MB. The pages say where a picture is; this table says whose it is.

`note_pictures_to_delete(p_limit)` sets `unused_since` on pictures that are on none of the doctor's pages, clears it on any that came back by Undo, and gives the ids unused for over a day. A job on the server runs it every six hours, deletes the files, then the rows. Deleting the doctor's login empties `doctor_id`, so the same job deletes the files too.

**RLS:** a doctor can read their own rows. The service role does all writes.

---

### `doctor_agreements`, `doctor_agreement_later` (migration 311)

What each doctor agreed to: the Terms of Service and the Privacy Policy.

`doctor_agreements` is one row for each `doctor_id`, `document` (`terms`, `privacy`) and `version` (the date on the page), with `agreed_at`. A row is added and never changed, so an earlier agreement stays on record after a new version.

`doctor_agreement_later` keeps `first_at`, when a doctor first chose "Later" for one `document_set` (the versions in force together). "Later" works for 14 days from then. A new version starts new days.

Both go when the doctor's login is deleted. The versions in force are in `backend/src/constants/legal-documents.ts`.

**RLS:** on, with no policy. Only the server.

---

### `social_posting_plans` (migration 312)

The plan a doctor makes for their Instagram page. One row per `doctor_id`: `topics` (one to three), `audience`, `language`, `posts_per_week` (1 to 7), `series`, `weekly_ideas` (migration 313, on by default), `pace_since`, `created_at`, `updated_at`. `pace_since` moves only when `posts_per_week` changes, and the check-up judges the pace once it is four weeks old. The words are the doctor's own and are never logged. Nothing read from Instagram is stored here. The row goes when the doctor's login is deleted.

**RLS:** on, with no policy. Only the server.

---

### `social_idea_weeks` (migration 313)

One row per `doctor_id` and `week_start` (a Monday in the doctor's timezone) of AxoAid's weekly ideas: `added` (0 to 20) and `claimed_at`. The row is taken before anything is written, so two servers, or a restart, cannot add a week twice. `added` 0 is a week that did not finish, and the hourly job tries it again a day after `claimed_at`. No title and no number from Instagram is kept here. The row goes when the doctor's login is deleted.

**RLS:** on, with no policy. Only the server.

---

### `social_instagram_post_stats` (migration 314)

Numbers of posts a doctor put up straight from Instagram, for What worked. One row per doctor and Instagram post id: views, saves, shares, watch time, and when it was measured. Posts on the board stay in `social_card_stats`. A row with no numbers is a post Instagram would not measure. There is no caption, link, or post date here, because the privacy page says those are not saved. Rows go when the doctor disconnects Instagram, when the login is deleted, and 200 days after the last measurement.

**RLS:** on, with no policy. Only the server.

---

### `support_requests`, `support_messages`, `support_bugs` (migration 309)

Help: what a clinic sends to the Axolem team, the answers, and the bugs behind them.

`support_requests` is one row for each request. `id` is made by the screen, so sending twice keeps one. `doctor_id` is the clinic and `sent_by` the person; `from_desk` says it was the front desk. `kind` is `problem`, `question`, `idea`, `complaint`, `person` or `account`. `urgency` is `normal`, `stuck`, `wrong_record` or `other_clinic`. `body` is the words, up to 4000. `asked_at` moves when the clinic writes again, which also empties `owner_told_at`, `seen_at` and `done_at`, so the request comes back as new. `clinic_read_at` is when the person last read the answers. `has_photo` says there is a file with the same id in the private bucket `support-photos`, up to 4 MB.

`support_messages` is what was written after that, by the team (`from_team`) or the clinic. It goes with its request.

`support_bugs` has a `title` and `details` in the team's words. One bug can have many requests. With `source` `crash` the app filed it by itself: `crash_key` (screen, kind and file, without what a new build changes) is unique, and `record_app_crash()` counts `times` up and keeps the newest `place`. A fixed crash opens again only when a different `app_version` reports it, so a page left open on the old version does not reopen it.

A job on the server runs every 10 minutes. It emails the team about what `owner_told_at` says is untold: urgent ones, complaints, people who want a person, and account matters at once, the rest once a day after 9:00 in India. It also deletes requests done over 12 months ago, and those whose `doctor_id` a deleted login emptied, photo first.

**RLS:** on, with no policy. Only the server. **Do not log** `body`.

---

### `visit_documents` (migrations 233, 236)

**Purpose:** Appointment-scoped clinical documents captured at the front desk (lab reports, old prescriptions, imaging). Parent row holds the label; pages are separate files.

**Columns:**
```sql
id              UUID PRIMARY KEY
doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
patient_id      UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE
appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
document_type   TEXT NOT NULL  -- lab_report | imaging | discharge_summary | old_prescription | referral_letter | other
report_date     DATE NULL
ordered_by      TEXT NOT NULL  -- us | outside
source          TEXT NOT NULL  -- front_desk | patient
actor_id        UUID NOT NULL  -- front_desk: auth.users id. source = patient: patients.id. No FK. No upload route in clk-09.
created_at      TIMESTAMPTZ NOT NULL
updated_at      TIMESTAMPTZ NOT NULL
extracted_results JSONB NOT NULL DEFAULT '[]'  -- migration 236; staff-confirmed lab panels
```

**Indexes:** `(doctor_id, appointment_id)`, `(doctor_id, patient_id)`

**RLS:** `auth.uid() = doctor_id` (four CRUD policies). Desk writes use the service-role client.

**PHI:** Yes — clinical document images, plus confirmed lab names/values in `extracted_results`.

---

### `visit_document_pages` (migration 233)

**Purpose:** Files belonging to a `visit_documents` row. Storage path is `{doctor_id}/desk/{appointment_id}/…` in the `prescription-attachments` bucket.

**Columns:**
```sql
id              UUID PRIMARY KEY
document_id     UUID NOT NULL REFERENCES visit_documents(id) ON DELETE CASCADE
doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
file_path       TEXT NOT NULL
file_type       TEXT NOT NULL
page_index      INTEGER NOT NULL CHECK (>= 0)
created_at      TIMESTAMPTZ NOT NULL
UNIQUE (document_id, page_index)
```

**RLS:** `auth.uid() = doctor_id`.

---

### `visit_lab_order_fulfillments` (migration 238)

**Purpose:** Per attested investigation close-out for the internal-lab loop. Pending is still derived (no row). Uploaded rows point at a covering `visit_documents` file; not-done rows store a reason. Deleting the document cascades the uploaded row back to pending.

**Columns:**
```sql
id              UUID PRIMARY KEY
doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
order_id        TEXT NOT NULL  -- investigations_orders_json[].id, or members[].id for a test in a package; not a FK
status          TEXT NOT NULL  -- uploaded | not_done
reason_code     TEXT NULL      -- sample_not_collected | patient_refused | sample_rejected | machine_down | done_outside | other
reason_note     TEXT NULL      -- required when reason_code = other; max 200
document_id     UUID NULL REFERENCES visit_documents(id) ON DELETE CASCADE
actor_id        UUID NOT NULL  -- closer; no FK
created_at      TIMESTAMPTZ NOT NULL
updated_at      TIMESTAMPTZ NOT NULL
UNIQUE (appointment_id, order_id)
```

**Indexes:** `(doctor_id, appointment_id)`

**RLS:** `auth.uid() = doctor_id` (four CRUD policies). Desk writes use the service-role client.

**PHI:** Yes — `reason_note` is free text. Do not log it.

---

### `patient_history_submissions` (migration 234)

**Purpose:** Appointment-scoped sidecar for front-desk (or later patient) history. Desk writes never touch `patient_allergies`, `patient_chronic_conditions`, `patient_medications`, or `prescriptions` (DVP-DL-3 / HL-DL-1). One row per appointment.

**Columns:**
```sql
id              UUID PRIMARY KEY
doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
patient_id      UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE
appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
source          TEXT NOT NULL  -- front_desk | patient
actor_id        UUID NOT NULL  -- front_desk and assistant: auth.users id. source = patient: patients.id. No FK.
why_today       TEXT NOT NULL
allergies       JSONB NOT NULL -- { none: true } | { none: false, items: [{ name, reaction? }] }
medicines       JSONB NOT NULL -- { none: true } | { none: false, items: [{ name, dose? }] }
conditions      JSONB NOT NULL -- { none: true } | { none: false, items: [{ name }] }
notice_version  TEXT NULL      -- collection-notice snapshot; wording is counsel-owned
submitted_at    TIMESTAMPTZ NOT NULL
updated_at      TIMESTAMPTZ NOT NULL
UNIQUE (appointment_id)
```

**Indexes:** `(doctor_id, appointment_id)`, `(doctor_id, patient_id)`

**RLS:** `auth.uid() = doctor_id` (four CRUD policies). Desk writes use the service-role client.

**PHI:** Yes — why-today and the three lists.

---

### `audit_logs`

**Purpose:** Compliance audit trail

**Columns:**
```sql
id                  UUID PRIMARY KEY DEFAULT gen_random_uuid()
correlation_id      TEXT NOT NULL  -- Request correlation ID
user_id             UUID REFERENCES auth.users(id)
action              TEXT NOT NULL  -- e.g., 'create_appointment', 'cancel_appointment'
resource_type       TEXT NOT NULL  -- e.g., 'appointment'
resource_id         UUID
status              TEXT NOT NULL CHECK (status IN ('success', 'failure'))
error_message       TEXT
metadata            JSONB  -- Additional context (no PHI)
created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_audit_logs_user_id` ON `user_id`
- `idx_audit_logs_action` ON `action`
- `idx_audit_logs_resource_type_id` ON `resource_type`, `resource_id`
- `idx_audit_logs_created_at` ON `created_at`
- `idx_audit_logs_correlation_id` ON `correlation_id`

**Never Store:**
- ❌ PHI/PII in metadata JSONB
- ❌ Patient names, phones, DOBs
- ❌ Request bodies (may contain PHI)

**RLS:** Enabled (admin-only access for compliance reviews)

**Retention:** 7 years (compliance requirement)

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) "Audit Logging" section

---

### `doctor_subscriptions` (migration 202, plans 310)

**Purpose:** What one doctor pays Axolem. One row per doctor, made the first time billing is read. The price is copied onto the row, so a later price change does not reprice a doctor. Service role writes; a doctor can read their own row.

**`plan_kind`:** `clinic` and `creator` are the flat plans (`per_consult_minor` 0, `cap_minor` equal to `base_minor`). `standard` is the older metered plan. `custom` is a price agreed with one doctor. Default levels: `backend/src/config/billing-levels.ts`.

**`included_consults`:** teleconsults in the plan on Clinic, fair use on Creator. It never blocks a consult. In-clinic visits sit in `billable_consults` as `in_person` and are left out of every count.

**`next_plan_kind`, `next_plan_from`:** a plan that starts on the first of a later month (Creator to Clinic). The server reads both columns and works out the plan for a month. Nothing rewrites the row on the day.

**`paying`:** false on the free start, where AxoAid has a total number of questions (`LIORA_FREE_QUESTIONS`). A new row starts false. The owner sets it on the Doctors page; the doctor cannot. Migration 310 set it to true for everyone already in the app.

**First row:** Clinic, on the free start, for every new doctor. Sign-up does not ask for a plan. It still saves `plan_choice: clinic` in the auth user's metadata, so running migration 310 again leaves that doctor alone. Migration 310 put doctors who were already in the app on Creator.

---

### `visit_payments` (migration 223, reversal columns 225)

**Purpose:** Front-desk hisab ledger. Records cash / UPI / card / no charge against a visit after it was collected at the till or existing QR / POS. A later `reversal` row is a full till return (P5.3 Left), not a Razorpay refund. Not SaaS `billable_consults`.

**Columns:**
```sql
id                   UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
appointment_id       UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
patient_id           UUID REFERENCES patients(id) ON DELETE SET NULL
amount_minor         BIGINT NOT NULL
currency             TEXT NOT NULL DEFAULT 'INR'
method               TEXT NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'no_charge', 'reversal'))
collected_by         UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT
collected_at         TIMESTAMPTZ NOT NULL DEFAULT now()
note                 TEXT
created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
reverses_payment_id  UUID REFERENCES visit_payments(id)
return_method        TEXT  -- cash | upi | card; set only on reversal
```

**Indexes:**
- `idx_visit_payments_doctor_appointment` ON `(doctor_id, appointment_id)`
- `idx_visit_payments_appointment` ON `appointment_id`
- `idx_visit_payments_doctor_collected_at` ON `(doctor_id, collected_at)`
- unique `idx_visit_payments_one_reversal_per_source` ON `reverses_payment_id` WHERE set
- unique `idx_visit_payments_one_reversal_per_appointment` ON `appointment_id` WHERE method = reversal

**Constraints:**
- `no_charge` requires `amount_minor = 0`
- cash / upi / card require `amount_minor > 0`
- `reversal` requires `amount_minor > 0`, `reverses_payment_id`, and `return_method`
- Append-only: UPDATE/DELETE raise via `reject_visit_payments_mutation()`

**PHI:** No. Amounts and method only. Do not store names or clinical text in `note`.

**RLS:** Enabled, no policies (service-role API only).

---

### `visit_narrative_provenance` (migration 224)

**Purpose:** Append-only provenance for accepted transcript-derived chart items. VN-Q5 = (b): stores which transcript and which character span produced the accept, not the quote text. The quote is re-derived by slicing `consultation_transcripts.transcript_text` at `[span_start, span_end)`.

**Columns:**
```sql
id                       UUID PRIMARY KEY DEFAULT gen_random_uuid()
doctor_id                UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT
patient_id               UUID REFERENCES patients(id) ON DELETE SET NULL
appointment_id           UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE
consultation_session_id  UUID NOT NULL REFERENCES consultation_sessions(id) ON DELETE CASCADE
transcript_id            UUID NOT NULL REFERENCES consultation_transcripts(id) ON DELETE CASCADE
span_start               INTEGER NOT NULL
span_end                 INTEGER NOT NULL
target_kind              TEXT NOT NULL CHECK (target_kind IN (
                           'subjective', 'vitals', 'assessment',
                           'investigations', 'plan', 'prose'))
created_row_id           UUID
accepted_by              UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT
accepted_at              TIMESTAMPTZ NOT NULL DEFAULT now()
```

**Indexes:**
- `idx_visit_narrative_provenance_session` ON `consultation_session_id` — provenance for this consult
- `idx_visit_narrative_provenance_created_row` ON `created_row_id` WHERE NOT NULL — provenance for this chart row
- `idx_visit_narrative_provenance_transcript` ON `transcript_id` — CASCADE support

**Constraints:**
- `span_start >= 0 AND span_end > span_start` (non-empty `[start, end)` into `transcript_text`)
- Append-only: UPDATE always raises. Direct DELETE raises. CASCADE from `consultation_transcripts` / session / appointment is allowed (`pg_trigger_depth() > 1`).

**PHI:** No clinical free-text column. Spans are integers. Do not store quotes, narratives, or notes.

**Backfill:** None. Historical accepts have no row. Readers must render that as "no source recorded", never as "doctor-asserted".

**Erasure:** Inherited via `ON DELETE CASCADE` from `consultation_transcripts`. No production path currently deletes a transcript row (archival / erasure / account-deletion workers do not reference this table); CASCADE is correct and may be inert. Same posture as migration 061.

**RLS:** Enabled, no policies (service-role API only).

---

### `clinic_staff` (migrations 200, 235, 237, 278)

An editor is a `clinic_staff` row with role `editor`. Desk rows hold `front_desk`, `vitals`, `history`, `internal_labs`, and `papers`. An editor holds `write`, `cut`, and `schedule`, or an empty list that is read as `cut`. An editor does not take a desk seat. One login still belongs to one doctor. Deleting that auth user removes the link. The table is not a patient record. RLS stays deny-all, service-role only. Do not log `display_name`. Migration `281` widens the check from `278`. It does not add a policy. `rounds_included` (migration `286`) is empty, or a whole number from 1 to 10, and only on an editor. It is copied onto a card at handoff. Do not log it.

---

## 🔒 Column Type Guidelines

### UUID vs TEXT

**Use UUID for:**
- Primary keys (auto-generated)
- Foreign keys to `auth.users(id)`
- Internal references

**Use TEXT for:**
- Patient names (with encryption at rest)
- Phone numbers (with encryption at rest)
- Email addresses (if stored)
- Free-form text fields

**Never Use:**
- ❌ VARCHAR with arbitrary length limits
- ❌ CHAR for variable-length strings

---

### Timestamps

**Always use:**
- `TIMESTAMPTZ` (timestamp with timezone)
- Default: `DEFAULT now()`
- Updated: `updated_at` triggers on UPDATE

**Never use:**
- ❌ `TIMESTAMP` without timezone
- ❌ Manual timestamp management in application code

---

### Encrypted Fields

**Encryption:**

**Platform-Level (Supabase):**
- All data encrypted at rest by Supabase platform (automatic)
- No application code required for basic encryption-at-rest
- `patient_name` and `patient_phone` are encrypted at platform storage level

**Field-Level (Optional for High-Risk PHI):**
- Application-level encryption can be added for extremely sensitive fields if required
- **AI Agents:** Do NOT implement column-level encryption unless explicitly requested (platform encryption is sufficient)

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) "Data Encryption" section

---

## 🔗 Relationships

### Foreign Key Rules

**Rules:**
- Always define foreign keys explicitly
- Use `ON DELETE CASCADE` for dependent records
- Use `ON DELETE RESTRICT` for critical relationships
- Never use soft deletes without explicit requirement

**Example:**
```sql
-- Cascade delete appointments when user is deleted
doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE

-- Restrict delete if appointments exist
doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT
```

---

## 📑 Indexes

### Index Guidelines

**Create indexes for:**
- Foreign keys (for JOIN performance)
- Frequently queried columns
- WHERE clause columns
- ORDER BY columns
- Composite indexes for common query patterns

**Never create indexes for:**
- ❌ Low-cardinality columns (e.g., boolean flags)
- ❌ Columns never used in WHERE clauses
- ❌ Over-indexing (slows writes)

**Example:**
```sql
-- ✅ GOOD - Index on foreign key
CREATE INDEX idx_appointments_doctor_id ON appointments(doctor_id);

-- ✅ GOOD - Composite index for common query
CREATE INDEX idx_appointments_doctor_date ON appointments(doctor_id, appointment_date);

-- ❌ REMOVED - Single-column index on status (low cardinality)
-- ✅ REPLACED WITH - Composite index for realistic query patterns (see indexes section above)
```

---

## AxoAid

None of these records holds a question or an answer. Migration `287` is the agreement and the daily count. Migration `288` is the profile. Applied 21 Nov 2026. Migration `289` is notes. Migration `290` is ratings. Applied 25 Nov 2026.

### `liora_agreements`

One row per doctor. `doctor_id` references `auth.users` and is removed with the account. `agreed_version` is a date stamp the server chooses, not text from the doctor. `agreed_at` is when they agreed. `withdrawn_at` is when they turned AxoAid off. The earlier agreement stays. A new wording version does not count as agreed.

### `liora_daily_usage`

One row per doctor per practice day. The primary key is `(doctor_id, day)`, so today's count is one lookup. `asks`, `tokens_sent`, and `tokens_received` are numbers. The day comes from the practice timezone. Do not scan `audit_logs` for this count. `liora_count_ask` adds one ask in a single statement so two asks at the same moment both count. The function is granted to `service_role` only. This table holds every page except visits. The daily limit adds it to `clinical_ai_daily_usage`. The free start's total adds every day of both tables.

### `clinical_ai_daily_usage` (migration 292)

One row per doctor per practice day for visit asks. Kept apart so visit use can be measured; the daily limit is one limit over both tables. Same columns as `liora_daily_usage`: `asks`, `tokens_sent`, `tokens_received`. No question, answer, page name, or patient id. `doctor_id` references `auth.users` and is removed with the account. `clinical_ai_count_ask` adds one visit ask in a single statement and is granted to `service_role` only. Migration 292 was applied on 28 Nov 2026.

### `liora_profiles`

One row per doctor. `doctor_id` references `auth.users` and is removed with the account. `city` is optional and at most 80 characters. `languages` is at most 8 lines of 40 characters. `claims` is at most 12 lines of 160 characters. Specialty stays in `doctor_settings`. These three fields are their own table so clearing the profile does not clear the agreement or the daily count, and turning AxoAid off does not clear them. `liora_profile_limits` checks the lists on write and is granted to `service_role` only.

### `liora_ratings`

One row per rated reply. `id` is the reply's rating id. `doctor_id` references `auth.users` and is removed with the account. `skill` is one of `app-help`, `coach`, `idea-note`, `idea-titles`, `writing`. `rating` is `up` or `down`. `model` is the model name, at most 64 characters, with no spaces. `page_kind` is `app`, `content`, `counts`, or `patient-list`. `rated_at` is when the thumb was set or changed. There is no column for a question, an answer, a title, or a note. A doctor can select only their own rows. The service role writes. The owner applied migration `290` on 25 Nov 2026.

### `clinical_ai_agreements` (migration 291, applied by the owner on 26 Nov 2026)

One row per doctor. `doctor_id` references `auth.users` and is removed with the account. `agreed_version` is a date stamp the server chooses. `agreed_at` is when they agreed. `withdrawn_at` is when they turned clinical AI off. A new wording version does not count as agreed. The global switch being off means the agreement is not in force. It does not rewrite the row.

### `clinical_ai_consents` (migration 291, applied by the owner on 26 Nov 2026)

One row per doctor, patient, and purpose (`chart` or `teleconsult`). `patient_id` references `patients` and is removed with the patient. `notice_version` is a date stamp the server chooses. `capture` is `join`, `link`, `qr`, or `verbal`. `granted_at` and `withdrawn_at` are times. No name and no note text. A doctor can select only their own rows. The service role writes. Withdrawal stops future clinical AI. It does not delete the visit note.

---

## Older recording tables (Twilio recording, rec-v2)

Documented 6 Dec 2026 (browser-recording `bvr-19`); the tables are older. They served server-side Twilio recording, which is off (`RECORDING_MODE` defaults to `off`). Some are shared with consult voice: `recording_artifact_index`, `archival_history`, `regulatory_retention_policy`, `signed_url_revocation`, `consultation_recording_audit` and `recording_access_audit`. Every table here is written by the service role only; the read access is in [RLS_POLICIES.md](../compliance/RLS_POLICIES.md#older-recording-tables). None holds a name, a phone or note text.

| Table | Migration | What a row is |
|---|---|---|
| `signed_url_revocation` | `054` | A storage path prefix that no signed URL may serve again: `url_prefix` (key), `revoked_at`, `revocation_reason`, `initiated_by_user`. Account deletion writes `recordings/patient_<id>/`. |
| `account_deletion_audit` | `054` | A patient's account-deletion request: `patient_id`, `requested_at`, `requested_by`, `grace_window_until`, `finalized_at` or `cancelled_at` (never both), `artifact_prefix_count`. |
| `regulatory_retention_policy` | `055`, seeded by `058` | Retention by `country_code` and `specialty` (`*` for any): `retention_years`, `retention_until_age`, `patient_self_serve_days` (default 90), `source`, `effective_from` / `effective_until`. The seed is India 3 years, paediatrics until 21, gynaecology 7 years, and a `*/*` fallback of 7 years; lawyer to confirm (COMPLIANCE.md, "Consult voice recordings"). |
| `recording_artifact_index` | `056` | One stored file of a session: `session_id` (RESTRICT, so a session with a file cannot be deleted), `artifact_kind` (now also `consult_voice`), `storage_uri`, `bytes`, `patient_self_serve_visible` / `patient_self_serve_hidden_at`, `hard_deleted_at`. |
| `archival_history` | `057` | One deleted file: `artifact_id`, `session_id`, `artifact_kind`, `storage_uri`, `bytes`, `deleted_at`, `deletion_reason`, `policy_id`. Append only. |
| `consultation_transcripts` | `061` | Transcripts made by the old pipeline. No new rows while transcription is off (`bvr-05`). Rows that exist are left where they are, and have no deletion path (BR-2). |
| `consultation_recording_audit` | `064`, widened by `196`, `197`, `296`, `298` | The recording ledger: `session_id` (cascades), `action` (enum `recording_audit_action`), `action_by` (no foreign key), `action_by_role`, `reason` (preset tokens, not clinician text, from `rec-13`), `metadata`, `correlation_id`, `created_at`. Append only. |
| `recording_access_audit` | `065`, `069` | One play or refusal of a recording or transcript: `session_id` (cascades), `artifact_ref`, `artifact_kind`, `accessed_by`, `accessed_by_role`, `metadata`, `correlation_id`. |
| `video_escalation_audit` | `070`, `072`, `073`, `197` | A doctor's request to save video and the patient's answer: `doctor_id`, `reason` (5–200 chars), `preset_reason_code`, `patient_response` (`allow`, `decline`, `timeout`), `responded_at`. Saving video is off; no video is saved (BR-1). |
| `video_otp_window` | `070` | When a patient last passed an SMS code for video replay: `patient_id` (key), `last_otp_verified_at`, `last_otp_verified_via`. |
| `video_replay_otp_attempts` | `074` | A video-replay SMS code: `patient_id`, `code_hash`, `salt`, `expires_at`, `attempt_count` (0–5), `consumed_at`. |
| `doctor_recording_attestation` | `210` | A doctor's accept of a recording attestation version: `doctor_id` (cascades with the auth user), `policy_version`, `accepted_at`. Unique per doctor and version. |

## Consult voice (browser recording)

Migrations `296` and `298`, applied by the owner on 6 Dec 2026. Recording stays off until launch (`RECORDING_MODE=off`).

### `consult_voice_captures` (migration 296)

One row per consult session, keyed by a unique `session_id` that references `consultation_sessions` and is removed with it. No row means nothing was captured. Old sessions have no row and need none.

**`state`:**
- `declined`: the patient said no.
- `not_captured`: yes, but nothing captured yet or at all; also a withdrawal before any capture.
- `capturing`
- `awaiting_choice`: the consult ended and the file is held until `choice_locks_at`.
- `kept`
- `pending_deletion`: not kept after the lock, or the patient withdrew; the clean-up job deletes the file.
- `deleted`

**The patient's answer for this consult:**
- `patient_answer`: `yes`, `no`, or `withdrawn` (a yes changed to no during the call).
- `answered_at`, and `answered_by` (`patient` or `guardian`).
- `notice_version`: a date stamp.
- `notice_language`: a language code.
- `attestation_version`: the doctor's attestation version in force, or null.
- `withdrawn_at`

**The capture:** `capture_started_at`, `capture_ended_at`, `duration_seconds`, `bytes`, `has_gaps`, `gap_seconds`.

**The doctor's choice:**
- `keep`: false by default.
- `choice_by`: the doctor's id, with no foreign key, like the audit ledger.
- `choice_at`
- `choice_locks_at`: 24 hours after the consult ends.

**Deletion:** `deleted_at`, and `deleted_reason` (`not_kept` or `patient_withdrew`).

**Rules the checks enforce:**
- `capturing`, `awaiting_choice` and `kept` need a yes.
- `declined` needs a no.
- `kept` needs `keep = true`.
- `deleted` needs a time and a reason that fits the facts.
- A withdrawal has a time.

The row holds no path, no name, and no free text. The file is listed in `recording_artifact_index` with `artifact_kind = 'consult_voice'`. The service role writes. A doctor can select the rows for their own consults.

**Ledger:** `consultation_recording_audit` gains eight actions:
- `voice_patient_answered`
- `voice_patient_answer_changed`
- `voice_capture_started`
- `voice_capture_stopped`
- `voice_keep_choice_made`
- `voice_keep_choice_changed`
- `voice_deleted_not_kept`
- `voice_deleted_patient_withdrew`

Pause and resume keep `recording_paused` and `recording_resumed`.

**File store:** private bucket `consult-voice`, holding audio only, with a 100 MB cap per object. The first folder is the session id. There is no storage policy; only the server reads or writes.

### `consult_voice_captures`: retention and erasure (migration 298)

Migration `298`, browser-recording bvr-18. Applied by the owner on 6 Dec 2026, after `296`.

**New columns:**
- `erasure_requested_at` and `erasure_request_source` (`patient_request` or `account_deletion`): a patient's request to erase the kept recording. Both set or both null. Only on a record that has or had a file: `awaiting_choice`, `kept`, `pending_deletion` or `deleted`. A request does not delete anything; an operator does (runbook §10.3).
- `erasure_hold_at` and `erasure_hold_reason` (`complaint` or `claim`): a hold set by an operator. Both set or both null. Only on a `kept` record, so a held record can never become `deleted`. A hold stops both the erasure and the end-of-retention delete.

**`deleted_reason` gains two values, for kept records only:**
- `retention_expired`: needs a yes and `keep = true`. Set by the archival job at the end of retention.
- `patient_erasure`: needs a yes, `keep = true` and an erasure request on file. Set by an operator.

`not_kept` and `patient_withdrew` keep their 296 rules. A kept record still cannot be `pending_deletion`, so the 24-hour clean-up never reaches a kept file.

Index: `idx_consult_voice_captures_erasure_requested` on `erasure_requested_at` where a request is set.

**Ledger:** `consultation_recording_audit` gains five actions:
- `voice_deleted_retention`
- `voice_deleted_patient_erasure`
- `voice_erasure_requested`
- `voice_erasure_hold_set`
- `voice_erasure_hold_cleared`

An operator's row has `action_by_role = 'support_staff'`; `metadata.by` is `admin` (with the admin's id in `action_by`) or `ops` (the shared secret, system id). `metadata.request_ref` is the grievance ticket reference. No free text.

When a kept file is deleted, `archival_history` gets a row per index entry (`deletion_reason` `retention_expired_…_provider=supabase_storage` with the `policy_id`, or `consult_voice_patient_erasure_provider=supabase_storage`), and `recording_artifact_index.hard_deleted_at` is stamped.

---

## 🚫 Never Store These

### PHI/PII

**MUST NEVER store:**
- Social security numbers
- Full addresses (unless required)
- Insurance numbers (unless required)
- Medical record numbers
- Any other PHI not explicitly required

**Rationale:**
- Compliance requirements (HIPAA)
- Minimize data exposure
- Reduce breach impact

---

### Sensitive System Data

**MUST NEVER store:**
- Plain-text passwords (use Supabase Auth)
- API keys (use environment variables)
- Encryption keys (use key management service)
- Access tokens (unless encrypted)

---

## 📝 Version

**Last Updated:** 2026-05-31  
**Version:** 1.2.0 — `patients` updated for per-doctor identity (migrations 113–115). Verify other tables against the latest `backend/migrations/` when in doubt; the highest applied migration is the source of truth.

---

## See Also

- [RLS_POLICIES.md](../compliance/RLS_POLICIES.md) - Row-level security
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Database usage patterns
- [COMPLIANCE.md](../compliance/COMPLIANCE.md) - PHI storage requirements
- [MIGRATIONS_AND_CHANGE.md](../development/MIGRATIONS_AND_CHANGE.md) - Schema change rules