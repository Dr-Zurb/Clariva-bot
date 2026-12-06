# Clinical AI — more features (owner review)

> **Status:** For the owner to think through. **Nothing here has tasks.** Parked 26 Nov 2026.
> **Active now:** the AxoAid agent in the record, [`p1-agent`](../../Daily-plans/November%202026/26-11-2026/clinical-ai/p1-agent/plan-p1-clinical-ai-agent-batch.md). Launch readiness runs separately and stays active: [`launch-readiness/`](../../Daily-plans/November%202026/26-11-2026/launch-readiness/README.md).
> **Product plan:** [`v1.md`](./v1.md) · **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Old drafts:** [`_parked/`](../../Daily-plans/November%202026/26-11-2026/clinical-ai/_parked/README.md). Written before the agent became phase 1. Use them as notes, not as tasks.

On 26 Nov 2026 the owner made the agent the first clinical AI phase and asked for everything else in one list to think about before any more task files are written. This is that list.

---

## 1. Decide soon: a live privacy gap

This is not a new feature. It is how the product works in production today.

| ID | What | Why it matters now | Options |
|---|---|---|---|
| `cai-47` | **Dictation in the describe-visit bar** | The mic uses the browser's speech recognition. In Chrome that sends the doctor's spoken words, often including patient details, to Google, with no terms recorded for that use. | (a) Keep the mic, show the doctor a one-time notice, and make it opt-in per doctor. (b) Hide the mic until dictation runs on a provider with recorded terms (`cai-48`). |

The other live gap, AI parsers sending patient names to OpenAI (`cai-46`), is now in `p1-agent` because the agent reuses those parsers.

**Suggestion:** decide `cai-47` alongside launch readiness, not after the agent. It is a one-line choice and a small change.

---

## 2. Free features (no licence needed)

These sit outside medical-device rules (REG doc §4) because they write down, translate, find, or show what the doctor or the record already holds. The doctor approves anything that reaches a patient.

### Suggestion standard

| ID | Feature | What it does |
|---|---|---|
| `cai-04` | One suggestion standard | One way to show every AI suggestion in the record: marked, with its source, decided item by item, never saved on its own, audited without its value. |

**Think about:** the agent's change-set review (`cai-54`) may become this standard. If it does, `cai-04` shrinks to moving the four older proposal flows (describe-visit bar, ICD proposal, complaint refine, lab verify) onto it.

### Writing for patients and other doctors

| ID | Feature | What it does |
|---|---|---|
| `cai-49` | Patient's preferred language | Store it on the patient. Everything below uses it. |
| `cai-50` | Medicine instructions in the patient's language | Reviewed, fixed tables for the structured fields (dose, frequency, timing). AI only for free text, shown to the doctor before Send. |
| `cai-51` | Visit summary in the patient's language | Summarises the doctor's own decisions. Previewed by the doctor, sent only on Send, adds nothing. |
| `cai-07` | Advice drafts by condition and language | Drafts from the doctor's own advice and templates for common conditions. |
| `cai-08` | Translate the doctor's advice | The doctor's words into the patient's language. |
| `cai-09` | Referral letters | A letter built from the record and the doctor's referral note. |
| `cai-10` | Certificates | Fitness, sickness, and similar certificates from the doctor's entries. |

**Think about:**
- Translation errors in medicine instructions are a patient-safety risk. Which languages first, and who reviews the fixed tables?
- Telemedicine Guidelines §5.4: AI must not counsel the patient. Everything here is sent by the doctor, as the doctor's message.
- Which of these doctors ask for most? Most of them could also run through the agent ("write a referral to cardiology").

### Finding things in the record

| ID | Feature | What it does |
|---|---|---|
| `cai-12` | Ask the record | "Last HbA1c?" Answers from stored values with a link to the source. |
| `cai-13` | Trends and timeline from chart mode | Shows stored values over time. No interpretation. |
| `cai-14` | Record reader for documents | Old prescriptions and lab PDFs into fields, values as written, verified by the doctor. |
| `cai-15` | Record reader for photos | The same for photos. Off today because a photo carries the patient's name and cannot be masked (CA-8). |

