# Clinical AI & Medical Device Regulation — Halo Aid's position

> **What this is.** The company's standing position on AI that touches patient care: which Indian laws apply, the exact lines that decide it, how every current and planned feature is classed, the rules engineering must follow, the licensing route and timeline, and what we ask a consultant and a lawyer. **From 26 Nov 2026, this document governs clinical AI work.** Decisions are locked in §1 and change only by a dated entry in §13.
>
> **What this is not.** Not legal advice. It is a founder and engineering reading of primary texts, made on 26 Nov 2026. A medical-device regulatory consultant and a health-tech lawyer confirm it before any filing, launch claim, or clinical feature.
>
> **Order of authority.** [`COMPLIANCE.md`](../engineering/compliance/COMPLIANCE.md) still governs code (PHI, logging, consent, audit). This document governs *what clinical AI we may build, ship, and claim*. Broader launch law (DPDP, telemedicine, ABDM, entity) lives in [`REGULATORY_AND_LAUNCH_STRATEGY.md`](./REGULATORY_AND_LAUNCH_STRATEGY.md).
>
> **Who reads it.** Founders, anyone building features that read patient data, coding agents, and the consultant and lawyer we brief.
>
> **Roadmap.** What we build now and what we build toward registration: [`docs/Work/Product plans/clinical-ai/v1.md`](../../Work/Product%20plans/clinical-ai/v1.md).

---

## TL;DR

1. **The launch is doctors on social media.** Clinical AI is a second track. It never blocks the launch.
2. **Software that informs or drives a diagnosis or treatment is a medical device in India** under the CDSCO Medical Device Software guidance (July 2026). "The doctor asked" and "the doctor decides" do not change that.
3. **We do not ship unlicensed decision support.** Everything else (scribe, record reader, writing, ask-the-record) ships when ready. Decision support ships after registration (Class A) or a licence (Class B and up).
4. **The fast legal route is Class A.** Features that only *inform* clinical management for non-critical conditions are Class A, which needs online registration, not a licence.
5. **Moving the company abroad does not help India.** Device rules follow where the product is used. A foreign maker needs an *import* licence for every class.
6. **Data rules apply now and tighten on 13 May 2027.** CERT-In applies today (6-hour incident reporting, 180-day logs kept in India). Most DPDP Rules apply from 13 May 2027.

---

## §1 — Locked decisions

| ID | Decision | Since |
|---|---|---|
| **REG-1** | The launch product is doctors' social media (Social board, AxoAid coach). Clinical AI is a separate track and never blocks the launch. | 26 Nov 2026 |
| **REG-2** | No unlicensed decision support. A feature that informs or drives clinical management ships only after CDSCO registration (Class A) or licence (Class B, C, D). | 26 Nov 2026 |
| **REG-3** | The trigger does not matter; the answer does. A patient-specific diagnosis, treatment, dose, interaction, or next-test answer is decision support, whether pushed or asked for. | 26 Nov 2026 |
| **REG-4** | Until licensed, AxoAid in the clinical record is a record assistant, scribe, writer, and doer. A clinical question about the patient gets the facts from the record with links, says the decision is the doctor's, and offers a doctor-chosen action. It names no diagnosis or dose of its own. | 26 Nov 2026 |
| **REG-5** | Decision support is built as a separate module with its own intended-use statement, so the rest of the product stays outside device rules (guidance §5.0 note iv). | 26 Nov 2026 |
| **REG-6** | No clinical-AI claim anywhere (website, social posts, app copy, sales decks, starter prompts) until that feature is registered or licensed. CDSCO reads intended use from labelling, websites, and promotional material (guidance §7.0). | 26 Nov 2026 |
| **REG-7** | A registered or licensed module is under change control. A model or algorithm change follows the algorithm change protocol and, where major, needs prior approval (MDR Rule 26(iii)). Features outside device rules keep "the model is a setting." | 26 Nov 2026 |
| **REG-8** | Regulated decision logic is built from transparent parts: rules, a licensed drug database, and clinical guidelines with citations. A third-party language model does language work only (extraction, wording, translation), because CDSCO asks AI device makers to disclose training-data composition (guidance §12). The consultant confirms how CDSCO treats third-party models. | 26 Nov 2026 |
| **REG-9** | India first. We do not relocate to avoid regulation. Other markets are expansion after CE or FDA approval. | 26 Nov 2026 |
| **REG-10** | For patient data the doctor is the Data Fiduciary and Halo Aid is the Data Processor. Halo Aid does not use patient data to train models ([`PILOT_AGREEMENT.md`](./PILOT_AGREEMENT.md) §5). OpenAI’s API is not used to train models by default. Zero data retention is not confirmed. Abuse logs may be kept. This closes RLS-Q1 in the strategy document. | 26 Nov 2026, clarified 28 Nov 2026 |
| **REG-11** | AI never counsels a patient and never sends a prescription. The doctor delivers both (Telemedicine Practice Guidelines §5.4). Patient-facing bots stay administrative. | 26 Nov 2026 |
| **REG-12** | The existing allergy and drug-interaction Safety check (`backend/src/services/drug-interactions-service.ts`, the Safety chip in `frontend/components/patient-profile/PatientRibbon.tsx`) is treated as decision support until the consultant says otherwise. It is not marketed. | 26 Nov 2026 |

