# Task bvr-19: Legal, compliance, and reference docs

## 📋 Task Overview

Make every document, notice, and agreement say what the product now does: voice may be saved when the doctor chooses, nothing is transcribed, no consult audio goes to an AI provider, and no video is saved.

**Program / Phase:** browser-recording · Phase 3 (replay)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — "What this replaces", "Wording"
**Batch:** [`plan-p3-browser-recording-replay-batch.md`](../plan-p3-browser-recording-replay-batch.md) — BP-7
**Execution order:** [`EXECUTION-ORDER-p3-browser-recording-replay.md`](./EXECUTION-ORDER-p3-browser-recording-replay.md)
**Estimated Time:** 4 hours
**Status:** 🟡 **DONE EXCEPT OWNER ITEMS** (6 Dec 2026). Docs and the reference shelf are updated. The shown legal texts, the attestation and the guide are drafted and wait for the owner, because the deployed server still records and transcribes (see Notes).

**Change Type:**
- [x] **Docs and copy** — documents, plus the constants that hold agreed text

**Current State:**
- ✅ **What exists:**
  - Text approved in `bvr-02`, held in the product plan.
  - Attestation constant: `backend/src/constants/recording-attestation.ts`, version `DRAFT-REC-D2-UNAPPROVED`, six clauses.
  - Clinical AI texts that say "Groq may receive consult audio for a transcript": `backend/src/services/chart-ai/notice.ts`, `agreement.ts`, `provider-terms.ts`, and their copies in `docs/Legal/shown/`.
  - Privacy policy `docs/Legal/shown/privacy-policy.md`: §2 lists transcripts and recordings, §5 says Twilio stores recordings and Deepgram and Groq transcribe.
  - `COMPLIANCE.md` has no section on recordings.
  - `DB_SCHEMA.md`, `RLS_POLICIES.md`, and `CONTRACTS.md` do not document the older recording tables or the replay endpoints.
- ❌ **What's missing:** Everything below.
- ⚠️ **Notes:**
  - `Legal/README.md` L7: changed text gets a new version date, and people who agreed before are asked again. L9: no lawyer has reviewed the folder.
  - The clinical AI agreement and notice are at version `2026-11-26`. Removing the Groq audio line changes them.
  - Do not write legal wording beyond what `bvr-02` approved. Where a document needs new legal text, mark it for the owner.

**Scope Guard:**
- Documents and text constants only. No behaviour changes.
- Do not rewrite old plans. Add a dated line that says what replaced them, with a link.

**Reference Documentation:**
- [`Legal/README.md`](../../../../../../../Legal/README.md) · [AI_AGENT_RULES.md](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) (doc drift guard)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N. The documents describe it.

---

## ✅ Task Breakdown

### 1. Text people accept or are shown
- [ ] ⏸ 1.1 The attestation constant: the eight clauses and the version approved in `bvr-02` — **Owner item.** `bvr-02` has no final read and no version string yet (2.1, 2.2), and the clauses describe browser voice saving, which is off. Ready draft: [`bvr-19-drafts-for-owner.md`](./bvr-19-drafts-for-owner.md) §B1
- [x] ✅ 1.2 The patient texts and their version, in English and Hindi (placed by `bvr-11`): confirm they match `bvr-02` - **Completed: 2026-12-06** (all 14 strings match the product plan exactly; version `2026-12-06` on both sides)
- [ ] ⏸ 1.3 The clinical AI agreement, patient notice, and provider terms: remove consult audio going to Groq. New version date. Say who is asked again (owner decision 2). — Provider terms **done** (unversioned). Agreement and notice: **owner item**, drafted in §A1–A2 with who is asked again. Not applied: the line is still true of the deployed server, and the change needs a version bump.
- [ ] ⏸ 1.4 `Legal/shown/`: `booking-and-recording.md`, `clinical-ai-doctor-agreement.md`, `clinical-ai-patient-notice.md`, `privacy-policy.md` (§2, §5, and §6 or §7 if they mention it), `data-deletion.md` (the lines on recordings and transcripts, and how a patient asks for a recording to be erased) — Each file has a dated pending note. The text changes are drafted (§A4, §A5, §B2–B4); launch wording for the privacy policy and deletion page is **owner to write**.
- [x] ✅ 1.5 `Legal/README.md`: the table row for recording, and "Still open" - **Completed: 2026-12-06**

