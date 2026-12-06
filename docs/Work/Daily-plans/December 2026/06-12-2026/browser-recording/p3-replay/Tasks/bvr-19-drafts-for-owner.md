# bvr-19 drafts for the owner — NOT APPLIED

> **Status:** drafts only, written 6 Dec 2026 by [`bvr-19`](./task-bvr-19-legal-and-reference-docs.md). Nothing in this file is live, and nothing here changes what any patient or doctor sees.
> **Why they wait:** the committed, deployed server still records consults at Twilio and transcribes by default. The code that turns that off (`bvr-04`, `bvr-05`) is built but not committed or deployed. So the shown texts are still accurate for production today. Part A becomes true on the Phase 1 deploy. Part B becomes true at launch, when `RECORDING_MODE=browser` is turned on for real doctors after `bvr-20`.
> **Rules followed:** only deletions of sentences that stop being true, and text the owner already approved in [`bvr-02`](../../p0-decide/Tasks/task-bvr-02-notice-and-attestation-wording.md) (held in the [product plan](../../../../../../Product%20plans/browser-recording/v1.md), "Wording"). Where new legal wording is needed, this file says what must be said and marks it **OWNER TO WRITE**. A lawyer has not reviewed any of it ([Legal shelf](../../../../../../../Legal/README.md), L9).

---

## Part A — apply with the Phase 1 deploy (recording and transcription off)

Apply in the same deploy as `bvr-04` and `bvr-05`, after `bvr-07` 0.1 confirms no server sets `VOICE_TRANSCRIPTION_ENABLED` to `true` or `1`.

### A1. Clinical AI doctor agreement — `backend/src/services/chart-ai/agreement.ts`

Point 2 today:

> Groq may receive consult audio for a transcript. The browser speech service may receive dictation audio. Zero data retention is not confirmed for any of these.

Draft (the first sentence removed, the rest unchanged):

> The browser speech service may receive dictation audio. Zero data retention is not confirmed for any of these.

- `CLINICAL_AI_AGREEMENT_VERSION`: `2026-11-26` → the deploy date (**owner decision**). The file itself says "Change the version if the sentences change", and Legal README L7 says the same.
- **Who is asked again:** every doctor whose clinical AI agreement is at `2026-11-26`, which is every doctor who has agreed so far. `agreementInForce` requires the exact version, so the AxoAid agent in the record asks each of them to agree again before their next clinical AI use.
- Mirror the change in `docs/Legal/shown/clinical-ai-doctor-agreement.md` (point 2 and the version line).

### A2. Clinical AI patient notice — `backend/src/services/chart-ai/notice.ts`, item `who`

Today:

- English: OpenAI receives those words for that request. Groq may receive consult audio for a transcript. The browser’s speech service may receive dictation audio.
- Hindi: वे शब्द उस अनुरोध के लिए OpenAI को जाते हैं। कंसल्ट की आवाज़ Groq को जा सकती है। डिक्टेशन की आवाज़ ब्राउज़र की स्पीच सेवा को जा सकती है।

Draft (the Groq sentence removed in both languages, the rest unchanged):

- English: OpenAI receives those words for that request. The browser’s speech service may receive dictation audio.
- Hindi: वे शब्द उस अनुरोध के लिए OpenAI को जाते हैं। डिक्टेशन की आवाज़ ब्राउज़र की स्पीच सेवा को जा सकती है।

- `CLINICAL_AI_NOTICE_VERSION`: `2026-11-26` → the deploy date (**owner decision**).
- **Who is asked again:** every patient whose clinical AI consent row is at `2026-11-26`. `consentStatus` reads them as `stale`, so they see the notice again at their next visit join, link or QR. Chart parsing still runs while consent is missing or stale (agreement point 5), so no visit is blocked.
- Mirror the change in `docs/Legal/shown/clinical-ai-patient-notice.md` (the "Who receives it" lines and the version line).
- The privacy policy says section 6 matches this notice. Section 6 does not mention consult audio, so it needs no change for A2.

### A3. Clinical provider terms — applied by `bvr-19`

`provider-terms.ts` (Groq `usedFor`) and `SUBPROCESSORS.md` now say "Consult transcripts. Switched off; no consult audio is sent." This table has no version and nobody accepts it. It ships with the same deploy, so it is true when it is shown.

### A4. Privacy policy — `frontend/app/privacy/page.tsx` and `docs/Legal/shown/privacy-policy.md`

Published for Meta's review on 30 Nov 2026. **The owner decides when to change it.** Deletions only:

