# Launch pricing — rethink, not applied

**Date:** 3 Nov 2026.
**Status:** Parked. Read this, then pick a sheet. Nothing below is locked, and nothing on the site has changed.
**4 Dec 2026:** the ₹999 / 30 / ₹29 lean below is replaced by [`NOTE-2026-12-04-flat-plans-repricing.md`](./NOTE-2026-12-04-flat-plans-repricing.md), which is also not applied. The cost rebuild in this note still stands. **14 Dec 2026:** the current prices are in [`NOTE-2026-12-14-price-sheet.md`](./NOTE-2026-12-14-price-sheet.md).
**Still published:** ₹999 a month, 20 teleconsults included, ₹49 after that, cap ₹12,499. Home card and [`/pricing`](../../../frontend/app/pricing/page.tsx).
**Owner:** Founder (commercial). Track **G2** in [`tracks.md`](../../Work/Business/tracks.md).
**6 Dec 2026:** the transcript and recording lines below describe the old Twilio path. Transcription is off and Twilio records nothing, in code, not yet deployed; consult voice kept by the doctor's choice is free ([browser-recording plan](../../Work/Product%20plans/browser-recording/v1.md), BR-2, BR-11).

The August sheet is in [`PRICING_MODEL_DECISIONS.md`](./PRICING_MODEL_DECISIONS.md). This note does not replace it. It says why that sheet no longer matches the product we are about to launch, what a teleconsult actually costs on this product, and which numbers were leaned toward on 3 Nov.

---

## Why it was reopened

The ₹49 meter and the ₹12,499 cap were set in August for a product that answered Instagram messages. That bot is not in the launch. Meta refused messaging on 22 Oct 2026 (policy 5.7.5). The ₹36.46 "cost per consult" in the August doc includes about ₹15 of that bot's AI. Take the bot out and the cost falls by itself.

The launch is the five-step flow already on the home page, plus the chart help that is already built. A doctor will compare that with clinic software at ₹1,000–4,000 a month, and with WhatsApp video, which costs them nothing.

---

## What we are launching with

### The five steps

- **Content.** A board (Ideas, Chosen, Making, Ready). Script, caption, and clips stay on the post. A week plan. A note for the editor.
- **Booking.** One booking page. One fee for every visit, or a fee per service, with its own price for text, voice, and video. Name, age, and the reason for the visit come with the booking. Patients pay the doctor, into the doctor's own account, when a gateway is connected.
- **Consult.** Booked patients and walk-ins on one list. Desk check-in (vitals, history, labs, papers). Video, voice, or text. A text visit can move to a call. The chart stays open beside the call.
- **Record.** Chart, prescription templates on letterhead, PDF emailed to the patient, follow-up date, visit history.
- **Analysis.** Bookings counted on the post they came from. Visits completed, no-shows, revenue. Common diagnoses, medicines, and tests, and how many visits were online.

### AI that is already built, and cheap enough to leave inside the ₹999

- Chart shorthand turned into complaints, medicines, diagnoses, and tests.
- Lab reports read from a PDF or a photo into the chart.
- Service and fee suggestions during setup.
- Transcripts of recorded consults, English on Groq and Hindi / Hinglish on Deepgram.

This AI was not measured for this note. It is parse calls on a small model, not the message bot. Treat it as well under ₹1 a consult, and under about ₹150 a doctor a month even for a busy clinic, until `audit_logs` (`action = 'ai_classification'`) is queried. Do not sell it as an add-on.

### Do not sell yet

- **Message replies.** Refused 22 Oct.
- **WhatsApp reminders and prescriptions.** Planned 29 Nov 2026. Do not put them on the pricing page until go-live (`wam-16`, WA-16).
- **Auto-posting, and Instagram view counts.** Waiting on the review submitted 29 Oct. Meta's window ends 18 Nov. Last time the gap landed around 12 Nov.
- **AI visit notes written from the transcript.** Waiting on the health-data sitting (track L9).
- **Recording and transcripts as a promise.** The recording-consent policy is still a draft.
- **Not finished.** Editor login. The OPD token queue. The longer patient-history form. The booking page collects name, age, and reason only.

---

## What one teleconsult costs us