### 2. Compliance
- [x] ✅ 2.1 `COMPLIANCE.md`: a recording section in the shape the AxoAid memory notes use: purpose, class, the patient's consent, what is stored, retention, deletion and erasure on request, audit, agreement - **Completed: 2026-12-06**
- [x] ✅ 2.2 `SUBPROCESSORS.md`: Groq and Deepgram no longer receive consult audio. Our file storage now holds consult voice. - **Completed: 2026-12-06**
- [x] ✅ 2.3 `RLS_POLICIES.md` and `DB_SCHEMA.md`: confirm `bvr-08`'s entries. Add the older recording tables that were never documented. - **Completed: 2026-12-06**
- [x] ✅ 2.4 `CONTRACTS.md`: confirm the entries from `bvr-04`, `bvr-09`, `bvr-13`, and `bvr-16` - **Completed: 2026-12-06**

### 3. Operations
- [x] ✅ 3.1 The archival runbook: confirm `bvr-14` and `bvr-18` updated it - **Completed: 2026-12-06**
- [x] ✅ 3.2 The stop-composition-hook runbook: mark it as covering old recordings only - **Completed: 2026-12-06**

### 4. Business
- [x] ✅ 4.1 `CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`: the lines on consult transcripts and on the scribe from consult audio - **Completed: 2026-12-06**
- [x] ✅ 4.2 The 4 Dec price sheet: recording is free and kept by choice, and transcripts and AI notes are not offered. Its AI add-on line named them. - **Completed: 2026-12-06**
- [x] ✅ 4.3 `PRICING_MODEL_DECISIONS.md` cost inputs and open questions on recording, and `PRICING_AND_UNIT_ECONOMICS.md` recording lines - **Completed: 2026-12-06**
- [x] ✅ 4.4 `LAUNCH_READINESS_CHECKLIST.md` and `REGULATORY_AND_LAUNCH_STRATEGY.md`: the lines on recordings and on transcripts sent to vendors - **Completed: 2026-12-06**
- [x] ✅ 4.5 `tracks.md`: L9, G3, and G2 - **Completed: 2026-12-06**

### 5. Earlier plans — a dated line and a link, nothing more
- [x] ✅ 5.1 The rec-v2 charter, its README, the Phase 2 plan, `task-rec-12`, and REC5-D7 in the Phase 5 plan - **Completed: 2026-12-06**
- [x] ✅ 5.2 `plan-multi-modality-consultations.md` Decision 4, and plans 02 and 07 from 19 Apr 2026 - **Completed: 2026-12-06**
- [x] ✅ 5.3 `plan-visit-narrative.md` Phase 2, and the visit-narrative README - **Completed: 2026-12-06**
- [x] ✅ 5.4 `clinical-ai/more-features.md`: the "teleconsults are the easier start" note - **Completed: 2026-12-06**
- [x] ✅ 5.5 The patient-health-hub README, where it plans to link transcripts - **Completed: 2026-12-06**
- [x] ✅ 5.6 The receptionist-bot documents that still describe a recording consent step in chat - **Completed: 2026-12-06**

### 6. Check
- [x] ✅ 6.1 Search `docs/` and the product copy for "Every consult is audio-recorded", "cannot disable", "transcript", and "Groq may receive consult audio". Each hit is either updated or listed in Notes with the reason it stays. - **Completed: 2026-12-06**
- [x] ✅ 6.2 Every relative link in the changed documents resolves - **Completed: 2026-12-06**

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Say what is true today. Do not describe plans as shipped.
- A document that records a past decision keeps its text and gains a dated note.
- `guide.ts` was updated by the tasks that changed each page. Read it once more against the final product.

---

## ✅ Acceptance & Verification Criteria

- [ ] ⏸ No document or shown text says every consult is recorded, or that consult audio goes to an AI provider — Reference and plan docs: met. Shown texts: **owner item** (still true of the deployed server; drafts ready)
- [ ] ⏸ Changed legal texts carry new version dates — no versioned legal text was changed; the bumps are owner decisions (Notes)
- [x] The search in 6.1 has no unexplained hit

