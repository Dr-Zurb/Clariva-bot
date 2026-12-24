# Compliance & Governance Guide

**Source of Truth:** This document governs compliance posture, data handling, and security requirements for Clariva. `STANDARDS.md` governs code quality and patterns. If conflicts exist, `STANDARDS.md` remains the code source of truth, but `COMPLIANCE.md` defines system constraints that code must satisfy. Response-contract rules live in [STANDARDS.md](../development/STANDARDS.md) → "Canonical Contracts".

---

**Product Scope:** Clariva is digital infrastructure for doctors operating on social media. MVP focuses on administrative workflows (appointment booking, patient intake via DMs). Future evolution includes deeper clinical workflows and EHR-like capabilities. We are global-first from day 1.

---

## ⚠️ Compliance Overrules Features

**CRITICAL RULE FOR AI AGENTS:**

**If a feature conflicts with compliance requirements:**
- **Compliance wins** - Feature must be redesigned or dropped
- **AI agents MUST refuse** non-compliant implementations
- **Inform the user** why the feature conflicts with compliance
- **Suggest compliant alternatives** when possible

**Examples:**
- User requests: "Log all request bodies for debugging"
  - **AI MUST refuse:** "Cannot log request bodies for healthcare routes per COMPLIANCE.md (PII protection)"
  - **AI MUST suggest:** "Log only IDs and metadata instead"

- User requests: "Skip validation for admin users"
  - **AI MUST refuse:** "Cannot skip validation per STANDARDS.md and COMPLIANCE.md"
  - **AI MUST suggest:** "Use role-based validation rules instead"

**AI agents MUST prioritize compliance over user convenience or feature requests.**

---

## 🌍 Global Privacy Baseline (Applies Everywhere)

**This baseline applies globally (US, EU, Japan, Middle East, etc.). Jurisdiction-specific requirements (HIPAA, GDPR) are addenda to this baseline.**

### Data Principles

**Data Minimization:**
- Store only what is required for the stated purpose
- Do not collect data "just in case"
- Remove data when no longer needed

**Purpose Limitation:**
- Use data only for the stated purpose
- Do not repurpose data without explicit consent
- Document data usage purposes

**Least Privilege Access:**
- Enforced via RLS (Row-Level Security)
- Users can only access data they need
- Admin access is time-limited and audited

**Full Audit Trail:**
- All sensitive data access must be logged
- Audit logs are immutable and retained per retention policy
- Audit logs include: who, what, when, why (if applicable)

### Retention (Default)

**Appointments:**
- Configurable retention period
- Default: 7 years (medical/legal requirement)
- Can be extended per jurisdiction requirements

**Audit Logs:**
- Immutable (append-only)
- Minimum retention: 6 years
- Maximum retention: 7 years (or per jurisdiction)

**Webhook Metadata:**
- Processed webhooks: 30 days
- Failed webhooks: 90 days
- **Never store webhook payloads** (may contain PHI)

### Deletion

**User-Initiated Deletion:**
- Removes identifiable data (patient names, phones, etc.)
- Audit logs remain but are anonymized (user_id → null, but action preserved)
- Medical/legal retention overrides deletion (appointments retained per retention policy)

**Anonymization:**
- When data is deleted, replace identifiers with null or anonymized values
- Preserve audit trail structure (who did what, when)
- Remove PII/PHI from data but keep metadata

### Export

**User Data Export:**
- Users may request structured export of their data
- Export format: JSON or CSV
- Export includes: appointments, profile data, consent records
- No doctor data export exists yet. When one is built, it must include AxoAid notes, the AxoAid profile, My notes, and Help requests.
- Export excludes: internal logs, security metadata, audit logs (unless required by law)

**Export Process:**
- Must be authenticated (user requesting their own data)
- Must be logged in audit trail
- Must be delivered securely (encrypted)

### External AI

**Explicit Consent Required:**
- Users must explicitly consent to data being sent to external AI services
- Consent must be granular (per service, per purpose)
- Consent can be revoked at any time

**Data Minimization:**
- Send only minimum data required for AI processing
- Redact PHI before sending (unless explicitly approved)
- Use anonymized identifiers when possible