6 minutes, doctor and patient, rupee at **₹95.5 per US dollar** (the August 2026 rate locked in the decision log). Rates are the vendor cards already cited in [`PRICING_MODEL_DECISIONS.md`](./PRICING_MODEL_DECISIONS.md) § Cost inputs. This is a rebuild of that table for the launch product, not a new vendor quote.

### Recorded video or voice, today

Voice uses the same Twilio room as video, so it costs the same.

| Line | What it is | ₹ |
|---|---|---|
| Twilio room | $0.004 per person per minute × 2 × 6 min | 4.58 |
| Recording | Same rate. The code records every session. | 4.58 |
| Composition | $0.01 per composed minute. The Twilio hook `haloaid-consult-audio` still merges every recording. | 5.73 |
| Transcript | English on Groq, Hindi on Deepgram Nova-3. Blended. | 1.68 |
| Storage | Twilio media, rough, about ₹2. Compounds every day a recording is kept. | 2.00 |
| Chart AI | Guess. Not queried. | 0.25 |
| **Total** | | **~19** |

### After the one switch already queued

Track G3: watch one consult, then turn off the compose hook. Composition then runs only when someone presses play (planned at about 10% of consults, ~₹0.60). The rest of the table stays.

**About ₹14** per recorded video or voice consult.

### The other two shapes

- **Video or voice with recording off:** room only, about **₹5**.
- **Text:** no room, no recording, no transcript. Chart AI only. **Under ₹1.**

### What this replaces

| Figure | What it assumed | Use it? |
|---|---|---|
| ₹36.46 | August stack, including ~₹15 of message-bot AI, plus the old transcription blend | No. The bot is not launching. |
| ₹6.55 | LiveKit + no compose + R2 + Luna | No. LiveKit Ship has no agreement for health data. The compliant tier is $500 a month, which does not pay for itself until roughly 1,600 consults a month. Not the launch plan. |
| **~₹19, then ~₹14** | Twilio, hook still on, then hook off. Groq and Deepgram already the transcription path. | **Yes, until a real invoice says otherwise.** |

The August doc also put ~₹0.46 of WhatsApp templates and ₹1.16 of Razorpay (2.36% of our own ₹49) on every consult. WhatsApp was not a product on 3 Nov. It is planned from 29 Nov 2026; see *WhatsApp visit messages* below. The collection fee applies only if our invoice is collected on a rail that charges it. It is taken off in the margin section below, not baked into the ₹19.

### WhatsApp visit messages (added 29 Nov 2026)

The owner decided on 29 Nov 2026 that visit messages on WhatsApp are included in every plan, with no meter. That covers booking confirmation, the 24h reminder, check-in, "starting now", and the prescription. The fair-use ceiling is about 3,000 a month per doctor. Packs (₹500 for 1,000) pay only for extra messaging and for visit messages above the ceiling. Full rules: WA-8 and WA-16 in [`whatsapp/v1.md`](../../Work/Product%20plans/whatsapp/v1.md).

This is a cost **per doctor per month**, not per teleconsult. It grows with booked in-clinic visits, which never meter (rule 10 in [`PRICING_MODEL_DECISIONS.md`](./PRICING_MODEL_DECISIONS.md)). Meta's India utility rate is about ₹0.115 plus GST, about ₹0.14 a message. A booked visit uses about 4 messages. A walk-in gets the prescription only.

| Doctor | Booked visits a month | WhatsApp messages | Our cost a month |
|---|---|---|---|
| Light (10 a day) | ~260 | ~1,000 | ~₹140 |
| Average (20 a day) | ~520 | ~2,100 | ~₹290 |
| Busy (40 a day) | ~1,040 | ~4,200 (ceiling at ~3,000) | ~₹410 included, the rest from packs |

**Budget ₹150–400 per doctor a month.** Whatever base price this note settles on must cover it. On a ₹999 base, a busy in-clinic doctor's WhatsApp alone is about 40% of the fee. Check these numbers against real counts from the message record at the `wam-16` gate.

Competitors charge for it separately. Eka Care gives 100 credits a month and then ₹1 a message. HealthPlix reportedly includes credits on its top plan only. Doctors complain about it in reviews. Including it is a selling point, and it has a price.

---

## What the month costs before any doctor

