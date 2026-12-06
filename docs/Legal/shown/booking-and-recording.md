# Booking, recording, and video

> **6 Dec 2026 (`bvr-19`):** in code, not yet deployed, the audio disclosure below shows only when `RECORDING_MODE=twilio`, and the attestation is not asked while recording is `off` (the default). The consult voice texts and the eight-clause attestation are drafts for launch, not shown. See [bvr-19 drafts](../../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) §A5, §B1 and §B2.

Copied on 28 Nov 2026 from the screens a patient or a doctor sees. Status is on each block.

## Booking consent

Shown on `/book` before the booking continues. Source: `frontend/app/book/page.tsx`.

On a clinic page:

I agree that this clinic may store my name, age, sex, phone number, and reason for visit to complete this booking.

On the other booking page:

I agree that this clinic may store my name, phone number, and reason for visit to complete this booking.

Both link to the privacy notice.

Scheduled visits also ask:

I understand this booking is for a scheduled visit, not emergency care, and I agree to the Terms of Service.

Payment line on the same page:

If you pay online, the money goes to this clinic — not Halo Aid. Doctor cancellations, emergencies, and platform failures are refunded in full. A missed visit is not refunded.

## Audio recording disclosure

Shown on the booking page. It is a disclosure. There is no checkbox and no opt-out. Source: `frontend/lib/recording-audio-disclosure.ts`. The file says the wording is pending counsel sign-off.

Every consult is audio-recorded as part of the medical record. You have the same access as the clinic, self-serve for 90 days. When the clinic replays a recording, that access is logged and you are notified.

## Video save consent

Shown to the patient during a video visit. Source: `frontend/components/consultation/video-consent-copy.ts`. The file says the founder owns the final words.

- Your doctor can already see you. This choice is only about whether we save the video.
- If you say yes, we start saving now, for up to 2 minutes. Your doctor can add 2 more minutes once.
- You can pause or stop saving at any moment. Pause is temporary — you can resume without being asked again. Stop ends saving and turns your camera off until you turn it back on.
- If you say no, the video is not saved. The visit goes on. Your doctor can still see you, just like now.

## Doctor recording attestation

Shown to the doctor before go-live. Source: `backend/src/constants/recording-attestation.ts`.

Version: `DRAFT-REC-D2-UNAPPROVED`. The file says this draft must not ship to production. One accept covers all six lines.

1. Every voice and video consult is audio-recorded. You cannot disable this.
2. You cannot delete a recording. Deletion is policy-driven and automatic.
3. The patient has the same access you do, self-serve for 90 days.
4. Your replays are logged and the patient is notified.
5. Streaming only. No download, no re-recording, no sharing outside the platform.
6. Video capture requires explicit patient consent, every single time.