---

## §2 — Which laws apply

| Law or rule | What it governs | How it touches Halo Aid | When |
|---|---|---|---|
| **Drugs and Cosmetics Act, 1940** + **Medical Devices Rules, 2017** | Medical devices, including software, are notified as "drugs" (s.3(b)(iv)). Making one for sale needs registration or a licence. | Any decision-support feature | Now |
| **CDSCO Guidance on Medical Device Software** (CDSCO/MD/GD/MDSW/01/2026) | How CDSCO applies the Rules to software: what is and is not a device, the risk table, AI requirements | Every feature that reads patient data | Final, July 2026 |
| **DPDP Act 2023** + **DPDP Rules 2025** (G.S.R. 846(E)) | Personal data: notice, consent, security, breach, rights | All patient and doctor data | Rules 1, 2, 17–21 now. Rule 4 from 13 Nov 2026. Rules 3, 5–16, 22, 23 from **13 May 2027** |
| **IT Act + CERT-In Directions** (28 Apr 2022) | Cyber incident reporting and log keeping | All systems | Now |
| **Telemedicine Practice Guidelines 2020** (Board of Governors, now NMC Appendix 5) | How doctors may consult remotely and what platforms may do | Consults, prescriptions, patient-facing bots | Now |
| **ICMR Ethical Guidelines for AI in Healthcare, 2023** | Ethics expectations: human oversight, accountability, consent | Clinical AI design | Guidance (not fetched verbatim, see §12) |
| **Advertising rules for doctors and health claims** | What doctors may say publicly about themselves and treatments | **The launch product** (captions, hooks, the never list) | **Not researched in this pass.** Lawyer to confirm (see §10) |

---

## §3 — The lines that decide it (primary text)

Quoted from the official documents, extracted 26 Nov 2026. Fuller extracts are in §12.

**What is not a device (guidance §5.2):**
> "Software that perform actions such as transfer, storage, archive data, convert, format, communication, simple search, compression."

> "Hospital/Clinical Information systems (HIS/CIS) that support the process of patient data management (intended only for patient admission, for scheduling patient appointments/visits, for insurance and billing/invoicing purposes, enabling clinical communication such as voice calling, video calling, to store and transfer patient information (patient identification, vital intensive care parameters and other documented clinical observations) generated in association with the patient's treatment)."

**Where that stops (§5.2, note):**
> "If any HIS/CIS or LIS/IMS has any additional functions that allow its use for any medical purposes (e.g., image analysis/modification as an aid in diagnosis, quantification of physiological parameters for clinical decision-making, real-time patient monitoring, etc.), then it may be considered as a medical device."

**Mixed systems (§5.0, note iv):**
> "If an MDSW is part of a system which has other functions that may not be medical purposes (non-device functions), then such functions may not be regulated…"

**The risk table (§7.1, Table 2):**

