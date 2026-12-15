# Price sheet — Clinic ₹1,999, Creator ₹3,499

**Date:** 14 Dec 2026.
**Status:** Prices chosen by the owner on 14 Dec 2026. Not applied. No doctor has heard them yet. Nothing on the site or in the billing code has changed.
**Still published:** ₹999 a month, 20 teleconsults included, ₹49 after that, cap ₹12,499. Home card and [`/pricing`](../../../frontend/app/pricing/page.tsx).
**Owner:** Founder (commercial). Track **G2** in [`tracks.md`](../../Work/Business/tracks.md).

**Start here for any pricing work.** This note replaces the prices, the AI add-on and the margins in [`NOTE-2026-12-04-flat-plans-repricing.md`](./NOTE-2026-12-04-flat-plans-repricing.md). That note still holds the reasons for flat plans, what is in each plan, the competitor prices and the list of files to edit when the sheet is applied.

---

## The sheet

| | Clinic | Creator |
|---|---|---|
| For | A doctor who is not on social media | A doctor who is on social media |
| Monthly | ₹1,999 (₹2,359 with GST) | ₹3,499 (₹4,129 with GST) |
| Yearly | ₹17,990 (₹21,228 with GST) | ₹34,990 (₹41,288 with GST) |
| Teleconsults | 20 a month | No count. Fair use about 150 a month |
| WhatsApp visit messages, from go-live | 2,000 a month | 2,000 a month |
| Voice recording in the doctor's browser | Free, no meter | Free, no meter |

Creator yearly is ten months' price. Clinic yearly is lower than that on purpose: it sits beside Eka Care's ₹16,999–18,749 a year.

**Add-ons, sold inside the app:** extra WhatsApp messages at ₹500 for 1,000, an extra doctor at another plan fee, and a custom quote above fair use.

**Dropped on 6 Dec 2026:** AI notes, transcripts and the ₹999 AI add-on. A live scribe is parked until after launch.

---

## How the prices were reached

| Date | Clinic | Creator | Why |
|---|---|---|---|
| 4 Dec | ₹1,499 | ₹2,499 | Flat plans replace the per-consult meter |
| 6 Dec | ₹1,999 | ₹2,999 | Monthly costs more, because competitors sell yearly only. Yearly stays the cheaper way to pay |
| **14 Dec** | **₹1,999** | **₹3,499** | Clinic is held because Eka Care is a direct comparison. Creator has no close match and its heaviest doctors kept under 50% |

₹2,499 for Clinic was considered on 6 Dec and twice on 14 Dec and not chosen. It is 60–75% above Eka Care's single-doctor plans. Monthly already costs more than yearly on this sheet (₹1,999 against about ₹1,499 a month), and monthly is how a doctor tries a brand they do not know.

**The test:** say ₹3,499 to the first five Creator doctors. If two or more stop at the price, go back to ₹2,999. Do this before the founding ten sign, because their price is locked for twelve months.

---

## What we keep

After the cost to serve and the 2.36% payment fee. Before GST, fixed bills, the owner's pay and tax.

| Doctor | Kept |
|---|---|
| Clinic, typical, monthly | ₹1,516 (76%) |
| Clinic, typical, yearly | ₹1,028 (69%) |
| Clinic, all 2,000 messages used, monthly | ₹1,421 (71%) |
| Clinic, all 2,000 messages used, yearly | ₹933 (62%) |
| Creator, typical, monthly | ₹2,576 (74%) |
| Creator, typical, yearly | ₹2,007 (69%) |
| Creator, 150 teleconsults and all 2,000 messages, monthly | ₹2,101 (60%) |
| Mix of 4 Clinic to 6 Creator, monthly | ₹2,152 (74%) |

With fixed bills of ₹26,000 a month, about 13 doctors cover the bills and about 62 leave the owner ₹1 lakh a month, all paying monthly.

Targets: keep about 70%, and no single doctor under 50%.

