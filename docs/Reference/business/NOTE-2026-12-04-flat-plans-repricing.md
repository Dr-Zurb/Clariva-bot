# Flat plans — the 4 Dec price sheet, prices replaced

> **14 Dec 2026: do not use the prices, the AI add-on or the margins below.** The current sheet is Clinic ₹1,999 and Creator ₹3,499: [`NOTE-2026-12-14-price-sheet.md`](./NOTE-2026-12-14-price-sheet.md). The reasons for flat plans, the plan contents, the competitor prices and the list of files to edit still stand.

**Date:** 4 Dec 2026.
**Status:** Chosen by the owner on 4 Dec 2026 as the working sheet. Not applied. The levels are untested. Nothing on the site, in the billing code, or in the decision log has changed.
**Still published:** ₹999 a month, 20 teleconsults included, ₹49 after that, cap ₹12,499. Home card and [`/pricing`](../../../frontend/app/pricing/page.tsx).
**Owner:** Founder (commercial). Track **G2** in [`tracks.md`](../../Work/Business/tracks.md).

This note replaces the ₹999 / 30 / ₹29 lean in [`NOTE-2026-11-03-launch-repricing.md`](./NOTE-2026-11-03-launch-repricing.md). That note's cost rebuild still stands and is used below. The August sheet and its reasons are in [`PRICING_MODEL_DECISIONS.md`](./PRICING_MODEL_DECISIONS.md).

---

## The sheet

Two plans. A flat fee per doctor. No charge per consult, so there is no meter and no cap.

| Plan | Who it is for | Monthly | Yearly (pay for 10 months, get 12) |
|---|---|---|---|
| **Clinic** | A doctor who is not on social media | ₹1,499 | ₹14,990 |
| **Creator** | A doctor who is on social media. This is the launch customer | ₹2,499 | ₹24,990 |

GST is extra, and a doctor cannot claim it back. Quote the number they pay:

| Plan | Monthly with GST | Yearly with GST |
|---|---|---|
| Clinic | ₹1,769 | ₹17,688 |
| Creator | ₹2,949 | ₹29,488 |

The sentence, for a doctor on social:

> ₹2,499 a month covers your content, your bookings, your clinic, and your teleconsults. We never charge per patient.

### What is in each plan

**Clinic**

- The booking page. Booked patients and walk-ins on one list. Desk check-in. Desk logins are free.
- The record, prescription templates on letterhead, the PDF to the patient, the follow-up date, visit history.
- Chart shorthand turned into complaints, medicines, diagnoses, and tests. Lab reports read from a PDF or a photo.
- WhatsApp visit messages, 2,000 a month from 14 Dec 2026, was about 3,000 (WA-8). Only from go-live (`wam-16`).
- The numbers: visits, no-shows, revenue, common diagnoses.
- 20 teleconsults a month. Text, voice, and video count the same.
- AxoAid help with the app.

**Creator** is everything in Clinic, plus:

- The content board, with the script, caption, and clips kept on the post, and the week plan.
- The editor login and the review rounds.
- Bookings counted on the post they came from.
- AxoAid for ideas, titles, and writing.
- Teleconsults without a count. Fair use is about 200 a month.

Instagram view counts join Creator if Meta approves them. Do not promise them. Auto-posting is covered in [`SOCIAL_AFTER_REVIEW.md`](./SOCIAL_AFTER_REVIEW.md).

This note does not decide when AxoAid is switched on for doctors.

**In both plans, and never an add-on:** prescriptions, the patient record, letterhead, desk logins, the basic numbers, and exporting the doctor's own data.

### The 20 teleconsults on Clinic

Suggested, not confirmed:

- A consult is never blocked.
- Above 20 in a month, the doctor sees a note.
- Above 20 for two months running, the doctor moves to Creator from the next month, with notice.

### Fair use on Creator

Suggested, not confirmed: at about 200 teleconsults a month for two months running, call the doctor and quote a custom plan. The custom plan keeps the shape of rule 8 in the decision log. Its rupee levels have to be rebuilt for this sheet. Do not quote one before then.

---

## Add-ons

Add-ons are sold inside the app. The pricing page shows the two plans and one line:

> Optional add-ons, such as extra WhatsApp messages, are available inside the app.

The doctor turns an add-on on in Settings. It appears on the next monthly invoice. There is no separate checkout.

