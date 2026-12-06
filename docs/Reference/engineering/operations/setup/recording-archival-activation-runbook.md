# Recording archival activation runbook

**Owner of the flip:** founder (Dr Abhishek Sahil).  
**Abort authority:** the same person. Anyone on-call may set the flag back to `false`; they must page the owner.  
**Do not flip until every precondition in §4 is recorded as met.** This document is the ritual. It is not permission.

Related: rec-31 (Twilio-reaching delete), rec-32 (patient erasure uses the same flag), rec-33 (this ritual), `backend/migrations/058_regulatory_retention_policy_seed.sql`.

---

## 1. What the flag gates

Env var: `ARCHIVAL_HARD_DELETE_ENABLED`  
Default in `backend/src/config/env.ts`: **`'false'`**. Do not change that default in code.

When the value is anything other than the string `true`, it is treated as off.

| Surface | Flag off (`false`) | Flag on (`true`) |
|---|---|---|
| Nightly hide phase (`runHidePhase`) | **Always real.** Not gated. | Always real. |
| Nightly hard-delete phase (`runHardDeletePhase`) | Dry-run: scan + log, **zero** provider/storage deletes | Deletes eligible media |
| Patient account-deletion finalize (rec-32) | Access severed; **no** media destroy | Eligible Twilio-era media destroyed after grace. Browser consult voice is **never** destroyed here; an erasure request is raised instead (§10.4) |
| Kept browser consult voice at the end of retention (bvr-18) | Dry-run: listed, not deleted | Deleted through `deleteKeptVoice` (§10.2) |
| Operator erasure of one kept recording (bvr-18) | **Real.** Not gated (§10.3) | Real |

The hide phase is reversible: a support UPDATE can set `recording_artifact_index.patient_self_serve_visible = true` (and clear `patient_self_serve_hidden_at` if you want the row to look unused). Doctor-side access is unaffected by hide.

Hard delete is **not reversible**. There is no undo, no soft-delete tier, and no backup path specified in migrations 055 / 056 / 057. Composition media deleted at Twilio cannot be recovered. Setting the flag back to `false` **does not restore anything already deleted.** That is the most important sentence in this file.

Twilio Composition DELETE removes the composed file only. Source Recordings may remain and stay billable (`_source_recordings=intact` on the audit string). That is a known follow-up, not a reason to flip early.

**Not gated by this flag:** the 24-hour clean-up of browser-recorded consult voice the doctor did not keep (BC-9). That is a different job with a different trigger. See §9. Also not gated: an operator's erasure of one kept recording on the patient's request (BR-18). See §10.3.

---

## 2. Do not confuse preview with cron

| Call | Mutates hide? | Mutates delete? | Use for |
|---|---|---|---|
| `GET /api/v1/admin/archival-preview?days=N` | No | No | **Every review.** This is the dry-run. |
| `POST /cron/recording-archival` with flag `false` | **Yes** (hide is always real) | No (delete dry-run only) | Nightly schedule only |
| `POST /cron/recording-archival` with flag `true` | Yes | **Yes** | After flip only |

**Reviews use the preview endpoint.** Do not fire the cron “to see what would happen.” Hide would already run.

Auth for both: `Authorization: Bearer $CRON_SECRET` or `X-Cron-Secret: $CRON_SECRET`. This secret must not go in a browser. `days` is capped at **60**. Default horizon is `ARCHIVAL_DRY_RUN_REPORT_DAYS` (7).

Suggested schedule for the cron itself (infra, not this repo): **02:45 IST**, after payouts (~02:00) and account-deletion finalize (~02:30).

---

## 3. First-time and weekly review (read-only)

Replace `API_BASE` with the production API origin (no trailing slash). Paste **counts and IDs only** into tickets. No patient names, phones, or dates of birth.

### 3.1 Index populated?

```sql
SELECT
  count(*) AS live_rows,
  count(*) FILTER (WHERE hard_deleted_at IS NOT NULL) AS already_stamped
FROM recording_artifact_index;
```