---

## 📝 Notes

### 2026-12-06: docs done; shown texts drafted for the owner. Nothing committed.

**The finding that shaped this task.** The committed, deployed code still records every consult at Twilio and transcribes by default (`VOICE_TRANSCRIPTION_ENABLED` defaulted to `true` at `HEAD`). The code that turns both off (`bvr-04`, `bvr-05`) is in this folder, uncommitted and not deployed. So "Groq may receive consult audio", the privacy policy's Twilio and transcription lines, and the booking disclosure are still accurate for the live server. They become false only on the Phase 1 deploy. That is why the shown texts are drafted, not changed, and why every reference doc says "in code, not yet deployed" where it matters. Whether any server sets `VOICE_TRANSCRIPTION_ENABLED=false` today was not checked (`bvr-07` 0.1).

**What changed (docs, plus one unversioned text constant)**

- `COMPLIANCE.md`: new "Consult voice recordings" section in the AxoAid-notes shape (purpose, class, the patient's consent, what is stored, what is sent, retention, deletion and erasure, audit, agreement), headed "built, off until launch". It records the open lawyer questions: `bvr-01` 1, 3, 4, 2.7.1 (age 21 for every child) and 2.7.2 (doctor account deletion). §F gains a one-line pointer to the conflict. **The §F conflict is flagged, not resolved;** §F's rule text is unchanged.
- `SUBPROCESSORS.md` and `backend/src/services/chart-ai/provider-terms.ts`: Groq "Consult transcripts. Switched off; no consult audio is sent." The constant has no version and nobody accepts it; it ships with `bvr-05`. A "Consult audio" section: no AI provider receives consult audio (Groq, Deepgram, the Whisper fallback), Twilio records nothing, our storage holds consult voice, region still to look up.
- `DB_SCHEMA.md`: an "Older recording tables" section for the eleven recording tables never documented (`054` to `074`, `210`). Migrations `296` and `298` marked applied by the owner on 6 Dec 2026 (from `bvr-08` 5.3 and `bvr-18` Notes item 9). The `bvr-08` and `bvr-18` entries were read against their task notes and match.
- `RLS_POLICIES.md`: an "Older recording tables" table with each table's RLS and policies; `consult_voice_captures` marked applied, with the 6 Dec read-only check.
- `CONTRACTS.md`: **not edited.** Entries for `bvr-04` (both page-info `recordingMode` rows), `bvr-09`, `bvr-12`, `bvr-13`, `bvr-14`, `bvr-16` and `bvr-18` are present and match their task notes. One stale clause for the owner: both `recordingMode` rows still say "`/book` shows its recording line only for `twilio` until `bvr-11` adds the `browser` wording", but `bvr-11` has added it.
- Runbooks: the archival runbook already carries `bvr-14` (§9) and `bvr-18` (§1, §4 item 5, §6, §10); not edited. The stop-composition-hook runbook gains a dated "old Twilio recordings only" header.
- Business: `CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md` (§4 consult row, the planned scribe row, §6 itemised notice, change-log row); the 4 Dec price sheet (dated note: recording leaves the AI add-on, free, kept by choice; transcripts and AI notes not offered; item 1 done in code); `PRICING_MODEL_DECISIONS.md` (dated note on the cost lines; open questions 3 and 18); `PRICING_AND_UNIT_ECONOMICS.md`; `LAUNCH_READINESS_CHECKLIST.md` (three sub-bullets); `REGULATORY_AND_LAUNCH_STRATEGY.md`; `NOTE-2026-11-03-launch-repricing.md` (one dated line); `tracks.md` L9 (questions 9 and 10 from `bvr-18`, the bvr-19 line, the index row), G2 and G3.
- Earlier plans, a dated line and a link each: rec-v2 README, charter, Phase 2 plan, `task-rec-12`, REC5-D7; `plan-multi-modality-consultations.md`, plans 02 and 07; `plan-visit-narrative.md`, the visit-narrative README; `clinical-ai/more-features.md`; the patient-health-hub README; the video, voice and EHR roadmaps.
- Receptionist bot: the chat recording-consent step was already removed in code (`rec-08`…`rec-10`; only stale state fields are stripped in `conversation-state-io.ts`). `MANUAL_QA_CHECKLIST_DM_BOT.md` rows 4.2g and 4.2h marked retired, with a dated note; `LANGUAGE_POLICY.md` gains a dated clause.
- Legal shelf: `Legal/README.md` (the recording row and two "Still open" lines); a dated "pending" note at the top of five `Legal/shown/` files, pointing to the drafts. The text people are shown is unchanged, and so is `frontend/app/privacy/page.tsx`.
- Program `README.md`: the p3 status line mentions `bvr-19`.

**Drafts waiting (not applied):** [`bvr-19-drafts-for-owner.md`](./bvr-19-drafts-for-owner.md)

- Part A, with the Phase 1 deploy: A1 the clinical AI agreement (Groq sentence removed), A2 the patient notice, English and Hindi (Groq sentence removed), A4 the privacy policy deletions (§2 transcripts, §5 Twilio "stores any recording", §5 Transcription), A5 the booking-and-recording reading copy.
- Part B, at launch: B1 the eight attestation clauses verbatim from `bvr-02`, B2 the patient texts for the reading copy, B3 and B4 what the privacy policy and deletion page must say (**owner to write**), B5 the AxoAid guide text for the recording attestation page, the consult page keep tick, and the timeline, B6 the Legal README row.
- `guide.ts` is **not changed.** It is right today: it says recordings and notes from a recording are not offered, and recording is off for every real doctor. B5 holds the deferred `bvr-11`, `bvr-12`, `bvr-13` and `bvr-17` text for launch.

**Owner decisions**

1. **Clinical AI agreement and notice version bumps** (A1, A2): `CLINICAL_AI_AGREEMENT_VERSION` and `CLINICAL_AI_NOTICE_VERSION`, both `2026-11-26` → the Phase 1 deploy date. Who is asked again: every doctor whose agreement is at `2026-11-26` (the agent in the record asks again before the next use; the version must match exactly), and every patient whose clinical AI consent is at `2026-11-26` (read as `stale`, shown the notice at the next join; chart parsing is not blocked).
2. **Attestation:** the final read and the version string (`bvr-02` 2.1, 2.2), then B1. Every doctor accepts once before recording; acceptance is per version.
3. **Privacy policy:** when to apply A4, given Meta's review; the launch wording (B3).
4. **Data deletion page:** the launch wording (B4), including how a patient asks for one recording to be erased.
5. **"Transcripts" in privacy §2 and on the deletion page** while old test transcripts still exist.
6. **New legal wording beyond `bvr-02`:** none was written. B3 and B4 list facts only.

**6.1 search (run 6 Dec 2026).** "Every consult is audio-recorded", "cannot disable" and "Groq may receive consult audio" across `docs/`, `frontend/app`, `frontend/lib`, `frontend/components` and `backend/src`. Hits that stay, with the reason:

- `frontend/lib/recording-audio-disclosure.ts`, `backend/src/constants/recording-attestation.ts`, `docs/Legal/shown/booking-and-recording.md`: the old texts. The disclosure shows only in `twilio` mode in the new code; the attestation is drafted (B1). Owner items.
- `backend/src/services/chart-ai/agreement.ts`, `notice.ts`, `docs/Legal/shown/clinical-ai-doctor-agreement.md`, `clinical-ai-patient-notice.md`: true of the deployed server; versioned; drafted (A1, A2). Owner item.
- `backend/src/utils/dm-copy.ts` (`BOOKING_AUDIO_RECORDING_DISCLOSURE`): not in the task's list. No production code sends it: only `locale-arm-manifest.ts` and three tests reference it. Dead copy; removing it is a code change with pinned tests, so it is left for a cleanup.
- The rec-v2 charter, `task-rec-08`, `task-rec-09`, `task-vnt-02`, the visit-narrative p3 plan: past decisions; the charter and README carry the dated replacement line.
- The browser-recording plans and task files, the drafts file, and `Legal/README.md`: they quote the old text to describe the change.

"transcript": 42 files in `docs/Reference`, `docs/Legal`, `docs/Work/Product plans` and `docs/Work/Business` were read. Updated where they describe consult audio transcripts as current or planned (the files above). Kept, with the reason:

- `DB_SCHEMA.md`, `RLS_POLICIES.md`: they document the `consultation_transcripts` table, which still exists with old test rows (BR-2 leaves them).
- Text-consult plans (`plan-00`, `t3`, `t4`, `f04`, `f06`, `t6`): a chat transcript of a text consult, not audio.
- `plan-f07-recording-replay-status.md`, `plan-f10-ai-clinical-assist-status.md`, video `t3`, `t4`, voice `t3`, `t4`, EHR `t1`, `t6`, `f01`: historical status and tier plans; their roadmap index (video, voice, EHR) carries the dated line.
- `plan-rx-fast-entry.md`, `receptionist-portal` roadmap: a successor pointer and a least-privilege rule; no claim that transcripts are made.
- `CODEX_MODEL_SELECTION.md`: a chat transcript, unrelated.
- `CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md` §5 rule 4 ("the transcript moment"): a general rule for a future scribe.

Product copy with "transcript", kept: `ConsultTimelinePane.tsx` chips ("Transcript", "Transcript still processing", "Transcript failed") show only when an old transcript row exists; its empty line "No recording, transcript, prescription, or snapshots" mentions transcripts but claims nothing. `TranscriptDownloadButton.tsx` and the visit-narrative amendment components are the old path; `bvr-06` hid their entry points. Changing these is frontend work, outside a docs task.

**6.2 links.** A script checked every relative link and anchor in the 37 changed docs: 351 links. Every link added by this task resolves, including the new anchors (`COMPLIANCE.md#consult-voice-recordings`, the two "Older recording tables" anchors). 13 links were already broken in those files and are not this task's: `LANGUAGE_POLICY.md` (2), `MANUAL_QA_CHECKLIST_DM_BOT.md` (6), the rec-v2 README (2, including the archival runbook path missing one `../`), the rec-v2 charter (1, a `.cursor` rule), the voice roadmap (2).

**Checks run**

- `backend/tests/unit/services/clinical-ai-gate.test.ts`: 11 pass (the suite that pins `CLINICAL_PROVIDER_TERMS`).
- Backend `tsc --noEmit`: clean.
- No other code or constant was changed.

**Residuals**

- **`consultation_recording_audit` has no row-level security in any migration** (`064`; no later migration enables it), although the migration calls it service-role-only. Whether the live database has it on was not checked. If it is off, the anon or a doctor key may read the recording ledger (ids, actions, roles, metadata; the reason field holds preset tokens since `rec-13`). Recorded in `RLS_POLICIES.md`. Needs a migration and a check; not a docs change. **Follow-up, 6 Dec 2026 (parent session):** migration `300_consultation_recording_audit_rls.sql` written, not applied. It turns RLS on with no policy; the server only uses the service role for this table, so the app is unaffected. A read with the public anon key returned 200 with a count of 0. That is inconclusive, because an empty table looks the same. The owner applies `300` and can confirm with `select relrowsecurity from pg_class where relname = 'consultation_recording_audit';`, which should be `true`. Also fixed: the stale `/book` clause on both `recordingMode` rows in CONTRACTS.md.
- **The server enforces the doctor attestation in `twilio` mode only** (`assertDoctorRecordingAttestation`); in `browser` mode only the consult launcher asks. For `bvr-20`.
- `CONTRACTS.md`'s stale "until `bvr-11` adds the `browser` wording" clause (owner approval needed to edit).
- The doctor-deletion conflict (COMPLIANCE §F vs BR-7) stays open for the lawyer.
- No browser check: docs only, and nothing shown to a user changed.

---

## 🔗 Related Tasks

- [`bvr-02`](../../p0-decide/Tasks/task-bvr-02-notice-and-attestation-wording.md) — the approved wording
- [`bvr-07`](../../p1-off/Tasks/task-bvr-07-phase-1-gate.md) — the status corrections already made
- [`bvr-20`](./task-bvr-20-close-gate.md) — checks this is done

---

**Last Updated:** 2026-12-06