| Item | About | Note |
|---|---|---|
| Render, two services | ₹1,340 | $7 each. Frontend and backend. |
| Supabase Pro | ₹2,390 | $25. The free plan's data limit is what blocked Google sign-in in the week of 2 Nov. Budget Pro before launch. |
| Email, SMS login codes, domain, hosted Redis | ⟨fill⟩ | Redis for the background jobs is not priced here. |
| Hosting, together | ₹4,000–5,000 | |
| Accountant, GST, and cyber insurance | on top | The August doc put these at ₹5,500–13,000. Still the right band. |
| Everything except the build tools | ₹10,000–18,000 | |
| Cursor | ~₹11,000 | $118. A cost of building, not of serving a doctor. |

**About 5 doctors on the ₹999 base cover hosting.** About 12–18 cover the month once the accountant and the insurance are in.

---

## What stays, whatever the numbers become

These are already locked in the decision log. This note does not reopen them.

1. A flat fee per teleconsult. Never a percentage of what the patient paid.
2. We are never in the patient's money. The doctor pays us on a separate monthly invoice.
3. One rate for text, voice, and video. A price that changes with the kind of visit puts a price on a clinical decision.
4. Billed when the teleconsult actually happens. No-shows, cancellations, and in-clinic visits are free.
5. One published cap, the same for every practice.
6. The base is per doctor. Desk logins are free. In-clinic visits never meter.

---

## The sheets that were on the table, 3 Nov

### Still published

₹999, first 20 teleconsults included, ₹49 after, cap ₹12,499. The cap is reached at about the 255th teleconsult. With GST, which a doctor cannot claim back: ₹1,179, ₹58, and ₹14,749 at most.

Two reasons were given for ₹12,499 in August. "Cheaper than hiring a receptionist" depended on the bot answering patients at night. The ₹15,000 UPI AutoPay limit only says how high a bill can go before the bank asks the doctor to approve it again. It does not say the bill should sit just under that line.

### Leaned toward, then parked

On 3 Nov the lean was **₹999, first 30 included, ₹29 after**. The cap was picked twice:

- First: **₹5,999**, with a bigger plan offered above 300 teleconsults a month.
- Then: **₹3,999**. The founding-ten offer was kept (base waived for 3 months, price locked 12 months, in exchange for a case study and two introductions).

The same day: write it up and decide later. So both caps are recorded. Neither is the price.

A dearer base (₹1,499 with 50 included, ₹25 after, cap ₹4,999) was offered and not picked. So was a ₹25 meter with 40 included and a ₹4,999 cap. The August log already killed ₹25 as the walk-in rate while cost sat at ₹36. At a ₹19 cost it is no longer underwater, but it was not the lean.

### The sentence, if the ₹3,999 cap is the one

> ₹999 a month covers your clinic and your first 30 teleconsults. ₹29 each after that. Your bill never crosses ₹3,999.

With GST: **₹1,179**, **₹34**, and **₹4,719** at most. That maximum sits far under the ₹15,000 UPI AutoPay line.

The bill reaches ₹3,999 at the **134th** teleconsult (the 133rd is ₹3,986).

| Doctor's month | Published sheet | ₹29, cap ₹5,999 | ₹29, cap ₹3,999 |
|---|---|---|---|
| Clinic only | ₹999 | ₹999 | ₹999 |
| 30 teleconsults | ₹1,489 | ₹999 | ₹999 |
| 60 | ₹2,959 | ₹1,869 | ₹1,869 |
| 100 | ₹4,919 | ₹3,029 | ₹3,029 |
| 134 | ₹6,585 | ₹4,015 | **₹3,999** |
| 203 | ₹9,966 | **₹5,999** | ₹3,999 |
| 255 or more | ₹12,499 | ₹5,999 | ₹3,999 |

The ₹5,999 cap is reached at the 203rd teleconsult (the 202nd is ₹5,987).

### What a group of ten doctors would pay

The August mix: 6 doctors at 40 teleconsults, 3 at 120, 1 at 400. Ex-GST, per month.

| Sheet | The ten, together |
|---|---|
| Published ₹49 / ₹12,499 | ₹42,070 |
| ₹29 / cap ₹5,999 | ₹24,560 |
| ₹29 / cap ₹3,999 | ₹22,560 |

That drop is the price of a bill a small creator can say yes to. Most launch doctors, if they do teleconsults at all, will be in the 20–60 band, where the whole bill is ₹999 or just above it.

---

## Whether ₹29 still makes money