**No PHI Unless Explicitly Approved:**
- Default: Do not send PHI to external AI services
- Exception: Only if user explicitly consents and purpose is documented
- All AI interactions must be logged (without PHI in logs)

**AI Agents:** When integrating external AI services, always check COMPLIANCE.md first and ensure consent mechanisms are in place.

### AxoAid memory notes

Added 25 Nov 2026. The owner approved the agreement sentences the same day, as written. The phase 8 gate has not passed.

- **Purpose.** A short line the doctor approves about themselves or their social work: audience, languages, goals, how often they post, tone, and topics they like or avoid. Not a patient record. Not anyone's health, including the doctor's own.
- **Class.** The doctor's own content. A line that names a person, a contact, a private detail the mask would hide, a patient, or anyone's health is refused and is not stored.
- **What is sent.** The question and the page name go to OpenAI. Notes go only with a skill that declares them. Names and numbers the mask recognises are hidden first. The chat itself is not saved.
- **Retention.** A note stays until the doctor edits it, deletes it, clears all notes, turns AxoAid off, or the account is deleted.
- **Deletion.** Turning AxoAid off deletes the notes and keeps the profile. Account deletion deletes the notes and the profile. The login cascade also removes the rows.
- **Audit.** Save, edit, delete, and clear record who, which action, and when. The note text is not in the audit row.
- **Agreement.** Version `2026-11-29`. The name in the card is AxoAid. The rest of the wording was approved by the owner 25 Nov 2026. The doctor agrees again before the next ask. The card says a note is saved only when they approve it.

### AxoAid ratings

Added 25 Nov 2026. A thumb on one reply. Not a chat record.

- **Purpose.** Tuning which skills doctors find useful. The row is metadata: skill key, up or down, model name, page kind, and time.
- **Class.** The doctor's own feedback. No question, no answer, no title, and no note.
- **What is sent.** Nothing in a rating goes to an external AI service. The ask that produced the reply is unchanged.
- **Retention.** A rating stays until the doctor clears it or the account is deleted. Turning AxoAid off does not delete ratings.
- **Deletion.** Account deletion deletes the ratings. The login cascade also removes the rows.
- **Audit.** The rating row is the record. Logs do not include the rating, the skill, or any reply text.

### My notes

Added 21 Dec 2026. A doctor's private notes to themselves, such as a topic to study. Separate from AxoAid memory notes.

- **Class.** Free writing and pictures that can name or show a patient, so both are handled as PHI. It is not part of the patient's record: findings and advice belong in the visit.
- **Who sees it.** Only the doctor who wrote it. Never clinic staff or patients, and never on a prescription. Every visit starts with the notes shut, because the patient may see the screen.
- **External AI.** None. No AxoAid skill may read these notes without a new decision here.
- **Pictures.** In a private bucket. Each view uses a link that works for one hour. The browser makes a smaller copy before sending, which leaves out where and when the photo was taken.
- **Retention.** Until the doctor deletes the line or the page, or the account is deleted. A picture's file goes one to two days after it is on no page, so that Undo works. Nothing written is kept in the browser's storage.
- **Patient erasure.** Notes and pictures are not searched for a patient, and do not point at a visit. The doctor checks them by hand.
- **Audit.** Opening the notes, a page or a picture, and every save and delete, with ids and field names only. Never the text.

### Help requests

Added 23 Dec 2026. What a doctor or the front desk sends to the Axolem team from the Help button, and the answers.

- **Class.** Free writing and a photo that can name or show a patient although the form asks to leave that out, so both are handled as PHI.
- **Who sees it.** The person who sent it, and an Axolem admin with their own sign-in. Not the rest of the clinic, not another clinic, and not the shared ops secret.
- **What is added.** The screen's name from our own list, the browser and system, the window size, the app version, and the time. Never a web address, a patient id, or a screenshot. A photo is only what the person adds. It is made smaller first, which leaves out where and when it was taken. A photo is refused when the report is about seeing another clinic's patients.
- **Emails.** To the team: the practice name, the kind, how urgent, and a link. Never what the clinic wrote. To the clinic: the team's answer, so the answer box asks to leave out patient details.
- **Bugs.** The team names a bug in its own words. The text copied to get it fixed holds that and the technical details, never the clinic's words or name.
- **Crashes.** The app reports a screen that stopped working: the screen's name, the kind of error, the place in our code, and the version. The error's message is not sent, because it can hold patient details. The server refuses anything that is not in that shape. Patients' pages report nothing.
- **External AI.** None.
- **Retention.** 12 months after it is done, then the words, the answers, and the photo are deleted. All of a doctor's requests go within the hour after the login is deleted. Bugs stay.
- **Patient erasure.** Requests are not searched for a patient. The team checks them by hand.
- **Audit.** Every opening, answer, and change, with ids and field names only.