p1 backfill of historical rooms (2026-08-18) produced **0 compositions** (`DIV` 0/14). Live rows appear only from consults after the composition hook. If `live_rows = 0`, there is nothing to delete; still run the preview so the empty response is recorded. Do not flip on an empty index “because it is safe” — the hide phase will start acting the moment rows exist, and the flip should wait until the index reflects real traffic.

### 3.2 Preview at a chosen horizon

Horizon for review #1: **`days=0`** (as-of now) and **`days=7`** (as-of next week). Record both.

```bash
# As-of now
curl -sS -H "Authorization: Bearer $CRON_SECRET" \
  "$API_BASE/api/v1/admin/archival-preview?days=0" \
  | jq '{
      asOf: .data.asOf,
      hide: (.data.hidePhase.candidates | length),
      delete: (.data.deletePhase.candidates | length),
      split: (.data.deletePhase.candidates | group_by(.storageHost) | map({host: .[0].storageHost, n: length})),
      delete_sample: [.data.deletePhase.candidates[] | {sessionId, artifactKind, storageHost, ageDays, retentionCutoffAt, policy}]
    }'
```

Repeat with `days=7`.

Expected response shape (unwrap `success` / `data`):

```json
{
  "asOf": "ISO-8601",
  "hidePhase": { "candidates": [ { "artifactId, sessionId, artifactKind, storageUri, ageDays, policy" } ] },
  "deletePhase": { "candidates": [ { "artifactId, sessionId, artifactKind, storageUri, storageHost, bytes, ageDays, retentionCutoffAt, policy" } ] }
}
```

`storageHost` is one of `twilio_composition` | `supabase_storage` | `unclassifiable` (rec-31).

### 3.3 Record these numbers (no PHI)

| Field | days=0 | days=7 |
|---|---|---|
| Review date / reviewer | | |
| hide candidates | | |
| delete candidates | | |
| `twilio_composition` | | |
| `supabase_storage` | | |
| `unclassifiable` | | |

**`unclassifiable` > 0 is a flip blocker.** Those rows fail loud and are not deleted; fix the `storage_uri` (index-population bug) before flipping.

### 3.4 Sanity against seeded policy

Recording started April 2026. A **3-year** `IN/*` baseline must produce **zero** general-medicine delete candidates today (2026). A non-zero general delete count means a policy value or a session `actual_ended_at` is wrong — **stop**. That is the early-destruction case.

Hide candidates can be non-zero once consults are older than 90 days. That is expected and reversible.

### 3.5 Confirm the preview mutated nothing

After the curl:

```sql
-- No new archival_history rows in the last 10 minutes (preview never inserts)
SELECT count(*) FROM archival_history
WHERE deleted_at > now() - interval '10 minutes';

-- No new hard_deleted_at stamps in the last 10 minutes
SELECT count(*) FROM recording_artifact_index
WHERE hard_deleted_at > now() - interval '10 minutes';
```

Both must be `0` if you only hit preview. Preview does not call Twilio.

### 3.6 Second review

Schedule the next review **7 days later**, same `days=0` and `days=7` curls, same table. Flip requires **two consecutive reviews** whose delete counts and provider split match within rounding (new consults may add hide candidates; delete counts for a 3-year policy should stay 0 until 2029).

---

## 4. Preconditions (all four, written down)

Do not flip until each line has a date and a name.