Profit here is on the **extra** teleconsult, after the 30 included in the base. Collection fee assumed at 2.36% of ₹29, which is ₹0.68, and only if that rail is how we collect. UPI AutoPay's own fee is ⟨confirm⟩.

| | Recorded video or voice, hook on (~₹19) | Hook off (~₹14) |
|---|---|---|
| Left from ₹29 after the fee and the cost | ₹9.32 | ₹14.32 |
| Share of the ₹29 | about 32% | about 49% |

A text consult, or a call with recording off, is almost all margin. The 32% is the expensive case, not the average.

### Where the cap stops paying for itself

If every teleconsult were recorded video, a doctor sitting on the cap costs more than they pay once volume passes:

| Cap | Hook on | Hook off | After a 2.36% fee on the invoice |
|---|---|---|---|
| ₹3,999 | about 210 | about 286 | about 205 / about 279 |
| ₹5,999 | about 316 | about 428 | about 308 / about 418 |

A normal mix of text and video stays profitable well past these lines. The all-video line is the one to plan against, because a doctor who blocks out teleconsult hours can fill them.

### The bigger-plan phone call

The August rule was: at 300 teleconsults for two months running, call and offer a committed plan, and treat 500 as the fair-use line. That was written for a cap that landed at 255.

- On the **₹5,999** cap the 300 line still sits before the all-video loss. Usable as it was.
- On the **₹3,999** cap the all-video loss starts near 210. A call at 300 is late. **Suggested line: 200.** Not confirmed.

The shape of a bigger plan (a committed volume, its own included block, its own cap, billed on e-NACH because UPI AutoPay cannot carry it) stays as written in the decision log. The rupee levels on that ladder were built off ₹12,499 and a ₹6.55 cost. Rebuild them only after this sheet is picked. Do not quote one before then.

---

## Founding ten

The offer was kept on 3 Nov: base waived for 3 months, price locked for 12 months, in exchange for a case study and two introductions. Never for nothing.

**A gap, if the new sheet is the one.** Waiving the ₹999 also drops the 30 included teleconsults, because those 30 are what the base pays for. A founding doctor would pay ₹29 from the first teleconsult. At 30 teleconsults that is ₹870 against a ₹999 base, so the waiver saves ₹129.

**Suggested, not confirmed:** during those 3 months the first 30 teleconsults are free as well, and ₹29 starts at the 31st, with the cap still on. The most it costs us is about 30 × ₹19 = **₹570** a doctor a month, and only if all 30 are recorded video.

---

## What to edit once a sheet is picked

Do not edit these until then. The website keeps showing ₹999 / 20 / ₹49 / ₹12,499.

- [`PRICING_MODEL_DECISIONS.md`](./PRICING_MODEL_DECISIONS.md) — the plan sentence, the worked examples, the cap-hit table, the founding-ten paragraph, the cost table (₹36.46 → ~₹19), and a Ruled-out note on why ₹49 / ₹12,499 were dropped for this launch. The bigger-plan line moves only if the ₹3,999 cap is the one.
- [`PRICING_AND_UNIT_ECONOMICS.md`](./PRICING_AND_UNIT_ECONOMICS.md) — the status line.
- [`frontend/app/pricing/page.tsx`](../../../frontend/app/pricing/page.tsx) — headline, examples table, the with-GST line, founding ten, and the "above 500" sentence.
- [`frontend/components/marketing/TrustAndPrice.tsx`](../../../frontend/components/marketing/TrustAndPrice.tsx) — the home card.
- [`PILOT_AGREEMENT.md`](./PILOT_AGREEMENT.md) — only if the founding-ten wording changes.
- Track G2 — the next action becomes saying the chosen sentence to the first doctor.

## Still open, on purpose

1. **Which cap.** ₹3,999 was the last pick. ₹5,999 was the first. Neither is locked.
2. **The phone-call line.** 200 is suggested for the ₹3,999 cap only.
3. **Founding ten.** The offer stays. Whether the 30 included teleconsults stay free during the waiver is unanswered.
4. **Redis, once the jobs are hosted.** ⟨fill⟩.
5. **Chart AI in rupees.** Guess, until the audit log is queried.
6. **The compose hook.** Still on. G3's next action is unchanged: one real consult, then turn the hook off. Until then use ~₹19, not ~₹14.