### Handout QR page

Added 13 Dec 2026 (owner's decisions). A prescription with library guides prints a QR code. It opens a page with no sign-in, so the page holds nothing about the patient.

- **What is shown.** The clinic name and the guides. Never the patient's name, the diagnosis, the medicines, or a file added for one patient. A guide's title can hint at a condition, as the printed prescription beside it does.
- **The link.** A random 16-character code, one per prescription, for 12 months from the last time the prescription was made ready to print. It is not logged, and search engines are told not to list the page.
- **What patients get.** Always the newest version of a guide. A doctor can hide a guide from everyone who has it. The visit keeps the version given that day.
- **YouTube and other sites** (14 Dec 2026). When a doctor pastes a YouTube link, our server asks YouTube for the video's name and sends only the video's number. The doctor's own library loads the video's picture from YouTube. On the patient page nothing is loaded from YouTube until the patient taps the video. It then plays from `youtube-nocookie.com`, and YouTube learns the patient's internet address and our site's name, not the page or its code. Any other link opens that site.
- **On paper.** Guides print only when the doctor ticks them. They are added at printing and are not stored with the prescription or sent.
- **What a doctor adds.** The library says not to add a file with a patient's name, photo or report. A new file in a visit is for that patient only unless the doctor chooses "Save to my library and give it".
- **Audit.** Every change, and every opening by a doctor or through the code, with ids only.

### Consult voice recordings

Added 6 Dec 2026 (browser-recording `bvr-19`). **Built, and off until launch.** `RECORDING_MODE` defaults to `off`, and it stays off for real doctors until the `bvr-20` close gate passes, the wording has its final read (`bvr-02`), and a lawyer confirms the open questions below (BR-15). The design is in the [browser-recording product plan](../../../Work/Product%20plans/browser-recording/v1.md).

- **Purpose.** The voice of a voice or video consult, kept as part of the patient's medical record when the doctor chooses to keep it. Not for AI, not for a transcript, not for training.
- **Class.** Sensitive health data (PHI).
- **The patient's consent.** Before each consult the patient answers Yes or No in the waiting room. For a child, a parent or guardian answers. No means nothing is captured and the consult goes ahead. A patient can change a yes to a no during the call, and then nothing from that consult is kept. A guest who joins by invite sees a notice, and joining is their yes. The doctor's keep tick is not the patient's consent. The answer, who gave it, the notice version and language, and the attestation version are stored on the capture record.
- **What is stored.** One voice file per consult, made in the doctor's browser from the doctor's microphone and the patient's voice, in the private `consult-voice` bucket. No video. No transcript. The bucket has no storage policy, so no doctor or patient token can read, list, write or delete it; the server reads it. The record is `consult_voice_captures`, one row per session, holding states, times, sizes, gaps and the keep choice. No name, path or free text is stored on it.
- **What is sent.** No consult audio goes to any AI provider, and no transcript is made (BR-2). `VOICE_TRANSCRIPTION_ENABLED` is off unless set to `true` or `1`. Twilio carries the live call and records nothing when `RECORDING_MODE` is `off` or `browser`.
- **Retention.**
  - Not kept: the doctor's tick starts unticked and can change for 24 hours after the consult ends. Anything not kept is deleted from storage within that window by the clean-up job (`POST /cron/voice-cleanup`).
  - Kept: part of the medical record. 3 years from the consult for an adult, until age 21 for a child, from the retention policy table. The end-of-retention deletion runs only behind `ARCHIVAL_HARD_DELETE_ENABLED`, which is off in production.
  - The patient can play a kept recording for 90 days after the choice locks, then asks the clinic. The doctor can always play a kept recording, and can play it before the lock while the tick is on. Play only: no download.
- **Deletion and erasure on request.** The doctor cannot delete a kept recording. A patient's erasure request deletes the voice and keeps the notes and prescription, unless the doctor says there is a complaint or a legal claim, which sets a hold. In v1 the Grievance Officer handles requests by hand through the admin consult-voice routes; there is no patient or doctor button. A hold blocks both erasure and the end-of-retention deletion. A patient's account deletion raises an erasure request for each consult with voice and never deletes voice by itself.
- **Audit.** The patient's answer and any change, capture start and stop, pause and resume, the keep choice and any change, every deletion (not kept, withdrawn, retention, erasure), erasure requests, and holds are written to `consultation_recording_audit` with ids only. Every play is audited; the patient is told when the clinic plays it, and the doctor sees when the patient plays it.
- **Agreement.** The doctor accepts a recording attestation, one accept for all clauses. The eight clauses approved in `bvr-02` wait for the owner's final read and a version string; the constant still holds the older six clauses at `DRAFT-REC-D2-UNAPPROVED`. A changed text gets a new version, and the doctor accepts again ([Legal shelf](../../../Legal/README.md), L7).
- **Open for a lawyer (not settled).**
  - `bvr-01` questions 1, 3 and 4: whether a Yes or No each consult is the right consent; the retention years; that the doctor cannot delete, and that a patient's erasure request wins unless there is a complaint or a claim.
  - `bvr-01` 2.7.1: the age-21 rule sits on the India paediatrics policy row only, so a child seen by any other doctor gets 3 years. Whether until-21 applies to every child. If yes, a migration aligns the policy table before retention deletion is switched on.
  - `bvr-01` 2.7.2, **a conflict with §F below.** §F says a doctor's account deletion cascade-deletes all associated data. The owner chose on 6 Dec 2026 to keep the patients' kept recordings until retention ends, as part of the medical record (BR-7). This section does not resolve it. Until a lawyer answers, no doctor-deletion flow exists, and nothing may be built that deletes kept voice with a doctor's account. The lawyer also says who becomes the custodian.

---

## 🇺🇸 HIPAA Addendum (US-Specific Requirements)

**Note:** HIPAA requirements are in addition to the Global Privacy Baseline above. If there's a conflict, the stricter requirement applies.

### HIPAA Alignment

**MUST:** Document alignment with HIPAA (US), GDPR (EU), DPDPA (India).

**MUST NOT:** Overclaim "HIPAA certified" or "certified compliant."

**MUST:** Use phrasing: "designed to be HIPAA-aligned" or "supports DPDPA/GDPR principles."

**MUST:** Document which frameworks we align with (HIPAA, GDPR, DPDPA) without certification claims.

**SHOULD:** Maintain alignment posture that enables future certification if needed.

---

## A. Compliance Scope & Product Boundaries

### MVP Scope (Current)
- **MUST:** Clearly declare we provide administrative workflow tools only.
- **MUST NOT:** Claim to provide diagnosis, prescription, or clinical decision support.
- **MUST:** State that Clariva does not replace clinician judgment.
- **MUST:** Document that doctors remain responsible for all clinical decisions.

### Compliance Claims
- **MUST NOT:** Overclaim "HIPAA certified" or "certified compliant."
- **MUST:** Use phrasing: "designed to be HIPAA-aligned" or "supports DPDPA/GDPR principles."
- **MUST:** Document which frameworks we align with (HIPAA, GDPR, DPDPA) without certification claims.
- **SHOULD:** Maintain alignment posture that enables future certification if needed.

### Future Scope (Not in MVP)
- **MUST:** Document that future clinical workflows will require additional compliance measures.
- **MUST:** Maintain architecture that supports future compliance expansion.
- **MUST:** Before building, shipping, or describing any AI feature that reads patient data or gives clinical information, follow [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md). Decision support that informs or drives clinical management is a medical device in India and ships only after CDSCO registration or licence (REG-2). *Added 26 Nov 2026.*

---

## B. Data Classification

### Data Categories

| Category | Examples | Handling Requirements |
|----------|----------|----------------------|
| **Public Social Data** | Public posts, public profile info | Standard encryption at rest + access controls; treated as personal data once linked to a patient or appointment |
| **Administrative Data** | Appointment requests, scheduling preferences, contact info | Encrypted at rest; access via RLS; audit logged |
| **Sensitive Health Data (PHI)** | Patient intake forms, medical history, symptoms, complaints | Encryption at rest + strict RLS; audit logged; consent required |
| **Platform Data** | User accounts, auth tokens, audit logs | Encrypted at rest; never logged in plaintext |

### Classification Rules
- **MUST:** Classify all data at creation time.
- **MUST:** Apply highest classification if data spans categories.
- **MUST NOT:** Store PHI in logs, error messages, or audit log content (only metadata).
- **MUST:** Enforce strict RLS and least privilege for PHI access.

---

## C. Consent & User Transparency

### Doctor Configuration
- **MUST:** Allow doctors to configure consent workflows.
- **MUST:** Support opt-in/opt-out mechanisms per jurisdiction.
- **SHOULD:** Provide consent templates for common scenarios.

### Patient Consent
- **MUST:** Obtain explicit consent before collecting PHI.
- **MUST:** Document consent timestamp and method.
- **MUST:** Allow patients to revoke consent (with data deletion per lifecycle rules).
- **SHOULD:** Provide clear, plain-language consent explanations.

### Transparency
- **MUST:** Document what data is collected and why.
- **MUST:** Provide data access/deletion mechanisms.
- **SHOULD:** Support data portability requests (GDPR/DPDPA).

---

## D. Audit Logging

### Events That MUST Be Audited

| Event Type | Examples | Required Fields |
|------------|----------|----------------|
| **Authentication** | Login, logout, token refresh | `userId`, `timestamp`, `ipAddress`, `success/failure` |
| **Data Access** | Read PHI, read appointment data | `userId`, `resourceId`, `resourceType`, `action`, `correlationId` |
| **Data Modification** | Create/update/delete appointments, intake forms | `userId`, `resourceId`, `resourceType`, `action`, `changedFields` (field names only, no values) |
| **Configuration Changes** | Update consent settings, access controls | `userId`, `resourceType`, `action`, `changes` (metadata) |
| **AI Interactions** | AI-generated responses, prompts sent | `userId`, `conversationId`, `model`, `tokens`, `redactionApplied` |
| **Security Events** | Failed auth, rate limit exceeded, suspicious activity | `userId`, `eventType`, `severity`, `ipAddress`, `correlationId` |

### Audit Log Requirements
- **MUST:** Include `correlationId` in all audit logs (from middleware).
- **MUST:** Include `timestamp`, `userId`, `action`, `resourceType`, `resourceId`.
- **MUST NOT:** Store raw PHI in audit log content (only resource IDs and metadata).
- **MUST NOT:** Store field values or snapshots in audit logs (only field names in `changedFields`).
- **MUST:** Make audit logs immutable (append-only).
- **MUST:** Retain audit logs per data lifecycle rules (per jurisdiction policy).
- **SHOULD:** Support audit log export for compliance reviews.
- **NOTE:** If version history is needed, implement a separate versioning system (not audit logs).

---

## E. Access Control Model

### Roles

| Role | Permissions | Constraints |
|------|------------|-------------|
| **Doctor** | Full access to own data, configure consent, manage staff | Owns all data; cannot access other doctors' data |
| **Staff** | Manage appointments, view intake forms (doctor-assigned) | Least privilege; doctor can revoke access |
| **Clinic Admin** | Manage clinic settings, operational workflows, limited patient index | Operational + limited patient index (no clinical notes by default); PHI access must be explicitly granted |
| **Platform Admin** | System administration, support access | **Audit logged; requires justification; MUST be time-limited** |

### Access Control Rules
- **MUST:** Implement least privilege (grant minimum required access).
- **MUST:** Use Row Level Security (RLS) for all PHI tables.
- **MUST:** Doctor owns all data; staff access is delegated.
- **MUST:** Support role-based access control (RBAC) with Supabase RLS policies.
- **MUST:** Log all access attempts (success and failure).
- **MUST:** Admin access MUST be time-limited (e.g., 24-hour access window)
- **MUST:** Justification for admin access MUST be recorded in audit logs
- **MUST:** Admin access MUST be server-side verified (never client-controlled)
- **SHOULD:** Support time-limited access tokens for support scenarios

**AI Agents:** Even if not implemented now, this rule prevents "forever admin god-mode" and ensures future implementations follow least-privilege principle.

### Authentication
- **MUST:** Use Supabase Auth for authentication.
- **MUST:** Enforce strong password policies.
- **SHOULD:** Support MFA for doctor accounts.
- **MUST:** Rate limit authentication endpoints.

---

## F. Data Lifecycle

### Retention Rules

| Data Type | Retention Period | Notes |
|-----------|------------------|-------|
| **PHI** | Per jurisdiction (policy-driven) | Configurable per region; minimums defined in region policy table |
| **Administrative Data** | Per jurisdiction policy or until account deletion | Align with PHI retention requirements |
| **Audit Logs** | Per jurisdiction policy (minimum per applicable law) | Immutable; append-only |
| **Backups** | 30 days rolling | Encrypted; separate from primary storage |

### Deletion Rules
- **MUST:** Support soft delete (mark as deleted, retain for retention period).
- **MUST:** Support hard delete (purge) after retention period expires.
- **MUST:** Cascade delete: if doctor account deleted, delete all associated data.
  - *Open, 6 Dec 2026:* for kept consult voice this conflicts with the owner's choice to keep recordings until retention ends. See "Consult voice recordings" above. A lawyer decides; this rule is unchanged until then.
- **MUST:** Log all deletion events in audit log.
- **SHOULD:** Support data export before deletion (GDPR/DPDPA).

### Backup & Recovery
- **MUST:** Encrypt backups at rest.
- **MUST:** Test backup restoration quarterly.
- **MUST:** Store backups in separate region/jurisdiction if required.
- **SHOULD:** Maintain point-in-time recovery capability.

---

## G. AI Safety & Governance

### AI Role Definition
- **MUST:** Document that AI is assistive only; no autonomous diagnosis or prescription.
- **MUST:** Require human review for all AI-generated clinical suggestions.
- **MUST NOT:** Allow AI to make clinical decisions without doctor approval.

### AI Data Handling
- **MUST:** Redact PHI from prompts sent to external AI services.
- **MUST NOT:** Persist raw AI prompts or responses if they may contain PHI.
- **MUST:** Store metadata only (model, token count, redaction flag, hash).
- **MUST:** Log all AI interactions (metadata only: model, tokens, redaction applied, conversation ID).
- **MUST NOT:** Store raw PHI in AI service logs or training data.
- **MUST:** Support human override for all AI actions.

**PII Redaction Rule (AI Agents - MANDATORY):**

**If any payload may contain PHI/PII:**
- **MUST NOT** log request bodies or raw payloads
- **MUST NOT** log patient names, phones, DOBs, or other PHI
- **MUST** log only IDs + metadata (correlationId, userId, resourceId, action)
- **MUST** redact PHI from AI prompts before sending to external AI services
- **MUST** use **`redactPhiForAI`** in `backend/src/services/ai-service.ts` (and related call sites such as `buildFeeCatalogMatchText` in `dm-turn-context.ts`) before external AI calls — replaces the legacy “`redactPHI()` when implemented” placeholder
- **MUST** run `maskChartModelInput` (`backend/src/services/chart-ai/mask-input.ts`) on chart parser text — complaints, medicines, diagnoses, and investigations — before `redactPhiForAI`. The name book is the asking doctor's. The audit row stores mask counts only.
- **MUST** run `maskHaloSenseFields` (`backend/src/services/liora/mask-fields.ts`) on every AxoAid question. On the visit page it first sets clinical words aside (`shieldVisitTokens` in `backend/src/services/chart-ai/clinical-keep.ts`: body parts, complaints, and the loaded medicine and test names), so "pain in left leg" is sent whole. Names, phones, emails, and places are still hidden. A brand that is also a first name is hidden when it reads as a person or is in the doctor's name book. A new word goes in that keep list only if it is not a name or a place.
- **MUST** call `assertChartParserAllowed` before those parser model calls when a patient id is present. Consent mode is `agreement`: missing patient consent does not stop the parser. A withdrawal does. The clinical switch defaults off and gates the agent, not these parsers.
- **MUST NOT** persist raw AI prompts/responses if they may contain PHI

**For AI Agents:** See STANDARDS.md "PII Redaction Rule" section for implementation details and code examples.

### AI Audit Requirements
- **MUST:** Audit all AI interactions (see Audit Logging section).
- **MUST:** Track AI usage per doctor (for billing/compliance).
- **SHOULD:** Monitor AI response quality and safety metrics.

### Prompt Engineering Rules
- **MUST:** Include disclaimers in prompts: "This is administrative assistance only."
- **MUST:** Validate AI responses before presenting to users.
- **SHOULD:** Use structured prompts that minimize PHI exposure.

---

## H. Security Baseline

### Rate Limiting
- **MUST:** Rate limit all public endpoints (per IP and per user).
- **MUST:** Rate limit authentication endpoints more strictly.
- **SHOULD:** Implement progressive rate limiting (warn → throttle → block).

### Authentication Hardening
- **MUST:** Use Supabase Auth (industry-standard JWT).
- **MUST:** Validate JWT tokens on every request (middleware).
- **MUST:** Enforce HTTPS in production.
- **SHOULD:** Support MFA for doctor accounts.

### Webhook Security
- **MUST:** Verify webhook signatures (e.g., X-Hub-Signature-256).
- **MUST:** Implement idempotency keys for webhook processing.
- **MUST:** Log all webhook events in audit log.
- **MUST:** Rate limit webhook processing.

### Encryption
- **MUST:** Encrypt data at rest (Supabase default).
- **MUST:** Use TLS 1.2+ for data in transit.
- **MUST:** Enforce strict RLS and least privilege for PHI access.
- **SHOULD:** Use application-layer encryption for high-risk PHI fields where feasible.
- **MUST:** Encrypt backups.

### Secrets Management
- **MUST:** Store secrets in environment variables (validated via `config/env.ts`).
- **MUST NOT:** Commit secrets to version control.
- **MUST:** Rotate service role keys quarterly.
- **MUST:** Use different keys per environment (dev/staging/prod).

---

## I. Environments & Secrets

### Environment Separation
- **MUST:** Maintain separate environments: dev, staging, prod.
- **MUST:** Use different Supabase projects per environment.
- **MUST:** Use different API keys per environment.
- **MUST NOT:** Use production data in dev/staging.

### Secrets Management
- **MUST:** Validate all environment variables via `config/env.ts` (Zod schema).
- **MUST:** Fail fast if required secrets are missing.
- **MUST:** Use service role keys server-side only (never client-side).
- **MUST:** Rotate secrets on security incidents.

### Configuration
- **MUST:** Document all required environment variables.
- **SHOULD:** Use secret management service (e.g., AWS Secrets Manager) in production.
- **MUST:** Audit secret access (who accessed which secrets when).

---

## J. Incident Response & Monitoring

### Monitoring Requirements
- **MUST:** Monitor authentication failures (alert on spike).
- **MUST:** Monitor rate limit violations (alert on abuse).
- **MUST:** Monitor error rates (alert on >5% error rate).
- **MUST:** Monitor database connection health.
- **SHOULD:** Monitor AI service latency and errors.

### Alerting Triggers
- **MUST:** Alert on multiple failed authentication attempts.
- **MUST:** Alert on suspicious access patterns (unusual IP, unusual time).
- **MUST:** Alert on data breach indicators (unauthorized access, data exfiltration).
- **SHOULD:** Alert on compliance violations (PHI in logs, missing audit entries).

### Incident Response
- **MUST:** Document incident response procedures.
- **MUST:** Escalate security incidents within 1 hour.
- **MUST:** Document all incidents in incident log.
- **MUST:** Notify affected users per jurisdiction requirements (timelines follow applicable jurisdictional requirements based on role: controller/processor).
- **SHOULD:** Conduct post-incident reviews.

---

## K. Global Readiness Notes

### Data Residency
- **SHOULD:** Support data residency configuration (store data in specific regions).
- **SHOULD:** Support region-specific Supabase projects.
- **MUST:** Document where data is stored (transparency requirement).

### Region-Specific Retention
- **MUST:** Support configurable retention periods per jurisdiction.
- **MUST:** Document retention requirements per region.
- **SHOULD:** Automate retention enforcement (scheduled cleanup jobs).

### Language & Accessibility
- **SHOULD:** Support multi-language interfaces.
- **SHOULD:** Support accessibility standards (WCAG 2.1 AA).
- **MUST:** Provide clear, plain-language privacy policies per jurisdiction.

### Compliance Framework Alignment
- **MUST:** Document alignment with HIPAA (US), GDPR (EU), DPDPA (India).
- **MUST:** Support data subject rights (access, deletion, portability).
- **SHOULD:** Maintain compliance posture that enables future certifications.

---

## L. Third-Party & Platform Data Sharing

### Data Minimization
- **MUST:** Share minimum data required for third-party service functionality.
- **MUST NOT:** Share PHI with third parties unless required for service delivery.
- **MUST:** Document all third-party integrations and data sharing agreements.

### Vendor Requirements
- **MUST:** Require vendor agreements (BAA, DPA) where applicable for PHI-handling services.
- **MUST:** Periodically review third-party integrations for compliance posture.
- **MUST:** Monitor third-party service security incidents and respond accordingly.

### Platform Dependencies
- **MUST:** Document data sharing with social media platforms (Meta/Instagram, WhatsApp).
- **MUST:** Minimize data sent to platform APIs (only what's necessary for functionality).
- **MUST:** Handle platform API changes and deprecations gracefully.
- **SHOULD:** Support platform-specific consent mechanisms where available.

### AI Service Providers
- **MUST:** Use AI providers that support data processing agreements (DPA).
- **MUST:** Redact PHI before sending to AI services (see AI Safety & Governance).
- **MUST:** Log all AI service interactions (metadata only).
- **SHOULD:** Prefer AI providers with healthcare-specific compliance certifications.

---

## Implementation Hooks

### Where Compliance is Enforced in Code

| Compliance Requirement | Implementation Location | Notes |
|------------------------|-------------------------|-------|
| **Audit Logging** | `services/*.ts` | All service methods log actions with correlationId |
| **Access Control** | Supabase RLS policies | Row-level security enforced at database layer |
| **Structured Logging** | `config/logger.ts` | Standard log fields (correlationId, path, method, statusCode, durationMs) |
| **Correlation IDs** | `middleware/correlation-id.ts` | Generated per request; included in all logs |
| **Request Timing** | `middleware/request-timing.ts` | Duration tracking for performance monitoring |
| **Error Handling** | `utils/errors.ts`, `index.ts` error middleware | Centralized error handling; no PHI in error messages |
| **Environment Validation** | `config/env.ts` | Zod schema validates all env vars at startup |
| **Authentication** | Supabase Auth + middleware | JWT validation on every request |
| **Rate Limiting** | (To be implemented) | Per-endpoint rate limiting middleware |
| **Webhook Security** | (To be implemented) | Signature verification + idempotency in webhook handlers |
| **PII/PHI Logging Prevention** | `STANDARDS.md` + `config/logger.ts` | Explicit rule: MUST NOT log PII/PHI in operational logs |

### Operational Logging Rules (from STANDARDS.md)
- **MUST NOT:** Log raw request objects (may contain PII).
- **MUST NOT:** Log PHI in error messages or stack traces.
- **MUST:** Use structured logging with standard fields only.
- **MUST:** Include correlationId in all logs for traceability.

### Future Implementation Tasks
- [ ] Implement rate limiting middleware
- [ ] Implement webhook signature verification
- [ ] Implement field-level encryption for PHI fields
- [ ] Implement audit log service (centralized audit logging)
- [ ] Implement data retention automation (scheduled cleanup)
- [ ] Implement MFA support for doctor accounts
- [ ] Implement data export/deletion APIs (GDPR/DPDPA)

---

**Version:** 1.0.0  
**Owner:** Engineering + Compliance  
**Note:** This document is updated on change; see git history for revision tracking.