| Condition | Treatment or diagnosis | Drive clinical management | Inform clinical management |
|---|---|---|---|
| Critical | D | C | B |
| Serious | C | B | A |
| Non-serious | B | A | A |

> Drive: "…to aid in treatment, aid in diagnoses, to triage or identify early signs of a disease or condition or/and will be used to guide next diagnostics or next treatment interventions. To aid in treatment by providing enhanced support to safe and effective use of medicinal products or a medical device."

> Inform: "…will not trigger an immediate or near term action… Inform of options for treating, diagnosing, preventing, or mitigating a disease or condition, and/or Provide clinical information by aggregating relevant information (e.g., disease, condition, drugs, medical devices, population, etc.)"

**No exemption for "the doctor decides" (§12.4.2, documents for a licence):**
> "The limitations of software outputs should be explicitly stated, including the extent to which clinical decision-making responsibility remains with healthcare professionals."

**Class A shortcut (§11, note ii):**
> "Class A (non-sterile and non-measuring) medical device is exempted from the Licensing requirements, only registration is required as per Chapter IIIB of MDR-2017 for its commercialization."

**AI makers must disclose training data (§12):**
> "For AI-based MDSW, the applicant shall disclose dataset composition used for training, validation, and testing, including demographic distribution, geographic origin, and clinical diversity."

**Telemedicine Practice Guidelines §5.4:**
> "Technology platforms based on Artificial Intelligence/Machine Learning are not allowed to counsel the patients or prescribe any medicines to a patient. Only a RMP is entitled to counsel or prescribe… While new technologies such as Artificial Intelligence, Internet of Things, advanced data science-based decision support systems etc. could assist and support a RMP on patient evaluation, diagnosis or management, the final prescription or counseling has to be directly delivered by the RMP"

That line lets a *doctor* use decision support. It does not exempt the *maker* from device rules. Both apply.

---

## §4 — Feature register

Every feature that touches patient data, classed by its function. **Bold** verdicts need the consultant's confirmation before shipping or marketing.

### Live today

| Feature | Function | Verdict | Note |
|---|---|---|---|
| Social board, AxoAid coach, titles, hook and caption drafts | Doctor's marketing | Not a medical device | Advertising rules for doctors apply instead (§10) |
| AxoAid app help | Help using the app | Not a device | — |
| Booking, scheduling, billing, payments | HIS admin | Not a device (§5.2) | — |
| Instagram receptionist bot | Scheduling and communication | Not a device | Must stay administrative (REG-11) |
| Video and voice consults, consult transcripts | Communication, storage | Not a device (§5.2) | *6 Dec 2026:* consult transcripts are off and no consult audio goes to an AI provider (browser-recording BR-2). Consult voice kept by the doctor's choice, with the patient's yes, is built and off until launch; it is storage, not analysis |
| Chart entry parsers (complaint, medicine, diagnosis, investigation text into fields) | Convert and format what the doctor typed | Not a device | Must not add anything the doctor did not write. **Privacy gap:** only emails and phones are removed before OpenAI; a dictated name reaches the model. Fix: `cai-46` |
| Describe-visit bar (`VisitDescribeBar.tsx`): typed or dictated prose into complaints, vitals, diagnoses as written, medicines, tests | Documentation of what the doctor said | Not a device | AI groups wait for accept. **Privacy gap:** dictation uses the browser engine, which in Chrome sends audio to Google. Interim `cai-47`, fix `cai-48` |
| ICD proposal for the doctor's typed diagnosis (`DiagnosisAiProposal.tsx`) | Codes the doctor's own diagnosis | Not a device | Confirm-to-apply. Never suggests a diagnosis |
| Complaint refine (`AiRefineProposal.tsx`) | Structures the doctor's complaint text | Not a device | Add or apply by the doctor |
| Trends, results flowsheet, weight and BMI, consult timeline | Display of stored data | Not a device | No interpretive text |
| **Growth charts** (`GrowthChart.tsx`) | Plot values against a published reference | **Consultant to confirm** | Display only today |
| Prescription templates, note favourites, section templates, drug favourites, order packages, Previous Rx | The doctor's own content | Not a device | — |
| **Allergy and drug-interaction Safety check** | Support safe use of medicines | **Drive → Class A to C** | REG-12. First question for the consultant |
| **Service-match routing and autobook** | Matches patient messages to services for booking | **Ask the consultant** | Admin if it only picks a booking type. Device if it judges clinical urgency ("to triage") |
| Lab report reader: PDF extraction with a verify dialog (on); photo reading (off) | Convert a report into fields | Not a device if it extracts only | Photo reading off: a photo carries the patient's name and cannot be masked (CA-8) |

