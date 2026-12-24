# Privacy Policy

Matches the page source on 24 Dec 2026, version `2026-12-24`. Built, not live yet. The site shows version `2026-12-23` until the next deploy of `main`.

> **Before it goes live:** in Render, Backend, Environment, `VOICE_TRANSCRIPTION_ENABLED`, `RECORDING_MODE` and `OPENAI_LAB_VISION_ENABLED` must be missing, or `false` (`off` for the second). If one is on, this wording is wrong. *Checked 23 Dec 2026: all three are missing, so off.* If consult voice recording is ever launched, sections 2 and 5 change again: see the [bvr-19 drafts](../../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) §B3.

- Who sees it: anyone at `/privacy`. Doctors agree to it at sign-up, and once for each new version
- App source: `frontend/app/privacy/page.tsx`

Section 6 matches the clinical patient notice on training and retention. We do not train on the data. Zero data retention is not confirmed. Abuse logs may be kept.

Changed on 23 Dec 2026: no new recordings, one Axolem WhatsApp number, the transcription companies removed, voice dictation, what the AI does and hides, and where records are stored. The table with the reason for each is in [draft 3, section 6](../drafts/3-sign-up-tick.md).

Changed on 30 Nov 2026 for Meta's Tech Provider review: a new section 3 for doctors and clinics, Render added and Anthropic removed, a WhatsApp line that covers the prescription and replies, a named Grievance Officer, a children's section (section 11, owner's choice), and the contact email `founder@axolem.com`. Sections after 2 moved down by one.

## 1. Who we are

Axolem is operated by HALO AID PRIVATE LIMITED (CIN U62090PB2026PTC069487), Gali No. 10, Shiv Nagar, Batala, Gurdaspur - 143505, Punjab, India. You can reach us at founder@axolem.com.

We provide software that healthcare practices use to organize their posts, book appointments, run consultations, and record clinical notes. This policy explains how information is handled when you interact with the service through Instagram, Facebook, WhatsApp, our booking pages, a consultation link, or a practice's front desk.

Your records belong to your practice. The doctor or clinic you booked with decides what is collected and how long it is kept. Axolem processes that information on their instructions, in order to provide the service. If you want your records changed or removed, your practice can action that directly, and you can also ask us using the routes in section 9.

## 2. Information we collect

Information you give us when you book or message:

- Name and contact details (phone, email)
- Age or date of birth, and a relative's name where a practice records one
- Reason for visit and appointment preferences
- Your Instagram or Facebook user ID, when you message a practice there
- Conversation history related to your enquiry or booking

Health information created while your practice cares for you. This is sensitive personal data and we treat it accordingly:

- Vital signs recorded at check-in
- Consultation notes written by your doctor
- Recordings or transcripts of earlier consultations, if yours had one. New consultations are not recorded.
- Prescriptions and other clinical records your doctor issues

We also keep payment metadata (gateway reference, amount, status) where a practice collects payment. We never receive or store your full card details — those go directly to the payment gateway.

## 3. Doctors and clinics

When you sign up, we keep your name, email, phone, clinic details, and billing records.

When you connect an Instagram or Facebook page, we receive the messages and comments people send to that page, and an access token so we can reply for you.

If you use Social, we also read your own Instagram page: your bio, your link, and your recent posts with their captions and dates. We use this to show you what to improve, and we do not save it. We do save your page's numbers, such as views and followers.

WhatsApp visit messages go out from one Axolem number, with your clinic's name in each message. You do not connect your own WhatsApp account.

We do not sell this data, use it for advertising, or share it beyond the providers in section 5. You can disconnect your Instagram or Facebook page in Axolem or in your Meta settings. When you disconnect it in Axolem, we delete the access token.

## 4. How we use your information

We use it to schedule and confirm appointments, send reminders, run the consultation, let your doctor record and retrieve your clinical notes, process payments where applicable, and provide support to your practice. We do not sell your data, and we do not use it for marketing without your consent.

## 5. Who we share it with

Your information is shared with the healthcare practice you booked with, and with the service providers we use to run the product. Each is used only for the purpose listed:

- Hosting and database — Supabase, which stores your records
- Website and servers — Render, which runs our website and backend
- Calls and text messages — Twilio, which carries video and voice consultations and sends SMS. It may still hold recordings of earlier consultations.
- AI assistant — OpenAI, which helps write visit notes and answer chat messages (see section 6)
- Messaging — Meta, where you contact a practice through Instagram or Facebook
- WhatsApp — Meta, for visit updates and your prescription, only when you opt in. We act only on STOP, START, and Confirm. Other messages to that number are not read. Reply STOP to stop them.
- Payments — Razorpay and PayPal, which process the transaction
- Email — Resend, which delivers confirmations and notifications

If you or your doctor dictates by voice, the browser's own speech service (for example Google's in Chrome) turns the voice into text.

We may also disclose information where the law requires it. Beyond that, we do not share your records with anyone else.

## 6. AI and your data

Where an assistant drafts a summary, or clinical AI writes what the doctor said into a visit note, the request goes to a third-party model. An assistant that answers a chat message works the same way.

In visit notes, the names, phone numbers, and emails our filter recognises are hidden before anything is sent. In Instagram and Facebook chats, phone numbers and emails are hidden, but a name you type may not be.

We do not use your data to train our own models, and we do not sell it. OpenAI’s API is not used to train models by default. Zero data retention is not confirmed. Abuse logs may be kept.

## 7. Where your data is stored

Your data is encrypted in transit and at rest. Your records are stored in South Korea, and our website and app servers are in the United States. Other providers listed in section 5 may also handle data outside India. If you want to know where a specific category of your data is held, ask us at founder@axolem.com.

## 8. Retention

We keep information for as long as your practice needs it to care for you and to meet their record-keeping and tax obligations, then delete or anonymise it. Clinical records are kept longer than booking and conversation data, because your doctor is required to retain them.

## 9. Your rights and data deletion

You can ask to access, correct, or delete your personal data, and you can withdraw consent you previously gave. To request deletion:

- Use our Data Deletion Request page, or
- Email founder@axolem.com, or
- Ask the healthcare practice you booked with

Deletion requests are processed within 30 days, after a 7-day grace window in which you can cancel the request. Note that the clinical parts of your medical record are retained under your doctor's record-keeping obligations — see the deletion page for exactly what is removed and what is kept. You can also remove the app from your Facebook or Instagram settings to trigger a deletion request.

## 10. Security

We use encryption, access controls, database-level separation between practices, and audit logging to protect your data. Our practices are designed to align with the Digital Personal Data Protection Act, 2023.

## 11. Children

A patient under 18 should be booked by a parent or guardian, who gives consent for them. The practice can record the guardian's name and relation. The practice uses a child's data only to provide care. We do not use children's data for tracking, behavioural monitoring, or advertising.

## 12. Grievances and contact

If you have a privacy question or complaint, write to our Grievance Officer, Abhishek Sahil, at founder@axolem.com. We will acknowledge your complaint and respond within 30 days.

## 13. Changes to this policy

We may update this policy as the product changes. The date at the top shows when it was last revised.