| Add-on | Price | Status |
|---|---|---|
| **AI**: recording, transcripts, AxoAid in the record, AI visit notes | ₹999 a month | Not for sale yet. See below |
| **Extra WhatsApp messages** | ₹500 for 1,000 | Decided 29 Nov 2026 (WA-8). From go-live |
| **Extra doctor** | Another plan fee | Rule 9 in the decision log |
| **Above fair use** | Custom quote | Rule 8 in the decision log |

Only the AI add-on is new.

**The test for an add-on:** it costs us money each time it is used, or only some doctors need it. Anything cheap that every doctor expects stays in the plan.

**Why the AI add-on is not for sale yet:** the recording-consent policy is a draft. The scribe is parked. AxoAid in the record did not pass `cai-57` on the 28 Nov 2026 walk. Its allowance is not set (see "What has to change").

> **6 Dec 2026 (owner, [browser-recording plan](../../Work/Product%20plans/browser-recording/v1.md)):** recording leaves the AI add-on. Consult voice is saved in the doctor's browser, only with the patient's yes, and kept only when the doctor ticks keep. It is free, with no meter (BR-11). Transcripts and AI visit notes from a recording are not offered (BR-2). So the AI add-on line above no longer covers recording, transcripts or AI visit notes. Browser recording is built and off until launch. The ₹14.26 recorded row below is the old Twilio cost; a browser recording costs our storage only (`bvr-03` measures the size).

**One gap to watch:** a clinic doctor who is not on social but does more than 20 teleconsults a month has to move to Creator. If real doctors ask, a "teleconsults without a count" add-on for Clinic would fix it. It is not priced and not built.

---

## Billing periods

Monthly and yearly. No three-month or six-month term.

- Monthly lets a doctor try a new brand without a commitment.
- Yearly is how Eka Care and HealthPlix sell, and it brings a year of cash at the start.
- Every extra term is another price to explain and to build, and its discount pulls doctors away from yearly.

Creator yearly is ₹29,488 with GST. That is above the ₹15,000 UPI AutoPay line, so the bank asks the doctor to approve the payment. If doctors say the yearly payment is too much at once, add a six-month term then. Not before.

---

## Why flat plans

**The cap and our cost pull in opposite directions.** Our cost for a recorded video consult is charged by the minute, about ₹14 each. On 4 Dec the owner costed 100 doctors at 50 teleconsults a day. Each doctor cost about ₹19,200 a month against a cap of ₹3,999 or ₹12,499. On a capped meter the busiest doctors are the ones that lose money.

**Doctors already buy software at a flat price.** No comparable product charges per consult unless it also brings the patient.

**The premium sits on Creator.** A clinic-only doctor gets nothing from the content board and compares Clinic with Eka Care. A doctor on social compares Creator with a marketplace that takes a share of every paid session.

### What doctors pay today

Checked 4 Dec 2026. Only the Eka Care figure is from the vendor's own page. The rest are from comparison sites and vendor blogs. Check each one before quoting it to a doctor.

| What they buy | Price | Examples |
|---|---|---|
| Clinic software | ₹1,000–1,600 a month, usually paid yearly | Eka Care ₹16,999–18,749 a year. HealthPlix ₹12,000–18,000 a year. Practo Ray ₹999–1,999 a month |
| Software with teleconsults and AI | ₹2,400–3,600 a month | Patient Square ₹2,399–2,999. Treatlly ₹2,999 plus ₹599 for video |
| AI note-writing tools alone | ₹700–2,000 a month | Patient Square ₹1,599. Vivalyn ₹1,499 |
| Marketplaces that bring the patient | 10–30% of each fee | Practo 20–30%. GeraClinic 15%. Topmate 10% plus payment fees |
| An agency running the doctor's social | ₹15,000–45,000 a month | Agency quotes. That buys a person doing the work, which the board does not |

There is no data on what doctors would pay for this bundle. These are other products' prices used as a guide.

---

## What it costs us, and what each plan keeps

Costs are from the 3 Nov note: a 6-minute consult, doctor and patient, ₹95.5 to the US dollar. The Twilio compose hook is off, so a playable file is made only when someone presses Listen.