**Think about:** the agent's read-back already covers part of `cai-12` for the current draft. Ask the record extends it to past visits.

### Scribe: notes from speech

| ID | Feature | What it does |
|---|---|---|
| `cai-17` | Speech provider evaluation | Choose a provider with recorded terms, Indian accents, Hindi and Marathi, and a fair price. |
| `cai-48` | Dictation on the chosen provider | Moves the describe-visit mic off the browser. Closes `cai-47` for good. |
| `cai-18` | In-clinic capture | Recording in the clinic room, with the patient's consent. |
| `cai-19` | Notes from what was said | Writes down only what was said. Anything inferred is a marked suggestion. |
| `cai-20` | Prescription from what the doctor said: harden | The existing "fill from my words" path, made reliable. |
| `cai-21` | Scribe eval | Measures omissions and inventions on dummy consults. |

**Think about:** in-clinic recording needs patient consent every time, and doctors may not like a phone on the desk. Teleconsults are the easier start because the audio already exists.

*6 Dec 2026:* no longer true. Teleconsult audio is not sent to any AI provider (`bvr-05`, in code, not yet deployed), and notes from a recording are dropped ([browser-recording plan](../browser-recording/v1.md), BR-2). Saved consult voice is for the record only. A live scribe is parked until after launch.

---

## 3. New ideas from planning the agent

No drafts yet.

| Idea | What it does | Needs first |
|---|---|---|
| Voice into the agent | Talk to AxoAid in the record instead of typing. | `cai-17` and `cai-48`: a speech provider with recorded terms (AG-11). |
| Describe-visit bar on change sets | The bar's AI results use the agent's change-set review, so there is one way to accept AI edits. | `p1-agent` live and stable (AG-10). |

---

## 4. Licensed features (not in production before the licence)

The director's decision of 26 Nov 2026 stands: **no unlicensed decision support** (REG-2). These may be built only in staging, locked out of production in code, with no demos before the test licence (REG doc §5 rules 10–11).

| Draft | IDs | What |
|---|---|---|
| Lock | `cai-31`…`34` | The licence lock in code, a staging environment, synthetic patients and cases. |
| Quality system | `cai-23`…`30` | Development plan, risk management, change control, software inventory, complaints and adverse events, intended use, validation plan, consultant pack. |
| Class A | `cai-35`…`39` | Guideline source library, AI clinical summary, guideline options with citations, validation. Registration route. |
| Class B | `cai-40`…`45` | Drug knowledge source, interaction, allergy, and dose checks, differential and next-test suggestions, test licence and clinical-investigation protocol. Licence route. |

**Think about:**
- The existing allergy and drug-interaction **Safety check** is already treated as decision support (REG-12). It is the first question for the consultant.
- Would a licensed drug-database partner be cheaper than building `cai-40`…`41`?
- Is Class A worth the registration work given the director's view that doctors use AI only occasionally?

---

## 5. Retired IDs

`cai-06`, `cai-11`, `cai-16`, and `cai-22` were the gates of the parked phases. When a feature is promoted, its new phase gets a new gate. Retired IDs are not reused.

---

## How to promote a feature

1. Pick one group, not the whole list.
2. Read the current code again. The drafts describe the code on 26 Nov 2026.
3. Plan a new phase folder in the day's plan (next is `p3`; `p2` is `p2-conversation`, 28 Nov 2026). Reuse the feature's `cai-` ID; new tasks continue from `cai-71` (`cai-58`…`62` went to the p1 visit chat rework and `cai-63`…`70` to p2, 28 Nov 2026).
4. Delete the draft from `_parked/` once the new task file exists, and move the row here to "Promoted" below.

### Promoted

| Date | ID | Phase |
|---|---|---|
| 2026-11-26 | `cai-01`, `cai-02`, `cai-03`, `cai-05`, `cai-46` | `p1-agent` (foundation the agent needs) |

---

**Last updated:** 2026-11-26.