- **§2, health information:** delete "Transcripts of voice or video consultations". *Owner decision:* the old test transcripts are still in the database (BR-2 leaves them), so you may prefer to keep this line until they are deleted.
- **§2, the recording line** ("Recordings of video or voice consultations, where your practice uses them and you have consented"): after Phase 1 nothing new is recorded. Keep it until Part B rewrites it, or delete it now and add Part B's line at launch. **Owner decision.**
- **§5, Twilio:** "which carries video and voice consultations, sends SMS, and stores any recording" → "which carries video and voice consultations and sends SMS". (Old test recordings are deleted by the owner in `bvr-07` §2.5; until then Twilio still stores them.)
- **§5, Transcription:** delete the whole line "Transcription — Deepgram and Groq, which convert consultation audio to text".
- Change "last updated" on the page and the date in the reading copy.

### A5. Booking, recording and video — `docs/Legal/shown/booking-and-recording.md`

A reading copy only; `bvr-07` §3.3 owns it after the walk. Facts to record, true of the Phase 1 code:

- The audio recording disclosure ("Every consult is audio-recorded…") shows on `/book` only when `RECORDING_MODE=twilio`. With `off` there is no recording line.
- The doctor is not asked for the recording attestation while recording is `off`.
- The video save consent is not reached: every save-video action refuses with `RECORDING_OFF`.

---

## Part B — apply at launch (`RECORDING_MODE=browser` for real doctors)

Only after the `bvr-20` close gate, the owner's final read of the wording (`bvr-02` 1.1, 1.4, 2.1), a version string (`bvr-02` 2.2), and the lawyer's answer to `bvr-01` questions 1, 3 and 4 (BR-15).

### B1. Doctor recording attestation — `backend/src/constants/recording-attestation.ts`

Draft: replace the six clauses with the eight approved in `bvr-02` (verbatim from the product plan), in this order:

1. Voice is captured in your browser during voice and video consults, only when the patient has agreed. No video is saved.
2. At the end you choose whether to keep it. If you do not, it is deleted within 24 hours.
3. You can change your choice for 24 hours. After that you cannot delete a kept recording. It is deleted automatically when the record retention period ends.
4. The patient can listen to a kept recording for 90 days, and after that on request.
5. Your replays are logged and the patient is notified.
6. Play only. No download, no re-recording, no sharing outside the platform.
7. Recording depends on your browser staying open. If the tab closes or the device sleeps, part of the consult may not be captured.
8. If anyone else is in the room, tell them the voice may be saved.

- `RECORDING_ATTESTATION_POLICY_VERSION`: `DRAFT-REC-D2-UNAPPROVED` → **the owner's string** (`bvr-02` 2.2). It must not reuse `DRAFT-REC-D2-UNAPPROVED` or the retired patient consent `v1.0`.
- The header comment: replace "six clauses", "REC-D2 / rec-12" and "must not ship to production" with the `bvr-02` approval line and date.
- **Who is asked again:** every doctor, once, before their first consult with recording on, including any doctor who accepted the draft `DRAFT-REC-D2-UNAPPROVED` (acceptance is per version). The consult launcher asks whenever `recordingMode` is not `off` and the current version is not accepted.
- **Check before launch (code, not wording):** the server only enforces the attestation in `twilio` mode (`assertDoctorRecordingAttestation` returns early otherwise). In `browser` mode only the launcher asks. Decide whether the server should enforce it in `browser` mode too. Raised for `bvr-20`.
- **Tests to re-run** when this is applied: the doctor recording attestation suites, the `consult-voice` suites (the capture record stores the attestation version in force), and backend `tsc`.
- Mirror it in `docs/Legal/shown/booking-and-recording.md` ("Doctor recording attestation": eight lines, the new version, "one accept covers all eight").

### B2. Patient texts — already in code, behind `browser` mode

`frontend/lib/voice-capture/copy.ts` holds the booking notice, the waiting-room question and the guest notice in English and Hindi, version `2026-12-06` (server `CONSULT_VOICE_NOTICE_VERSION`, the same date). On 6 Dec 2026 `bvr-19` compared every string with the product plan's "Wording": all fourteen match exactly. Nothing to apply until the owner's final read changes a word; then both version constants move to the new date, and every patient is asked again at their next consult, which happens anyway because the question is per consult.

At launch, add to `docs/Legal/shown/booking-and-recording.md`:

- **Consult voice: booking notice.** Shown on `/book` when recording is `browser`. A notice, no tick box. Source: `frontend/lib/voice-capture/copy.ts` (`VOICE_BOOKING_NOTICE`). The English and Hindi from the product plan.
- **Consult voice: waiting-room question.** Shown to the patient before each consult. Yes or No; for a child, a parent or guardian answers. Source: `VOICE_QUESTION`. Version `2026-12-06`. The English and Hindi from the product plan.
- **Consult voice: guest notice.** Shown on the invite join page. Joining is the guest's yes. Source: `VOICE_GUEST_NOTICE`.
- Mark "Audio recording disclosure" and "Video save consent" as not shown.