| Input | ₹ | Note |
|---|---|---|
| Teleconsult, not recorded | 5.43 | Room 4.58, join-link SMS about 0.60, chart AI 0.25. The SMS and AI figures are estimates |
| Teleconsult, recorded | 14.26 | Adds recording 4.58, storage 2.00, transcript 1.68, playable file 0.57 |
| WhatsApp visit messages | 140–420 a doctor a month | 3 Nov note. 420 is the 3,000 ceiling |
| Chart AI | up to 150 a doctor a month | A guess. Not measured |

**Clinic at ₹1,499**

| Doctor | Our cost | Kept |
|---|---|---|
| Average clinic, 20 teleconsults | ₹549 | ₹950 (63%) |
| Busy clinic, WhatsApp at the ceiling | ₹679 | ₹820 (55%) |

**Creator at ₹2,499**, with recording off

| Teleconsults a month | Our cost | Kept |
|---|---|---|
| 40 | ₹657 | ₹1,842 (74%) |
| 120 | ₹1,092 | ₹1,407 (56%) |
| 200 | ₹1,526 | ₹973 (39%) |
| 300 | ₹2,069 | ₹430 (17%) |
| About 380 | ₹2,499 | Nothing |
| 120, all recorded | ₹2,151 | ₹348 (14%) |

**AI add-on at ₹999.** Each recorded consult adds ₹8.83 at today's rates. AxoAid in the record is not in this figure because it has not been measured.

| Recorded consults a month | Added cost | Kept |
|---|---|---|
| 30 | ₹265 | ₹734 (73%) |
| 60 | ₹530 | ₹469 (47%) |
| 100 | ₹883 | ₹116 (12%) |
| About 113 | ₹999 | Nothing |

These percentages are on the monthly price. A yearly plan is a sixth cheaper: Creator on yearly is ₹2,082 a month.

**Covering the month.** The 3 Nov note puts the month, without the build tools, at ₹10,000–18,000. After a 2.36% collection fee, that is 6–10 Creator doctors at 40 teleconsults each, or 11–20 Clinic doctors.

**The 50-a-day doctor.** At 1,300 teleconsults a month the cost is about ₹7,600 with recording off and about ₹19,100 with it on. This doctor is on a custom quote. Recording decides whether any sensible quote covers the cost.

---

## What has to change before this sheet is safe

1. **Recording off by default.** The code records every session today (`consultation-session-service.ts` calls `startAudioOnlyRecording`). On this sheet recording belongs to the AI add-on. With every consult recorded, a Creator doctor at 120 teleconsults keeps 14%.
   - *6 Dec 2026:* done in code, not yet deployed. `RECORDING_MODE` defaults to `off` and Twilio records nothing (`bvr-04`); transcription is off by default (`bvr-05`). The live check is `bvr-07`.
2. **Measure chart AI.** The ₹150 a doctor is a guess. Query `audit_logs` (`action = 'ai_classification'`).
3. **Set the AI add-on allowance from measured cost.** ₹999 pays for about 113 recorded consults before anything is kept, and the AxoAid cost is unknown. The daily limits already exist in config (`LIORA_DAILY_ASKS`, `CLINICAL_AI_DAILY_ASKS`).
4. **Cheaper video for heavy users.** Not needed for launch. Creator stops paying for itself near 380 teleconsults a month on Twilio.
5. **Billing.** The code makes one invoice per doctor per month (`doctor_invoices`, `plan_kind` standard or custom). Yearly plans and add-on lines are not built. The first doctors can be invoiced by hand.

---

## What stays from the decision log, and what changes

**Stays**

- Rule 1. Never a percentage of the consultation fee.
- Rule 2. We are never in the patient's money.
- Rule 3. The doctor pays us on a separate GST invoice. A yearly invoice is added beside the monthly one.
- Rule 4, in effect. No consult has a price, so no price changes with text, voice, or video. The 20 on Clinic count every kind the same.
- Rule 6. The invoice says technology, never commission.
- Rule 9. The fee is per doctor. Desk logins are free.
- Rule 10. In-clinic visits are never counted.

**Changes**

- Rule 5. Nothing is billed on a completed teleconsult, because there is no meter.
- Rule 7. There is no cap, because the bill is flat.
- Rule 8. A custom plan above fair use stays. Its ladder has to be rebuilt.

**Entries in "Ruled out" that this sheet reopens.** The owner reopened pricing on 4 Dec 2026.