### Planned

| Feature | Function | Verdict | Route |
|---|---|---|---|
| Scribe: notes from what was said | Store documented observations | Not a device | Write down only what was said. Anything inferred is a marked suggestion. *6 Dec 2026:* notes drafted from a consult recording are dropped (browser-recording BR-2). A live scribe is parked until after launch; it would send consult audio to a provider, so §6 applies again before it ships |
| Prescription filled from the doctor's own words | Documentation | Not a device | The doctor presses Done |
| AxoAid agent in the record: the doctor chats, the agent proposes edits to the structured fields | Documentation on the doctor's instruction | Not a device | Every value traces to the doctor's message, the record, an accepted document, or the doctor's own template or favourite, checked on the server. Nothing applies until the doctor accepts. Clinical questions get the facts-only reply (REG-4). The model sorts the turn. The router is a second opinion. When they disagree about a clinical question, clinical wins. The server checks the words and the change values before anything reaches the doctor. Phase `p1-agent` (`cai-52`…`57`), phase `p2-conversation` (`cai-63`…`cai-70`) |
| Record reader: old prescriptions, lab reports | Convert, format | Not a device | Values as written, with the lab's own flags only |
| Ask the record ("last HbA1c?") | Simple search | Not a device | Answers link to the source |
| Trends and timeline from stored data | Display | Not a device | No interpretation |
| Advice drafts, translation, letters, certificates | Communication | Not a device (consultant to confirm) | The doctor approves |
| Medicine instructions in the patient's language (PDF, share page, summary) | Translation of the doctor's instructions | Not a device | Fixed reviewed tables for structured fields; AI only for free text, shown before Send (`cai-50`) |
| Patient visit summary in their language | Communication of the doctor's decisions | Not a device | Previewed by the doctor, sent only on Send, adds nothing (`cai-51`) |
| **AI clinical summary** | "Aggregating relevant information" | **Inform → Class A** (B if critical) | Registration |
| **Guideline options with citations** for non-critical outpatient conditions | "Inform of options" | **Class A** | Registration. Must genuinely list options, not rank a "most likely" diagnosis or give a dose |
| Ranked differentials | Aid in diagnosis | Drive → B or C | Licence |
| Next-test suggestions, guideline reminders | Guide next diagnostics | Drive → B or C | Licence |
| Dose adjustment, interaction alerts | Safe use of medicines | Drive → B or C | Licence, or a licensed drug-database partner |
| Image interpretation | Aid in diagnosis | B to D | Licence. Not planned |

---

## §5 — Engineering rules

Any feature that reads patient data follows these. They come from §1 and §3.

1. **Classify before you build.** Every new clinical AI feature gets a row in §4 with its function and verdict, in the same change that adds it.
2. **Route clinical questions.** In the clinical record, AxoAid sorts each question: look up, document, write, or a clinical question about the patient. Clinical questions get the REG-4 reply until a licensed module exists. The model sorts the turn. The router is a second opinion. When they disagree about a clinical question, clinical wins. The server checks the words and the change values before anything reaches the doctor.
3. **Suggestions are pending until the doctor accepts.** Every AI output is marked, and the doctor accepts, edits, or rejects it item by item. Nothing saves itself. Nothing reaches the patient or the prescription before the doctor finalises.
4. **Show the source.** Each suggestion links to the transcript moment, the document page, or the guideline.
5. **Audit acceptance as metadata.** Which field, accepted or edited or rejected, which model, which feature. Never the words.
6. **The model gets clinical content, not identity.** Names, contact details, IDs, and exact dates are masked first (the AxoAid mask). This is one of DPDP Rule 6(1)(a)'s "masking" safeguards.
7. **Keep the device module separate.** Its own code path, intended-use statement, change log, and model pin (REG-5, REG-7).
8. **No clinical claims in copy.** This includes starter prompts and empty states. "Adjust dosage" on a button is a claim (REG-6).
9. **Count clinical questions as demand.** Record the type of question asked, never the words. It sizes the licensed module and is evidence for the consultant.
10. **Lock regulated modules out of production in code.** Each regulated module has a switch, and production refuses to start with it on unless that module's registration or licence number is recorded in validated config. Regulated modules are built and tested in staging with synthetic patients only.
11. **No demos or training on a regulated module before the test licence.** CDSCO's test licence (MD-13) covers making device software "for the purpose of Clinical Investigations or Test or Evaluation or Demonstration or Training… Not for Commercialization" (guidance §12.1). Showing it to doctors outside the team, or training them on it, waits for that licence.