1. **Counsel confirmed `058` values** — see §7 of this file and rec-33's recorded outcome. Status as of 2026-08-22: **outstanding** (owner: founder).
2. **Two consecutive dry-run reviews** recorded in §3.3. Status as of 2026-08-22: **outstanding** (review #1 not yet run on production).
3. **rec-31 and rec-32 shipped** — provider delete exists; erasure consumes it. Coding shipped 2026-08-20 / 2026-08-22. Founder smokes on p1/p3/p4 still open; they do not block the *existence* of the path, but do not flip if the index is still empty of live compositions.
4. **`recording_artifact_index` populated** — p1 writer + hook in place; historical backfill was 0 rows. Live population is a founder smoke (rec-06). Confirm §3.1 `live_rows` before flip.
5. **Browser voice (bvr-18).** Migrations `296` and `298` applied. The §10.6 test-server check passed. The policy table aligned with the owner's rule (3 years for an adult, until 21 for a child, no rule by speciality) after the lawyer confirms. Until then a child seen by a doctor whose specialty is not `pediatrics` gets the 3-year `IN/*` row, with no age-21 rule (§10.2). Status as of 2026-12-06: **outstanding** (owner).

---

## 5. How to flip (only after §4)

On the production host (Render env, or equivalent):

1. Set `ARCHIVAL_HARD_DELETE_ENABLED=true` (string).
2. Redeploy / restart so `env.ts` re-reads it.
3. Confirm the next `POST /cron/recording-archival` response has `deletePhase.dryRun: false`.
4. Watch §6 for 48 hours.

This also turns on rec-32 media destroy for any account-deletion finalize that runs after the restart. If you are not ready for patient-initiated media delete, **do not flip**.

### Rollback

Set `ARCHIVAL_HARD_DELETE_ENABLED=false` and restart.

Rollback **stops future deletes**. It does **not** restore media, `archival_history` rows, or `hard_deleted_at` stamps. Those are gone.

---

## 6. First 48 hours after the flip

Watch logs (IDs and counts only):

| Event | What “right” looks like | What “wrong” looks like |
|---|---|---|
| `archival_dry_run` after flip | **Must not appear** for the delete phase | Delete phase still dry-running → flag not picked up |
| `archival_delete_phase_complete` | `deleted` ≈ last preview's delete-candidate count; `deletedTwilio` / `deletedSupabase` add up; `failedUnclassifiable` = 0 | `deleted` materially **above** last preview count |
| `archival_delete_phase_unclassifiable_uri` | Absent | Any occurrence → abort |
| `archival_delete_phase_row_failed` | Absent or rare + retry next tick | Persistent on the same `artifactId` |
| `archival_delete_phase_provider_recorded` | `stamped: true`, `historyWritten: true` | `stamped: false` after a successful provider call |
| `recording_erasure_provider_recorded` | Only on a finalized account deletion | Any unexpected count → abort and inspect |
| `account_deletion_finalized` | `erasure_media_delete_enabled: true` only after you intended that | Enabled with no counsel sign-off on rec-32 carve-out |

`deletion_reason` on new `archival_history` rows must match:

```
retention_expired_country=<CC>_specialty=<spec>_years=<n>[_untilAge=<n>]_provider=twilio_composition_source_recordings=intact
retention_expired_country=<CC>_specialty=<spec>_years=<n>[_untilAge=<n>]_provider=supabase_storage
patient_erasure_country=<CC>_specialty=<spec>_years=<n>[_untilAge=<n>]_provider=…
consult_voice_not_kept / consult_voice_patient_withdrew            (the 24-hour job, §9)
consult_voice_patient_erasure_provider=supabase_storage            (an operator, §10.3)
```

A kept browser voice file at the end of retention uses the second pattern above (`retention_expired_…_provider=supabase_storage`), with `artifact_kind = consult_voice`.

Anything else → abort and inspect. Do not “fix” a row; the table is append-only.

**Abort:** set the flag to `false`, restart, page the owner. Then query `archival_history` for `deleted_at` since the flip (session IDs / artifact IDs only).

Cadence after a clean 48h: weekly glance for 30 days, then the existing nightly cron is enough.

---

## 7. `058` values — founder / counsel (plain language)

These four rows are **illustrative until confirmed**. This runbook does not change them. A different number is a **new migration**, out of this phase.

All four use **90 days** for patient self-serve hide.

| Row | What it keeps | When the file may be hard-deleted | Citation (`source`, verbatim) | Hedge |
|---|---|---|---|---|
| `IN` / `*` | General India consults | 3 years after the consult ended | `Indian Medical Council Regulations 2002 §1.3.1 — general baseline (3 yr from last visit). Owner to attach exact URL.` | Owner to attach URL |
| `IN` / `pediatrics` | Pediatric consults | **Later of** 3 years after consult **or** patient age 21. If DOB is missing, **3 years only** (same as the archival worker) | `IMC Regulations 2002 + Limitation Act 1963 for minors — retain until patient reaches age 21 (majority 18 + 3 yr statute). retention_years=3 is the fallback when patient DOB is unknown at worker run-time. Owner to verify.` | Owner to verify |
| `IN` / `gynecology` | Gynecology consults | 7 years after the consult ended | `Practice norm; obstetric records commonly retained 7+ yr. Verify per state. Owner to confirm and potentially split into 'obstetrics' vs 'gynecology' if state law differs.` | **Verify per state** |
| `*` / `*` | Everyone else (no country/specialty match) | 7 years after the consult ended | `International conservative fallback. Applies when (country, specialty) not explicitly seeded. OECD-median across jurisdictions without specialty overrides.` | **OECD-median**, not a statute |

**Under-retention:** we cannot produce the record under subpoena.  
**Over-retention:** DPDP data-minimisation exposure and storage cost.  
**Too low:** clinical records are destroyed early and **cannot be recovered**.

A second legal question, **not this decision:** charter **REC-D2** (DPDP basis for the audio-recording mandate, owned by p2). Batch them in one counsel conversation if useful; record them as two answers.

**Confirmation record:** outstanding as of 2026-08-22. Owner: founder. Confirm here or in rec-33's task file with date + who confirmed. Do not treat an agent's reading of IMC / Limitation Act as confirmation.

---

## 8. Review log

| # | Date | Reviewer | Env | days=0 hide / delete / split | days=7 hide / delete / split | Unclassifiable | Mutated? | Notes |
|---|---|---|---|---|---|---|---|---|
| — | 2026-08-22 | Agent (draft) | production **not called** | — | — | — | n/a | No production credentials in the drafting session. Founder runs review #1 with §3. |
| 1 | | founder | production | | | | preview only | |
| 2 | | founder | production | | | | preview only | Flip blocked until this matches #1 |

Second review target: **2026-08-29** (7 days after the draft), or 7 days after review #1, whichever is later.

---

## 9. Consult voice 24-hour clean-up (browser-recording bvr-14)

This is **not** retention deletion. It is a separate job with its own route and its own rule, and the flag in §1 does not gate it (BC-9).

| | Retention hard delete (§1–§6) | Consult voice clean-up (this section) |
|---|---|---|
| Deletes | Kept records, at the end of their retention years | Browser-recorded consult voice the doctor **did not keep**, or the patient **withdrew** |
| When | Years after the consult | 24 hours after the consult ends (not kept); the next run (withdrawn) |
| Gated by | `ARCHIVAL_HARD_DELETE_ENABLED` | Nothing. Locking and deleting run in every `RECORDING_MODE` (owner, 6 Dec 2026); only finishing captures needs `browser`. Never reads the archival flag. |
| Route | `POST /cron/recording-archival` | `POST /cron/voice-cleanup` |
| Code | `workers/recording-archival-worker.ts` | `workers/consult-voice-cleanup-worker.ts` |

It is the first job in the product that deletes patient audio for real. A deleted file cannot be recovered.

### 9.1 What one run does

1. **Finishes abandoned captures** (browser mode only). A capture nobody finished, on a consult that ended more than 2 minutes ago, is joined (the same code as `/cron/voice-capture-finish`). The lock is set 24 hours after the consult ended, so the doctor still gets the choice. Steps 2 to 5 run in every mode.
2. **Locks due choices.** Every capture waiting for the doctor's choice whose 24 hours are up:
   - kept → state `kept`. Nothing else is touched. The file stays.
   - not kept (unticked, or never chosen) → state `pending_deletion`.

   Each lock is a conditional update on the state, the tick and the lock time. A tick that lands after the scan wins.
3. **Deletes.** Every `pending_deletion` capture, in this order:
   1. Ledger row `voice_deleted_not_kept` or `voice_deleted_patient_withdrew`, status `attempted`.
   2. Remove the voice file and every piece from bucket `consult-voice` under `<session id>/`.
   3. Check each object is gone. If any is still there, stop.
   4. `archival_history` row per index entry, `deletion_reason` `consult_voice_not_kept` or `consult_voice_patient_withdrew`, `policy_id` null (no retention policy applies).
   5. Stamp `recording_artifact_index.hard_deleted_at`. The index row stays, so the fact of the deletion stays. It holds ids only.
   6. Capture state `deleted`, with `deleted_at` and `deleted_reason`.
   7. Ledger row, status `completed`.

   A failure anywhere writes a `failed` ledger row and leaves the capture `pending_deletion`. The next run tries again.
4. **Sweeps leftover pieces.** Pieces of consults that ended (more than 2 minutes ago, within the last 7 days), and pieces in a folder with no capture record. Pieces of a capture in progress, or of a consult still live, are never touched. The sweep never removes a file, only pieces.
5. **Reports overdue.** Logs an **error** `consult_voice_deletion_overdue` (session ids and a count) for any not-kept file still held 26 hours after its consult ended (BC-10).

Two runs at once are safe. A kept file is never deleted: only a `pending_deletion` capture is deleted, and the database refuses `pending_deletion` for a kept recording (migration 296 CHECK). The job checks again before it deletes.

### 9.2 Schedule

**Every 15 minutes.** At least hourly. A withdrawn recording goes on the next run, so 15 minutes keeps that short; the 26-hour error allows for a missed run or two.

Set it up like the other jobs, as a Render Cron Job, **after the bvr-14 code is deployed** (before that the route is a 404):

- **Name:** `voice-cleanup`
- **Schedule:** `*/15 * * * *` (UTC)
- **Command:** `curl -fsS -X POST "$API_URL/cron/voice-cleanup" -H "Authorization: Bearer $CRON_SECRET"`
- **Environment:** `API_URL` with no trailing slash; `CRON_SECRET` from the same environment group as the backend. Do not paste the secret into the command.
- **Check:** with `RECORDING_MODE` not `browser`, the first run returns `{"success":true,"data":{"finishSkipped":true,…}}` with every count 0. A `401` means the secret does not match. A `500` means a whole step failed; read the `consult_voice_cleanup_step_failed` log line.

**If the mode leaves browser** (a rollback to `off` or `twilio`): keep the schedule running. Locking, deleting and the 26-hour error carry on in every mode, so no deletion the patient is owed is frozen (owner, 6 Dec 2026). Only a capture still `capturing` waits: it is not joined until the mode is `browser` again.

### 9.3 What to watch (no PHI in any of these)

| Log line | Level | Meaning |
|---|---|---|
| `consult_voice_cleanup_run` | info | One per run: counts locked, deleted, failed, pieces swept, overdue |
| `consult_voice_deleted` | info | One file deleted: session id, reason, counts |
| `consult_voice_delete_failed` | error | Retries next run. Repeats mean storage or the database is refusing |
| `consult_voice_deletion_overdue` | error | A not-kept file 26 hours past its consult. Investigate the same day |
| `consult_voice_deletion_refused` | error | A capture in `pending_deletion` that is neither withdrawn nor unticked. Should be impossible; stop and look |
| `consult_voice_cleanup_step_failed` | error | A whole step failed; the route answered 500 |

### 9.4 Test-server check (bvr-14 §4.3)

Production is always 24 hours. To test without waiting, shorten **one dummy record** on the test server, never a setting:

1. With `RECORDING_MODE=browser` on the test server, run a consult between the test doctor and a dummy patient who says yes. Capture a few seconds. End it. Do it twice: one consult to keep, one not.
2. On the one to keep, set the tick (bvr-13), or on the test database only: `UPDATE consult_voice_captures SET keep = true, choice_by = '<test doctor id>', choice_at = now() WHERE session_id = '<dummy session id>';`
3. Move both locks into the past, test database only: `UPDATE consult_voice_captures SET choice_locks_at = now() - interval '1 minute' WHERE session_id IN ('<kept id>', '<not kept id>') AND state = 'awaiting_choice';`
4. Call `POST /cron/voice-cleanup` once.
5. Check: in bucket `consult-voice`, the not-kept `<session id>/` folder is empty and the kept one still has `voice.m4a`. `consult_voice_captures` shows `deleted` / `not_kept` and `kept`. `archival_history` has one `consult_voice_not_kept` row. The ledger has `voice_deleted_not_kept` attempted and completed.

---

## 10. Kept browser consult voice: retention and erasure (browser-recording bvr-18)

A kept recording (`consult_voice_captures.state = 'kept'`) is part of the medical record (BR-7). It sits in the private bucket `consult-voice` at `<session id>/voice.m4a`, listed in `recording_artifact_index` with kind `consult_voice`. It leaves storage in exactly two ways:

| | End of retention | Patient's erasure request |
|---|---|---|
| Who | `POST /cron/recording-archival` (the hard-delete phase) | An operator, by hand |
| Gated by | `ARCHIVAL_HARD_DELETE_ENABLED` (stays false, BP-6) | Nothing. Not the flag (BR-18) |
| Capture record | `deleted`, `deleted_reason = retention_expired` | `deleted`, `deleted_reason = patient_erasure` |
| Ledger action | `voice_deleted_retention` (system) | `voice_erasure_requested`, then `voice_deleted_patient_erasure` (support staff) |
| `archival_history.deletion_reason` | `retention_expired_country=…_provider=supabase_storage`, with `policy_id` | `consult_voice_patient_erasure_provider=supabase_storage`, `policy_id` null |
| Doctor's screen and timeline | "Voice deleted at the end of the retention period." | "Voice deleted at the patient's request." |

Code: `backend/src/services/consult-voice/kept-voice.ts`. Migration `298` adds the two reasons, the erasure request, the hold, and five ledger actions. The owner applies `298` after `296`.

**The 24-hour clean-up (§9) is a separate job.** It deletes only `pending_deletion` records: not kept, or withdrawn. Retention and erasure delete only `kept` records. Nothing moves a kept record to `pending_deletion` (296 CHECK), so the two jobs never act on the same file.

### 10.1 What both deletions do, in order

1. Check the record is `kept`, the patient said yes, the tick is on, and no hold is set. Otherwise refuse (`409` for the operator; a skip for retention).
2. Ledger row, status `attempted`.
3. Check again, right before the delete. A hold set since step 1 stops it here.
4. Remove `<session id>/voice.m4a`, every indexed voice file, and any leftover pieces from bucket `consult-voice`. Nothing outside that consult's folder.
5. Check each object is gone. If any remains, stop.
6. `archival_history` row per index entry; stamp `recording_artifact_index.hard_deleted_at`. The index row stays.
7. Capture record `deleted`, with `deleted_at` and the reason. The database refuses this while a hold is set.
8. Ledger row, status `completed`.

A failure writes a `failed` ledger row and leaves the record `kept`. Running it again is safe. The notes, the prescription, the chat and the rest of the consult are not touched.

### 10.2 End of retention

The hard-delete phase lists a `consult_voice` entry only when its capture record is kept and not held. Not-kept voice belongs to §9. A held recording waits until the hold is cleared. A voice file with no capture record is never deleted; the job logs an error (`archival_delete_phase_voice_no_record`) for a person to look at.

The cutoff is the same rule as every other artifact (`computeRetentionCutoff`): the policy row for the doctor's country and specialty; for a row with an age rule (India `pediatrics`: 21), the later of the end of the consult plus the years, or the patient's date of birth plus the age. **Known gap until §4 item 5:** the age-21 rule is on the `pediatrics` row only. A child seen by any other specialty gets the `IN/*` row (3 years). The owner's rule is until 21 for every child, so the policy table needs a migration after the lawyer confirms. Another gap: account deletion clears the patient's date of birth, so after it a child's recording falls back to the years rule. Account deletion also raises an erasure request (§10.4), so a person handles those recordings anyway.

`GET /api/v1/admin/archival-preview` shows kept voice past its cutoff with `artifactKind: "consult_voice"` and `storageHost: "supabase_storage"`. Dry run logs:

| Log line | Meaning |
|---|---|
| `archival_delete_phase_voice_excluded` | Counts of voice files left out: not kept, or held |
| `archival_delete_phase_voice_no_record` | **error.** A voice file with no capture record. Not deleted. Look the same day |
| `archival_delete_phase_voice_skipped` | Real run: the record was held or deleted after the scan. Not a failure |
| `consult_voice_kept_deleted` | One kept file deleted: session id, reason, counts |
| `consult_voice_kept_delete_failed` | **error.** Retried on the next run |
| `consult_voice_kept_delete_record_not_marked` | **error.** The file is gone but a hold landed during the delete, so the record still says kept. Settle it by hand: read the ledger rows for that session |

### 10.3 Erasure on the patient's request (BR-18, BP-8)

There is no button for the patient or the doctor. The steps:

1. **The request reaches the Grievance Officer** (email or the grievance channel). Open a ticket. Its reference, for example `GRV-2026-0012`, is the `requestRef`: 3 to 64 letters, digits, `-` or `_`. Never put a name or any patient detail in it. Identify the consult session id from the request, using ids only.
2. **Ask the doctor** whether there is any complaint or legal claim about that consult. Record the answer in the ticket.
3. **If there is a complaint or claim:** set the hold, tell the patient the recording is kept while the complaint or claim is open, and stop here.

   ```bash
   curl -sS -X POST "$API_BASE/api/v1/admin/consult-voice/<session id>/hold" \
     -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
     -d '{"reason":"complaint","requestRef":"GRV-2026-0012"}'
   ```

   `reason` is `complaint` or `claim`. When it is closed, clear the hold with `POST …/<session id>/hold/clear` and `{"requestRef":"…"}`, then come back to step 2. Both write a ledger row (`voice_erasure_hold_set`, `voice_erasure_hold_cleared`) with who, the reason and the ticket. A hold also stops the retention job.
4. **If there is none:** delete.

   ```bash
   curl -sS -X POST "$API_BASE/api/v1/admin/consult-voice/<session id>/erase" \
     -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
     -d '{"requestRef":"GRV-2026-0012","doctorAsked":true}'
   ```

   `doctorAsked: true` is required; it records that step 2 was done. A `200` answers `{ sessionId, deleted: true, files, pieces }`.
5. **Tell the patient** it is done: the voice recording of that consult is deleted. The notes and the prescription stay; they are part of the medical record.
6. Close the ticket with the date.

An admin can also call these routes with an admin login instead of the secret. Then the ledger records the admin's id; with the secret it records `ops`, which names no person, so write who acted in the ticket.

`409` codes, in `details.code`:

| Code | Meaning |
|---|---|
| `VOICE_ERASURE_HELD` | A hold is set. Clear it first, only once the complaint or claim is closed |
| `VOICE_ERASURE_CHOICE_OPEN` | The doctor's 24-hour keep choice is still open. If it is not kept, §9 deletes it. Try again after the lock |
| `VOICE_ERASURE_NOT_KEPT` | Nothing kept: not kept, withdrawn, or already queued for §9 |
| `VOICE_ERASURE_ALREADY_DELETED` | Already gone. Read the capture record's `deleted_reason` |
| `VOICE_HOLD_NOT_KEPT`, `VOICE_HOLD_ALREADY_SET`, `VOICE_HOLD_NOT_SET` | Hold refusals |

`404`: the consult has no voice capture record. A refused erasure also writes a `failed` ledger row.

### 10.4 Account deletion

When a patient's account deletion is finalized (rec-32):

- **Access stops at once.** The worker writes the patient's `recordings/patient_<id>/` revocation entry. bvr-16's voice replay check refuses the patient when that entry exists, and already from the moment deletion is requested. The doctor keeps access until the request is handled. No per-consult `consult-voice/<session id>/` entry is written, because the replay check applies those to every caller, the doctor included.
- **An erasure request is raised** on each consult with browser voice (`erasure_request_source = account_deletion`, ledger `voice_erasure_requested`). Nothing is deleted, whatever the archival flag: handle each one as in §10.3, from step 2.
- Open requests: `GET /api/v1/admin/consult-voice/erasure-requests` (same guard) returns `{ items: [{ sessionId, state, source, requestedAt, held, holdReason }] }`. Check it weekly. A request on a record still `awaiting_choice` either becomes kept (then handle it) or is deleted by §9.

### 10.5 What to check after an erasure (ids only)

```sql
SELECT state, deleted_reason, deleted_at, erasure_request_source, erasure_hold_at
FROM consult_voice_captures WHERE session_id = '<session id>';
-- deleted | patient_erasure | <time> | patient_request or account_deletion | null

SELECT action, metadata->>'status' AS status, action_by_role, metadata->>'request_ref' AS ref
FROM consultation_recording_audit
WHERE session_id = '<session id>' AND action::text LIKE 'voice\_%'
ORDER BY created_at;

SELECT deletion_reason, policy_id FROM archival_history WHERE session_id = '<session id>' AND artifact_kind = 'consult_voice';
SELECT hard_deleted_at FROM recording_artifact_index WHERE session_id = '<session id>' AND artifact_kind = 'consult_voice';
```

In bucket `consult-voice`, the `<session id>/` folder is empty.

### 10.6 Test-server check (bvr-18 §1.4; owner, not yet run)

**Not run.** There is no separate test database today: local and production share one. Run this only on a server with its own database and its own storage, with `ARCHIVAL_HARD_DELETE_ENABLED=true` set **there only**, and migrations `296` and `298` applied. Dummy data only.

1. With `RECORDING_MODE=browser`, run a consult between the test doctor and a dummy patient who says yes. Capture a few seconds, end it, tick keep. Do it twice: one for retention, one for erasure.
2. Lock both, test database only: `UPDATE consult_voice_captures SET choice_locks_at = now() - interval '1 minute' WHERE session_id IN ('<a>', '<b>') AND state = 'awaiting_choice';` then `POST /cron/voice-cleanup`. Both are `kept`.
3. Move consult `<a>` past its cutoff, test database only: `UPDATE consultation_sessions SET actual_ended_at = now() - interval '4 years' WHERE id = '<a>';` (the test doctor's settings must not be `pediatrics`).
4. `GET /api/v1/admin/archival-preview?days=0` lists `<a>` with `artifactKind: consult_voice`. Then `POST /cron/recording-archival`.
5. Check `<a>` as in §10.5: the `<a>/` folder is empty; `archival_history` has the `retention_expired_…_provider=supabase_storage` row with a `policy_id`; the index entry has `hard_deleted_at`; the record is `deleted` / `retention_expired`; the ledger has `voice_deleted_retention` attempted and completed.
6. On `<b>`: set a hold (§10.3 step 3), try the erase and see `409 VOICE_ERASURE_HELD`, clear the hold, erase. Check as in §10.5. The consult's notes and prescription are still there.
7. Set `ARCHIVAL_HARD_DELETE_ENABLED` back to `false` on the test server. Record the date and the result in bvr-18's Notes.

Production keeps the flag `false` (BP-6). There, step 4 only lists.