- *Benchmarking price against EMR software.* Clinic is priced beside Eka Care on purpose. The receptionist-salary anchor depended on the message bot, which is not in the launch.
- *Published volume tiers.* These are two plans by kind of doctor, not volume buckets. The one count, 20 on Clinic, never blocks a consult.
- *A separate EHR SKU for physical clinics.* Clinic is the same product without the social tools. It is one brand and one app, and it is a second price.

**A conflict to settle.** The decision log says: "Documentation — prescriptions, notes, records. We never charge a doctor for practising safely." Prescriptions, notes, and records stay in both plans. Recording is in a paid add-on. Whether recording counts as documentation is the owner's call, with counsel if needed.

---

## Founding ten

The offer was: base waived for three months, price locked for twelve months, in exchange for a case study and two introductions. Never for nothing.

Suggested, not confirmed: on this sheet the base is the plan fee. A founding doctor on Creator at 40–60 teleconsults a month costs us about ₹660–770 a month while the fee is waived.

---

## What to edit once the owner says apply

Do not edit these until then. The website keeps showing ₹999 / 20 / ₹49 / ₹12,499.

- [`PRICING_MODEL_DECISIONS.md`](./PRICING_MODEL_DECISIONS.md) — the plan section, the worked examples, the locked rules that change, the fair-use and custom-plan section, the founding-ten paragraph, and the three Ruled-out entries above.
- [`PRICING_AND_UNIT_ECONOMICS.md`](./PRICING_AND_UNIT_ECONOMICS.md) — the status line.
- [`frontend/app/pricing/page.tsx`](../../../frontend/app/pricing/page.tsx) — the two plans, the with-GST line, the add-ons line, founding ten.
- [`frontend/components/marketing/TrustAndPrice.tsx`](../../../frontend/components/marketing/TrustAndPrice.tsx) — the home card.
- Billing code — yearly plans and add-on lines on the invoice.
- Settings — the add-on switches.
- The AxoAid guide in `backend/src/services/liora/guide/guide.ts`, when the pricing page or a Settings label changes.
- [`PILOT_AGREEMENT.md`](./PILOT_AGREEMENT.md) — the founding-ten wording.
- Track G2 — the next action.

---

## Still open

1. **The levels.** ₹1,499 and ₹2,499 are untested. Say the sentence to five doctors before applying.
2. **Founding ten.** Whether the whole plan fee is waived for three months.
3. **The 20 on Clinic.** What happens above it.
4. **Fair use on Creator.** 200 is suggested.
5. **The AI add-on.** Its price, its allowance, and when it can be sold.
6. **Recording.** Whether it can sit in a paid add-on, given the documentation rule.
7. **Terms.** Two months free on yearly, and whether a six-month term is needed.
8. **The custom-plan ladder.** Not rebuilt.
9. **A practice with several doctors.** Each pays a plan fee. Whether one practice can mix Clinic and Creator is not decided.
10. **Chart AI and AxoAid in rupees.** Guesses until measured.

---

## Sources

Checked 4 Dec 2026.

- [Eka Care plan pricing](https://www.eka.care/practice-management/plan-pricing) — vendor page.
- [HealthPlix on Capterra India](https://www.capterra.in/software/1044180/healthplix) and [a 2026 comparison](https://ayuapp.com/general/ai-prescription-software-india-2026).
- [Practo Ray, compared by Exahealth](https://www.exahealth.com/blogs/practo-alternatives-for-clinics).
- [Teleconsult software, Patient Square](https://patientsquare.com/in/blog/best-teleconsultation-software-doctors-india/) and [Treatlly](https://treatlly.com/online-consultation-software).
- [AI scribe pricing, Patient Square](https://patientsquare.com/in/blog/ai-medical-scribe-vs-transcription-cost-india/) and [Vivalyn](https://www.vivalynlabs.com/medscribe/pricing).
- [GeraClinic](https://geraclinic.com/telemedicine-jobs-in/india) and [Topmate fees](https://topmate.io/blog/how-to-sell-digital-products-in-india).
- Social agencies: [upGrowth](https://upgrowth.in/social-media-management-pricing/), [Doctors Branding](https://doctorsbranding.online/blog/healthcare-marketing-cost-india/), [DoubleSure](https://www.doublesure.health/services/social-media-marketing-doctors).
- Practo's own terms on its 20–30% fee are quoted in the decision log.