---

## §6 — Data protection duties for clinical AI

| Duty | Source | What we do | Status |
|---|---|---|---|
| Itemised notice and specified purpose | DPDP Rule 3 | The patient notice names each data item (consult audio, notes, reports) and each purpose (AI drafting of the doctor's notes, by which provider) | Before scribe ships. Doctors use our in-product consent flow. *6 Dec 2026:* no consult audio goes to an AI provider today (BR-2); the clinical AI notice still names it until its next version (`bvr-19`) |
| Security safeguards | DPDP Rule 6 | Encryption, masking (the mask), access control (RLS), access logs, backups, processor contracts | Mostly in place. Access logs kept **one year** (Rule 6(1)(e)) |
| Breach intimation | DPDP Rule 7 | Each affected person "without delay". The Board "within seventy-two hours" | Runbook needed |
| Cyber incident report | CERT-In (ii) | Report "within 6 hours of noticing" | Runbook needed. Applies now |
| Logs | CERT-In (iv) | "rolling period of 180 days… within the Indian jurisdiction" | **Check hosting.** We do not believe Render has an India region. Confirm where the API and its logs run |
| Processor contracts | DPDP Rule 6(1)(f) | Our pilot agreement with the doctor. DPAs with Supabase, OpenAI, Render, and any speech provider | Subprocessor register (strategy §12) |
| AI provider terms | — | OpenAI API: not used for training by default, abuse logs up to 30 days. Zero retention by approval through sales. India processing for `gpt-6-luna` only, by approval through sales | Decide before scribe ships |

---

## §7 — Licensing route

**Portals.** Test licences go through the National Single Window System (www.nsws.gov.in). Everything else goes through www.cdscomdonline.gov.in (guidance §3.0).

**Who grants what (guidance §11, Table 5):**

| Permission | Class A | Class B | Class C | Class D |
|---|---|---|---|---|
| Manufacturing licence | State (SLA) | State | Central (CLA) | Central |
| Import licence | Central | Central | Central | Central |
| Test licence, clinical investigation | Central | Central | Central | Central |

Class A non-sterile, non-measuring software: **registration only** (MDR Chapter IIIB, rules 19G–19M).

**Steps:**
1. Consultant's classification opinion on §4. Where a feature is not on CDSCO's published classification list, apply on the portal for its risk class (guidance §7.1).
2. Quality system: IS/IEC 62304 (software lifecycle), IS/ISO 14971 (risk management), IS/IEC 82304-1 (health software safety), plus ISO 13485 practices and cybersecurity (guidance §9.0, §8.0).
3. Device file: intended use, software design and validation, risk file, AI dataset disclosure, algorithm change protocol, clinical or performance evidence.
4. Testing on patients, if needed: test licence (MD-12 → MD-13) and clinical investigation permission (MD-22 → MD-23).
5. File:
   - **Class A:** registration on the portal.
   - **Class B:** to the State authority. A notified body audits "within ninety days from the date of application", reports "within thirty days", and the State grants (MD-5) "within a period of twenty days" (MDR Rule 20(6)).
   - **Class C/D:** to CDSCO. Inspection "within a period of sixty days", grant (MD-9) "within a period of forty-five days" of the report (Rules 23, 25).
6. After approval: report "any suspected unexpected serious adverse event… within fifteen days" and get "prior approval… before any major change" (Rule 26(ii), (iii)). Monitor AI "for performance, bias, and drift" (guidance §12).

**Realistic timeline from starting the quality system** (consultancy estimates, not statute):

| Scenario | Total |
|---|---|
| Class A registration (inform features) | Weeks to a few months, once the file is ready |
| Class B, no clinical study | ~9–12 months |
| Class B with a performance study | ~12–15 months |
| Class C with clinical data | ~15–24 months |

The slow part is the quality system and the evidence, not the filing. Both are reusable for CE, FDA, and the Gulf.

---

## §8 — Penalties and risk

- **Unlicensed manufacture for sale:** Drugs and Cosmetics Act s.27(b)(ii). Court records cite imprisonment of at least three years and up to five years, and a fine of at least ₹1 lakh. Directors are exposed personally. The lawyer confirms the current text.
- **DPDP:** up to ₹250 crore for failing to keep reasonable security safeguards (PIB summary of the Rules).
- **Telemedicine guidelines §5.7:** a platform found in violation may be blacklisted, so no doctor may use it.
- **Registered devices (MDR rule 19M):** registration can be cancelled or suspended.
- **Clinical liability:** a harmful suggestion with no validation records is the weakest position to defend.

---

## §9 — Other markets

| Market | Decision support for doctors | Notes |
|---|---|---|
| **Selling into India from abroad** | Import licence from CDSCO for every class, plus a QMS certificate from the home regulator (guidance §9.0, §11) | Harder than manufacturing in India. DPDP still applies |
| **UAE** | Emirates Drug Establishment (took over from MOHAP around Dec 2025). Registration leans on prior CE or FDA approval. Local authorised representative | Health data from UAE care must stay in the UAE except listed cases (Federal Law No. 2 of 2019, Art. 13) |
| **US** | FDA CDS guidance (Jan 2026): clinician-facing support can be non-device if it does not analyse images or signals, lets the clinician review the basis, and is not time-critical | Different market (HIPAA, US records systems) |
| **Singapore** | HSA (July 2025): support based solely on established clinical guidelines may not be a device | Small market |
| **EU** | MDR: decision support usually needs a notified body | Slowest |

Design choices that help everywhere: guideline-based, shows its basis, informs rather than drives where possible, not time-critical.

---

## §10 — The launch product: advertising and claims

The launch helps doctors post on Instagram. The relevant rules are about what doctors may claim publicly, not about devices. **Not researched in this pass.** The lawyer confirms:

- The current NMC rules on doctors' advertising and self-promotion.
- The Drugs and Magic Remedies (Objectionable Advertisements) Act, 1954: claims of cure for listed conditions.
- ASCI healthcare advertising guidelines.
- Meta's health-advertising policies.

What already holds: AxoAid never writes cure, guarantee, 100 percent, best or number one, before-and-after promises, testimonials, fear lines, or prices (the never list, `backend/src/services/liora/skills/never.ts`), plus each doctor's own "will not claim" list. Medical statements in drafts are marked **Check this**.

Also before marketing: a trademark check on "Halo". HealthPlix's AI assistant is reportedly named HALO.

---

## §11 — Owner actions

| # | Action | Who | When |
|---|---|---|---|
| 1 | Engage a medical-device regulatory consultant. Brief them with this document and §11.1 | Founder | This month |
| 2 | Engage a health-tech lawyer for DPDP readiness, doctor advertising rules (§10), s.27 exposure, and the trademark | Founder | Before marketing |
| 3 | Confirm hosting regions for the API, database, and logs (CERT-In "within the Indian jurisdiction") | Engineering | Before launch |
| 4 | Decide the Safety check: keep with the consultant's view, or limit until then (REG-12) | Founder + consultant | Before launch |
| 5 | Write the incident runbook: CERT-In 6 hours, the Board 72 hours, patients without delay | Engineering | Before launch |
| 6 | Start a lean quality system (62304, 14971, change control, risk logs). The task files, gates, and eval records already resemble design records | Engineering | Now, alongside the clinical track |
| 7 | When clinical AI starts, revise `COMPLIANCE.md` §A ("MUST NOT claim… clinical decision support") to point here, with REG-2 as the rule | Founder | At the start of the clinical program |

### 11.1 Questions for the consultant

1. Classify each feature in §4, including the live Safety check and service-match routing.
2. Is an AI clinical summary Class A (inform, aggregating), and does registration under Chapter IIIB apply to standalone software we host?
3. Does a "guideline options with citations" design for non-critical outpatient conditions qualify as inform, Class A? What would push it to drive?
4. How does CDSCO treat a device built on a third-party language model whose training data cannot be disclosed (§12 dataset rule)? Does REG-8's split (transparent rules for decisions, the model for language only) satisfy it?
5. What is the minimum quality system for a small software maker, and can Class A registration proceed while it is built?
6. Can we pilot drive features with consenting doctors under a test licence and clinical investigation permission? Timeline and evidence needed?
7. Which model updates count as major changes (Sixth Schedule) for a registered module, and what should the algorithm change protocol cover?
8. Does integrating a licensed drug-interaction database make us the manufacturer of that function?
9. Does AI scribing that only writes down what was said stay outside device rules, and what design limits keep it there?
10. Cost and timeline for our first Class A registration and first Class B licence.

---

## §12 — Sources

### Primary texts read 26 Nov 2026 (text extracted locally)
- CDSCO, *Guidance Document on Medical Device Software* (CDSCO/MD/GD/MDSW/01/2026): <https://cdsco.gov.in/opencms/export/sites/CDSCO_WEB/Pdf-documents/Guidance-document-on-Medical-Device-Software-under-MDR-2017.pdf> — §§1.0–2.0, 3.0, 4.9–4.11, 5.0–5.2, 7.0–7.1, 9.0, 11.0, 12.4.2, AI dataset and monitoring lines.
- *Medical Devices Rules, 2017* (CDSCO consolidated copy): <https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/m_device/mdr,%202017%20(1).pdf> — First Schedule classification provisions, rules 19G–19M, 20(4)–(6), 23, 25, 26.
- *Digital Personal Data Protection Rules, 2025*, G.S.R. 846(E), 13 Nov 2025 (Gazette copy hosted at <https://dpdpa.com/DPDP_Rules_2025_English_only.pdf>) — rules 1, 3, 6, 7, 8.
- *Telemedicine Practice Guidelines*, 25 Mar 2020: <https://esanjeevani.mohfw.gov.in/assets/guidelines/Telemedicine_Practice_Guidelines.pdf> — §5 (technology platforms), consent and records lines.
- CERT-In Directions under s.70B(6), 28 Apr 2022: <https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf> — directions (ii) and (iv).

### Not read verbatim (to fetch manually)
- DPDP Act 2023: <https://www.meity.gov.in/writereaddata/files/Digital%20Personal%20Data%20Protection%20Act%202023.pdf> (the server refused automated download).
- ICMR Ethical Guidelines for AI in Healthcare 2023: <https://www.icmr.gov.in/icmrobject/custom_data/pdf/Ethical-guidelines/Ethical_Guidelines_AI_Healthcare_2023.pdf> (over 10 MB).

### Secondary sources used
- CDSCO guidance summaries: [LexOrbis](https://www.lexorbis.com/cdsco-issues-guidance-on-medical-device-software-under-the-medical-devices-rules-2017/), [Emergo by UL](https://www.emergobyul.com/news/india-cdsco-finalizes-guidance-medical-device-software).
- Licensing timelines: [Operon](https://operonstrategist.com/medical-device-licensing-timelines-in-india/), [Pure Global](https://pureglobal.ai/india/medical-device/registration-timeline), [Treelife](https://treelife.in/legal/cdsco-medical-device-licence-import-registration/).
- s.27 penalty: [court record](https://future.indiankanoon.org/doc/36624877/), [excerpt](https://future.indiankanoon.org/doc/191163032/).
- UAE: [Federal Law No. 2 of 2019](https://uaelegislation.gov.ae/en/legislations/1209/download), [permitted transfers](https://www.globalcompliancenews.com/2021/07/21/united-arab-emirates-health-data-law-permitted-transfers-of-health-data-06072021/), [EDE registration](https://elendilabs.com/en/articles/uae-navigating-UAE-medical-device-registration-an-expert-interview-on-EDE-and-MOHAP-compliance-4rIaLC4s3cjPuUCEVCVY0S).
- US and Singapore: [FDA CDS guidance](https://www.fda.gov/media/191560/download), [Covington summary](https://www.cov.com/news-and-insights/insights/2026/01/5-key-takeaways-from-fdas-revised-clinical-decision-support-cds-software-guidance), [HSA CDSS update](https://www.hsa.gov.sg/announcements/regulatory-updates/update-for-guidelines-on-risk-classification-of-samd-and-qualification-of-clinical-decision-support-software-(cdss)).
- OpenAI data controls and India residency: [your data](https://developers.openai.com/api/docs/guides/your-data), [data residency](https://developers.openai.com/api/docs/guides/data-residency).

### Market context (26 Nov 2026)
- Eka Care states its AI features "do not provide medical advice, diagnosis or treatment" ([Google Play](https://play.google.com/store/apps/details?id=eka.care.doctor&hl=en_AU)). Its DocAssist chat was seen on 26 Nov 2026 ranking differentials and offering dose adjustment. Its privacy policy allows using consult audio to improve its models ([privacy policy](https://www.eka.care/privacy-policy)).
- HealthPlix lists prescriptions from conversations, drug-interaction alerts, and decision-support nudges ([NABH listing](https://nabh.co/software/healthplix/)).
- No public CDSCO registration or licence was found for either. That is not proof of absence; the consultant checks the published lists. Their posture is not ours.

---

## §13 — Change log

| Date | Change | By |
|---|---|---|
| 2026-11-26 | Created. REG-1…REG-12 locked from the founder discussion of 24–26 Nov 2026. | Founder, with Claude |
| 2026-11-26 | §4 register corrected from the code: describe-visit dictation, ICD proposal, complaint refine, trends and growth charts, templates added; lab PDF reading is on; two privacy gaps recorded (`cai-46`, `cai-47`); patient-language features added. | Founder, with Claude |
| 2026-11-26 | §5 rules 10–11 added: regulated modules are built now in staging only, locked out of production in code, with no demos before the test licence. | Founder, with Claude |
| 2026-11-26 | Director's decision: no unlicensed decision support. Shipping it before registration and relying on "others do it too" was considered and rejected. Reason: trained doctors use AI occasionally for unfamiliar cases; the product's value is the platform and the hassle it removes, so the feature does not justify the risk. REG-2 stands. | Founder (director) |
| 2026-11-26 | §4: the AxoAid agent in the record added as documentation on the doctor's instruction. The owner made it the first clinical AI phase and parked the rest of the roadmap for review (`Product plans/clinical-ai/more-features.md`). | Founder, with Claude |
| 2026-11-28 | REG-10 clarified. Halo Aid does not train on patient data. Provider zero data retention is not confirmed, and abuse logs may be kept. The privacy policy says the same. | Founder |
| 2026-11-28 | §4 agent row and §5 rule 2: the model sorts the turn, the router is a second opinion, clinical wins when they disagree, and the server checks the words and the change values before the doctor sees them. Owner approved the sentence on 28 Nov 2026. | Founder |
| 2026-12-06 | §4 and §6: consult transcripts and notes drafted from consult audio are off, and no consult audio goes to an AI provider (browser-recording BR-2, `bvr-05`). Consult voice saved in the doctor's browser, kept by the doctor's choice with the patient's yes, is built and off until launch. Storage and replay only, so not a device. | Owner decision, recorded by `bvr-19` |

**Review this document** when a new feature reads patient data, when CDSCO, DPDP, or NMC rules change, before any marketing copy mentions AI and patients, and at least every quarter.

**Owner:** Founder. **Status:** `Active` — confirm with consultant and lawyer.
**Last updated:** 2026-11-28.
