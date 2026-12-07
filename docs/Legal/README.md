# Legal shelf

Saved 28 Nov 2026. This folder is the place you open when you want to see what the app promises, and the rules behind those promises.

## How a change works

Each file names the source the app actually shows. Editing only this folder does not change the live page. When you want a sentence changed, say which line, or edit it here and ask for the source to be updated. A changed agreement or notice gets a new version date, and people who already agreed are asked again.

A lawyer has not reviewed this folder.

## What people see

| What | Who sees it | Your approval | File |
|---|---|---|---|
| Clinical AI agreement | Doctor, before clinical AI | Approved by you, 28 Nov 2026. Version `2026-11-26` | [shown/clinical-ai-doctor-agreement.md](./shown/clinical-ai-doctor-agreement.md) |
| Clinical AI notice | Patient, English and Hindi | Approved by you, 28 Nov 2026. Version `2026-11-26` | [shown/clinical-ai-patient-notice.md](./shown/clinical-ai-patient-notice.md) |
| AxoAid agreement | Doctor, before the social assistant | Name updated 29 Nov 2026. Version `2026-11-29` | [shown/halo-sense-agreement.md](./shown/halo-sense-agreement.md) |
| Terms of Service | Everyone, `/terms` | On the site. Last updated October 2026 | [shown/terms-of-service.md](./shown/terms-of-service.md) |
| Privacy Policy | Everyone, `/privacy` | Updated 30 Nov 2026 for Meta Tech Provider review, ships on next deploy. Same AI retention sentence as the clinical notice | [shown/privacy-policy.md](./shown/privacy-policy.md) |
| Data deletion | Everyone, `/data-deletion` | On the site | [shown/data-deletion.md](./shown/data-deletion.md) |
| Booking consent, audio disclosure, video consent, recording attestation | Patient or doctor, in the product | Mixed. Recording attestation is still a draft. *6 Dec 2026:* the consult voice texts (booking notice, waiting-room question, guest notice, English and Hindi, version `2026-12-06`) are built behind `RECORDING_MODE=browser`, which is off; not shown to anyone yet. Launch drafts: [bvr-19 drafts](../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) | [shown/booking-and-recording.md](./shown/booking-and-recording.md) |

## The rules behind the words

These are the standing documents. This shelf does not replace them.

| Rule | What it decides |
|---|---|
| [Clinical AI and medical devices](../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) | From 26 Nov 2026, what clinical AI we may build, ship, and claim. No unlicensed decision support. |
| [Launch law](../Reference/business/REGULATORY_AND_LAUNCH_STRATEGY.md) | DPDP, telemedicine, ABDM, and the wider launch map. |
| [Compliance](../Reference/engineering/compliance/COMPLIANCE.md) | How code handles patient data, consent, logs, and audit. |
| [Pilot agreement](../Reference/business/PILOT_AGREEMENT.md) | The one-page paper for a founding doctor. A lawyer has not signed it. Do not send it as finished. |
| [Clinical providers](../Reference/engineering/compliance/SUBPROCESSORS.md) | OpenAI, Groq, and browser speech for clinical data. Zero retention is not confirmed. |
| [Company and Meta](../Reference/business/INDIA_COMPANY_REGISTRATION_AND_META_VERIFICATION.md) | Company setup and Meta verification. |

## Still open

- A lawyer has not reviewed the clinical agreement, the patient notice, or the pilot paper.
- OpenAI zero data retention and Groq terms have no grant date.
- The doctor recording attestation version is `DRAFT-REC-D2-UNAPPROVED`.
- *6 Dec 2026 (browser recording, `bvr-19`):* the eight attestation clauses approved in `bvr-02` wait for the owner's final read and a version string; the constant still holds the six old clauses.
- *6 Dec 2026:* the clinical AI agreement and patient notice still say "Groq may receive consult audio for a transcript". That stays true of the deployed server until the Phase 1 deploy turns transcription off. Removing it changes both texts, so each needs a new version date, and every doctor and patient who agreed at `2026-11-26` is asked again. Owner decision. Ready drafts, with the privacy policy and data deletion changes: [bvr-19 drafts](../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md).
