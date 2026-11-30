import { LegalShell } from "@/components/legal/LegalShell";
import Link from "next/link";

export const metadata = {
  title: "Privacy Policy",
  description: "Privacy Policy for Axolem",
};

export default function PrivacyPage() {
  return (
    <LegalShell activeHref="/privacy">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: 30 November 2026</p>

      <div className="mt-8 space-y-8 text-foreground/80">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">1. Who we are</h2>
          <p>
            Axolem is operated by <strong className="text-foreground">HALO AID
            PRIVATE LIMITED</strong> (CIN U62090PB2026PTC069487), Gali No. 10, Shiv
            Nagar, Batala, Gurdaspur - 143505, Punjab, India. You can reach us at{" "}
            <a
              href="mailto:founder@axolem.com"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              founder@axolem.com
            </a>
            .
          </p>
          <p>
            We provide software that healthcare practices use to organize their
            posts, book appointments, run consultations, and record clinical
            notes. This policy explains how information is handled when you
            interact with the service through Instagram, Facebook, WhatsApp, our
            booking pages, a consultation link, or a practice&apos;s front desk.
          </p>
          <p>
            <strong className="text-foreground">Your records belong to your
            practice.</strong> The doctor or clinic you booked with decides what is
            collected and how long it is kept. Axolem processes that information
            on their instructions, in order to provide the service. If you want your
            records changed or removed, your practice can action that directly, and
            you can also ask us using the routes in section 9.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            2. Information we collect
          </h2>
          <p>Information you give us when you book or message:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Name and contact details (phone, email)</li>
            <li>Age or date of birth, and a relative&apos;s name where a practice records one</li>
            <li>Reason for visit and appointment preferences</li>
            <li>Your Instagram or Facebook user ID, when you message a practice there</li>
            <li>Conversation history related to your enquiry or booking</li>
          </ul>
          <p>
            Health information created while your practice cares for you. This is
            sensitive personal data and we treat it accordingly:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Vital signs recorded at check-in</li>
            <li>Consultation notes written by your doctor</li>
            <li>Transcripts of voice or video consultations</li>
            <li>Recordings of video or voice consultations, where your practice uses them and you have consented</li>
            <li>Prescriptions and other clinical records your doctor issues</li>
          </ul>
          <p>
            We also keep payment metadata (gateway reference, amount, status) where
            a practice collects payment. We never receive or store your full card
            details — those go directly to the payment gateway.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            3. Doctors and clinics
          </h2>
          <p>
            When you sign up, we keep your name, email, phone, clinic details, and
            billing records.
          </p>
          <p>
            When you connect an Instagram or Facebook page, we receive the messages
            and comments people send to that page, and an access token so we can
            reply for you.
          </p>
          <p>
            When you connect your WhatsApp Business account through Meta, Meta
            gives us your WhatsApp account ID, phone number ID, display name,
            business ID, and an access token. We use these only to send your
            patients&apos; visit messages from your number, manage your message
            templates, and receive delivery updates and patient replies.
          </p>
          <p>
            We do not sell this data, use it for advertising, or share it beyond
            the providers in section 5. You can disconnect in Axolem or in Meta
            Business Settings. When you disconnect, we stop sending from your
            number and delete the access token.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            4. How we use your information
          </h2>
          <p>
            We use it to schedule and confirm appointments, send reminders, run the
            consultation, let your doctor record and retrieve your clinical notes,
            process payments where applicable, and provide support to your practice.
            We do not sell your data, and we do not use it for marketing without
            your consent.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            5. Who we share it with
          </h2>
          <p>
            Your information is shared with the healthcare practice you booked with,
            and with the service providers we use to run the product. Each is used
            only for the purpose listed:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <strong className="text-foreground">Hosting and database</strong> —
              Supabase, which stores your records
            </li>
            <li>
              <strong className="text-foreground">Website and servers</strong> —
              Render, which runs our website and backend
            </li>
            <li>
              <strong className="text-foreground">Calls and text messages</strong>{" "}
              — Twilio, which carries video and voice consultations, sends SMS, and
              stores any recording
            </li>
            <li>
              <strong className="text-foreground">Transcription</strong> — Deepgram
              and Groq, which convert consultation audio to text
            </li>
            <li>
              <strong className="text-foreground">AI assistant</strong> — OpenAI,
              which drafts summaries (see section 6)
            </li>
            <li>
              <strong className="text-foreground">Messaging</strong> — Meta, where
              you contact a practice through Instagram or Facebook
            </li>
            <li>
              <strong className="text-foreground">WhatsApp</strong> — Meta, for
              visit updates and your prescription, only when you opt in. We act
              only on STOP, START, and Confirm. Other messages to that number are
              not read. Reply STOP to stop them.
            </li>
            <li>
              <strong className="text-foreground">Payments</strong> — Razorpay and
              PayPal, which process the transaction
            </li>
            <li>
              <strong className="text-foreground">Email</strong> — Resend, which
              delivers confirmations and notifications
            </li>
          </ul>
          <p>
            We may also disclose information where the law requires it. Beyond that,
            we do not share your records with anyone else.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            6. AI and your data
          </h2>
          <p>
            Where an assistant drafts a summary, or clinical AI writes what the
            doctor said into a visit note, the request goes to a third-party
            model. Before it leaves our systems, names, phone numbers, and
            emails the mask recognises are hidden.
          </p>
          <p>
            We do not use your data to train our own models, and we do not sell
            it. OpenAI&apos;s API is not used to train models by default. Zero
            data retention is not confirmed. Abuse logs may be kept.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            7. Where your data is stored
          </h2>
          <p>
            Your data is encrypted in transit and at rest. Some of the service
            providers listed in section 5 process or store data outside India in
            order to deliver their part of the service — video consultations are one
            example. If you want to know where a specific category of your data is
            held, ask us at{" "}
            <a
              href="mailto:founder@axolem.com"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              founder@axolem.com
            </a>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">8. Retention</h2>
          <p>
            We keep information for as long as your practice needs it to care for you
            and to meet their record-keeping and tax obligations, then delete or
            anonymise it. Clinical records are kept longer than booking and
            conversation data, because your doctor is required to retain them.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            9. Your rights and data deletion
          </h2>
          <p>
            You can ask to access, correct, or delete your personal data, and you can
            withdraw consent you previously gave. To request deletion:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              Use our{" "}
              <Link
                href="/data-deletion"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Data Deletion Request
              </Link>{" "}
              page, or
            </li>
            <li>
              Email{" "}
              <a
                href="mailto:founder@axolem.com"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                founder@axolem.com
              </a>
              , or
            </li>
            <li>Ask the healthcare practice you booked with</li>
          </ul>
          <p>
            Deletion requests are processed within 30 days, after a 7-day grace
            window in which you can cancel the request. Note that the clinical parts
            of your medical record are retained under your doctor&apos;s
            record-keeping obligations — see the{" "}
            <Link
              href="/data-deletion"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              deletion page
            </Link>{" "}
            for exactly what is removed and what is kept. You can also remove the app
            from your Facebook or Instagram settings to trigger a deletion request.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">10. Security</h2>
          <p>
            We use encryption, access controls, database-level separation between
            practices, and audit logging to protect your data. Our practices are
            designed to align with the Digital Personal Data Protection Act, 2023.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">11. Children</h2>
          <p>
            A patient under 18 should be booked by a parent or guardian, who
            gives consent for them. The practice can record the guardian&apos;s
            name and relation. The practice uses a child&apos;s data only to
            provide care. We do not use children&apos;s data for tracking,
            behavioural monitoring, or advertising.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            12. Grievances and contact
          </h2>
          <p>
            If you have a privacy question or complaint, write to our Grievance
            Officer, Abhishek Sahil, at{" "}
            <a
              href="mailto:founder@axolem.com"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              founder@axolem.com
            </a>
            . We will acknowledge your complaint and respond within 30 days.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            13. Changes to this policy
          </h2>
          <p>
            We may update this policy as the product changes. The date at the top
            shows when it was last revised.
          </p>
        </section>
      </div>
    </LegalShell>
  );
}
