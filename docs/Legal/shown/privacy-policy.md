# Privacy Policy

> **Pending, 6 Dec 2026 (`bvr-19`):** drafts wait for the owner: deletions for the Phase 1 deploy (transcription and Twilio recording off), and what launch must say about kept consult voice (owner to write). Not applied; the page source is unchanged. See [bvr-19 drafts](../../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) §A4 and §B3.

Matches the page source on 30 Nov 2026. The page says last updated 30 November 2026. It goes live on the next deploy of `main`.

- Who sees it: anyone at `/privacy`
- App source: `frontend/app/privacy/page.tsx`

Section 6 matches the clinical patient notice. We do not train on the data. Zero data retention is not confirmed. Abuse logs may be kept.

Changed on 30 Nov 2026 for Meta's Tech Provider review: a new section 3 for doctors and clinics, a vendor list that matches the code (Groq and Render added, Anthropic removed, Twilio SMS named), a WhatsApp line that covers the prescription and replies, a named Grievance Officer, a children's section (section 11, owner's choice), and the contact email `founder@axolem.com`. Sections after 2 moved down by one.

Section 3 promises that a clinic can disconnect WhatsApp in Axolem and that the access token is deleted when it does. The clinic-connection build has to do both.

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
- Transcripts of voice or video consultations
- Recordings of video or voice consultations, where your practice uses them and you have consented
- Prescriptions and other clinical records your doctor issues

We also keep payment metadata (gateway reference, amount, status) where a practice collects payment. We never receive or store your full card details — those go directly to the payment gateway.

## 3. Doctors and clinics

When you sign up, we keep your name, email, phone, clinic details, and billing records.

When you connect an Instagram or Facebook page, we receive the messages and comments people send to that page, and an access token so we can reply for you.

When you connect your WhatsApp Business account through Meta, Meta gives us your WhatsApp account ID, phone number ID, display name, business ID, and an access token. We use these only to send your patients' visit messages from your number, manage your message templates, and receive delivery updates and patient replies.

We do not sell this data, use it for advertising, or share it beyond the providers in section 5. You can disconnect in Axolem or in Meta Business Settings. When you disconnect, we stop sending from your number and delete the access token.

## 4. How we use your information

We use it to schedule and confirm appointments, send reminders, run the consultation, let your doctor record and retrieve your clinical notes, process payments where applicable, and provide support to your practice. We do not sell your data, and we do not use it for marketing without your consent.

## 5. Who we share it with

Your information is shared with the healthcare practice you booked with, and with the service providers we use to run the product. Each is used only for the purpose listed:

- Hosting and database — Supabase, which stores your records
- Website and servers — Render, which runs our website and backend
- Calls and text messages — Twilio, which carries video and voice consultations, sends SMS, and stores any recording
- Transcription — Deepgram and Groq, which convert consultation audio to text
- AI assistant — OpenAI, which drafts summaries (see section 6)
- Messaging — Meta, where you contact a practice through Instagram or Facebook
- WhatsApp — Meta, for visit updates and your prescription, only when you opt in. We act only on STOP, START, and Confirm. Other messages to that number are not read. Reply STOP to stop them.
- Payments — Razorpay and PayPal, which process the transaction
- Email — Resend, which delivers confirmations and notifications

We may also disclose information where the law requires it. Beyond that, we do not share your records with anyone else.

## 6. AI and your data

Where an assistant drafts a summary, or clinical AI writes what the doctor said into a visit note, the request goes to a third-party model. Before it leaves our systems, names, phone numbers, and emails the mask recognises are hidden.

We do not use your data to train our own models, and we do not sell it. OpenAI’s API is not used to train models by default. Zero data retention is not confirmed. Abuse logs may be kept.

## 7. Where your data is stored

Your data is encrypted in transit and at rest. Some of the service providers listed in section 5 process or store data outside India in order to deliver their part of the service — video consultations are one example. If you want to know where a specific category of your data is held, ask us at founder@axolem.com.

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