**Cost to serve used above:** Clinic ₹435 (WhatsApp ₹176, chart AI ₹150, 20 teleconsults ₹109). Creator ₹840, on a mix of 40, 120 and 200 teleconsults. Typical WhatsApp use is 1,300 messages: 20 patients a day, 26 days, half booked at 4 messages each and half walk-ins at 1.

**What could move these numbers**

- **Chart AI** at ₹150 a doctor is a guess. Doubling it takes the mix from 74% to 69%.
- **Handout videos** were added on 14 Dec and are not in these costs. About 500 views of a 50 MB video is 24 GB, about ₹210 at Supabase's $0.09 per GB beyond the plan's allowance. Uploaded videos need a monthly limit. YouTube links cost nothing.
- **Recording** must stay off on the live server. `RECORDING_MODE` defaults to `off` on `main`. The live setting has not been checked. Twilio recording every consult costs about ₹8.83 more per consult.

---

## WhatsApp

Cost: Meta's India utility rate is about ₹0.115, or ₹0.14 with GST. 2,000 messages cost about ₹270. A pack of 1,000 costs about ₹136 and leaves about ₹350 after the payment fee. Meta charges for reminders and prescriptions even after the patient has replied ([Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), read 14 Dec 2026).

A booked in-clinic visit uses about 4 messages and a walk-in uses 1, the prescription. A video visit can use up to 7. Check these against real counts.

**Decided by the owner on 14 Dec 2026**

1. **One Axolem number sends for every clinic**, with the clinic's name in every message. On a doctor's own number Meta bills the doctor directly ([Meta partners](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview)), so included messages and packs would not work.
2. **One count.** Follow-up reminders are inside the 2,000.
3. **No recalls or camp promotions in packs.** Meta would probably class them as marketing, about ₹0.86 plus GST each, against a pack price of ₹0.50.

4. **2,000 messages a month in both plans**, down from 3,000. It covers about 30 patients a day, so a normal clinic does not reach it. The most it can cost us is about ₹270.

| Included | Enough for | Most it costs us | Clinic kept, monthly | Clinic kept, yearly |
|---|---|---|---|---|
| 100 | 1–2 patients a day | ₹14 | 84% | 79% |
| 1,000 | 15 a day | ₹136 | 78% | 71% |
| **2,000** | **30 a day** | **₹271** | **71%** | **62%** |
| 3,000 | 46 a day | ₹407 | 64% | 53% |

The program rules are WA-1 and WA-8 in [`whatsapp/v1.md`](../../Work/Product%20plans/whatsapp/v1.md).

---

## What others charge

From the vendors' own pages on 14 Dec 2026, before GST. Check each one before quoting it to a doctor.

| | One doctor | WhatsApp included | Extra messages |
|---|---|---|---|
| [OPDly](https://opdly.com/pricing) | ₹499 a month, billed yearly | 300 free. Its blog says this plan has none | ₹0.20 each |
| [Doccure](https://doccure.io/in/pricing/) | ₹749 a month yearly, ₹899 monthly, video included | 300 a month | ₹299 for 1,000 |
| [NexOPD](https://www.nexopd.com/pricing) | ₹999 monthly | Included, number not stated | Not stated |
| [Medisray](https://medisray.com/pricing) | ₹1,999 monthly, ₹15,999 a year, beta prices | 200 or 600 a month. Its page says both | ₹249 for 1,000 |
| [Eka Care](https://www.eka.care/practice-management/plan-pricing) | ₹16,999–18,749 a year, yearly only | Reported as 100 a month | ₹1 each |

We do not compete with the ₹499–999 products on price. The case for paying more is that a doctor built this for a real OPD. That is untested: try the free plans of Doccure and NexOPD with made-up prescriptions. If doctors object to ₹500 for 1,000 messages, lower the pack price first.

---

## Still open

1. The prices are untested with doctors.
2. What happens when a Clinic doctor goes above 20 teleconsults. Suggested: move to Creator after two months over.
3. Whether the whole fee is waived for the founding ten's three months.
4. A monthly limit for uploaded handout videos.
5. The accountant's answer on GST.

---

**Last Updated:** 2026-12-14