### B3. Privacy policy at launch — **OWNER TO WRITE**

What it has to say, as facts; the words are the owner's (or a lawyer's):

- §2: the voice of a consultation is saved only when the patient said yes before the consult and the doctor chose to keep it. No video is saved. No transcript is made.
- §5: our database host (Supabase) also stores kept consult voice. Twilio records nothing.
- §7: where the files are stored. The Supabase region is still to be looked up (`bvr-01` 2.6, owner decision 5); if it is not India, owner decision 5 says to say so here.
- §8: not-kept voice is deleted within 24 hours; kept voice is part of the record until retention ends (3 years for an adult, until 21 for a child — lawyer to confirm); the patient can listen for 90 days.
- §9: a patient can ask for a kept recording to be erased, through the Grievance Officer; it is erased unless the doctor has a complaint or a legal claim.

### B4. Data deletion page at launch — **OWNER TO WRITE**

`frontend/app/data-deletion/page.tsx`. Facts that change at launch:

- Today it says "consultation notes and transcripts" are retained after account deletion. At launch, kept consult voice is not simply retained: account deletion raises an erasure request for each recording, and the Grievance Officer erases it unless the doctor has a complaint or a legal claim (`bvr-18`). Notes and prescriptions stay.
- How to ask for one recording to be erased without deleting the account: write to the Grievance Officer (`founder@axolem.com`), with the clinic and the consult date.
- "Transcripts": no new ones exist; the owner decides whether to keep the word while old test transcripts exist.

### B5. AxoAid app help — `backend/src/services/liora/guide/guide.ts`

`bvr-11`, `bvr-12`, `bvr-13` and `bvr-17` deferred their guide changes here. Today the guide is right: it says recordings and notes from a recording are not offered, and recording is off for every real doctor, so it must not describe controls they cannot see. **Apply these when recording is turned on for real doctors**, in the same change (AI_AGENT_RULES, doc drift guard). The labels are taken from the code on 6 Dec 2026.

`'/dashboard/recording-attestation'`:

- about: "This page is the recording attestation. The doctor accepts it once before voice recording is offered. Voice is saved only when the patient says yes, and kept only when the doctor ticks keep at the end of the consult."
- reach: "From the consult launcher, when the attestation is needed. It is not in the sidebar."
- offered: `true`
- note: "Transcripts and notes written from a recording are not offered."

`'/dashboard/consult/:sessionId'`:

- about: "Consult is one live visit. AxoAid does not open during a single consult. When the patient allowed it, a mark shows while voice is being saved, with Pause. When the call ends, the doctor can tick Keep the voice recording of this consult. It starts unticked and can be changed for 24 hours after the call ends. A recording that is not kept is deleted. A kept recording cannot be deleted."
- settings: `{ label: 'Keep the voice recording of this consult', changes: 'Keeps the voice as part of the patient's record. Unticked means it is deleted 24 hours after the call ends.' }`

`'/dashboard/patients-v2/:id'` (append to `about`): "The consult timeline shows whether each consult's voice was kept."

The player sits in the ended consult's card and its recordings panel. If the guide gains an entry for it: "A kept recording plays there. Play only, with no download. Each play is logged and the patient is told."

Run `guide.test.ts` and backend `tsc` when applying; the guide slice has a 6,000-character limit.

### B6. Legal shelf — `docs/Legal/README.md`

At launch: the recording row becomes "Consult voice: booking notice, waiting-room question, guest notice (patient, English and Hindi, version `2026-12-06`) and recording attestation (doctor, version `<owner's string>`)". Remove the attestation draft line from "Still open" once the version is set.

---

## Owner decisions, in one list

1. **A1 and A2 version bumps** (clinical AI agreement and patient notice), and whether to ship them with the Phase 1 deploy. Who is asked again: every doctor who agreed at `2026-11-26`; every patient whose consent is at `2026-11-26`.
2. **The privacy policy** (A4 now, B3 at launch): when, given Meta's review, and the new wording at launch.
3. **The data deletion page** (B4): the new wording at launch.
4. **The attestation version string** and the final read (`bvr-02` 2.1, 2.2), then B1.
5. **Whether the server enforces the attestation in `browser` mode** (B1, a code question for `bvr-20`).
6. **Whether "transcripts" stays in §2 and on the deletion page** while old test transcripts exist.
