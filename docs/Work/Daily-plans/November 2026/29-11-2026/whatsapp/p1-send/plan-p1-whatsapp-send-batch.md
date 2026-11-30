# Plan p1 — WhatsApp: send

## 29 Nov 2026 — Batch `whatsapp` / `p1-send` (`wam-04`…`wam-10`)

> **Status:** ⏳ Planned 29 Nov 2026.
> **Production:** yes, but only dummy patients and team phones get WhatsApp until WA-12 clears. Render keeps the test number until `wam-16`.
> **Prior phase:** [`../p0-setup/`](../p0-setup/plan-p0-whatsapp-setup-batch.md). Only `wam-02` step 2 (test number and token) is needed to start.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/whatsapp/v1.md). Inherit WA-1…WA-16.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p1-whatsapp-send.md`](./Tasks/EXECUTION-ORDER-p1-whatsapp-send.md)
> **Implementer:** owner's choice. Tasks marked *owner review* touch a migration, consent, a webhook, or the channel order. The owner reviews them before merge.

---

## Why this phase

The plumbing every WhatsApp message needs, before any visit message moves over:

- **A sender for any template.** Today the only one sends login codes (`meta-whatsapp-auth-otp-service.ts`).
- **Phone numbers with a country code.** The Instagram intake saves bare 10-digit numbers (`extract-patient-fields.ts` `normalizePhone`). Twilio and Meta both reject that format. This also fixes SMS for later.
- **Opt-in.** Meta requires it, and so does COMPLIANCE §C. We record nothing like it today. The booking page has one general consent box (`book-consent`).
- **The truth about delivery.** Today "sent" means "the provider accepted it", and it lives only in logs.
- **A webhook.** Meta reports delivered, read, and failed through it, and sends STOP and Confirm through it.
- **The channel order.** `dispatchFanOut` sends SMS and email at once (`notification-service.ts` ~L1119). WA-4 makes it WhatsApp and email, with SMS as the fallback.

Two copy bugs ride along in `wam-09`, because they are in the same send path. The 24h reminder tells patients to "Reply in this thread" (`dm-copy.ts` ~L1368–1384), which nobody reads on email or SMS. And SMS gets literal `**` marks (`notification-service.ts` ~L1132).

---

## How it works

```
 a send (reminder, booking, prescription)
   │
   ├─ resolve channels: phone (+91 format) · email · WhatsApp opt-in      wam-04, wam-05
   ├─ WhatsApp, if opted in ──▶ template sender ──▶ Meta                  wam-04
   │                              └─ message record: accepted              wam-07
   ├─ email, as today
   └─ SMS only if no opt-in, or WhatsApp failed                            wam-09

 Meta ──▶ webhook (signature, idempotency)                                 wam-08
   ├─ status: delivered · read · failed ──▶ message record                 wam-07
   │                    failed ──▶ SMS fallback                            wam-09
   ├─ STOP ──▶ opt-out                                                      wam-05
   ├─ Confirm tap ──▶ hand-off point for wam-12
   └─ any other text ──▶ one auto-reply per 24 h, text not stored           wam-08
```

---

## Decision lock

Inherit WA-1…WA-16. Phase-local:

| ID | Decision |
|---|---|
| **WS-1** | **One sender for all templates.** The login-code sender becomes one case of it. The replay-code flow keeps working, and keeps its SMS fallback (`video-replay-otp-delivery.ts`). |
| **WS-2** | **Phone format at send time.** Every send to a patient phone formats it to `+91…` first. A 10-digit Indian mobile gets `+91`. A number already with a country code is kept. Anything else is skipped as "no recipient". Stored numbers are not rewritten in this phase. |
| **WS-3** | **Opt-in belongs to the patient, per doctor.** It is recorded on the doctor's patient record, the same way patient identity is per doctor today. Opting out with one doctor does not opt out with another. STOP on the shared number opts that phone out with every doctor, because the patient cannot tell which clinic the number belongs to. |
| **WS-4** | **The message record is metadata only.** Moment, channel, template, status, error code, Meta's message id, and times, linked to the appointment or prescription. No text, no phone. Doctors read their own rows. Writes are server only. |
| **WS-5** | **The webhook stays separate from the receptionist.** It is its own route. It never enters the channel-adapter pipeline (`workers/channels/`). `WHATSAPP_ENABLED` stays off (WA-11). |
| **WS-6** | **The SMS fallback waits for the status.** If Meta rejects the send outright, SMS goes at once. If Meta accepts and later reports failed, SMS goes then. No SMS goes on silence. |
| **WS-7** | **A kill switch.** One validated config value turns WhatsApp sending off without a deploy. Sends then behave exactly as before this phase (email, and SMS when configured). |

---

## Acceptance gate

- [ ] A dummy patient, booked on the booking page with the WhatsApp box ticked and a team phone number, gets the 24h reminder on WhatsApp from the test number, and by email
- [ ] The message record shows accepted, then delivered, then read, from the webhook
- [ ] The same patient with the box unticked gets email only, and no WhatsApp
- [ ] Replying STOP opts the phone out. The next send skips WhatsApp. The patient gets one confirmation that they are opted out.
- [ ] Any other text gets one auto-reply, and a second text within 24 hours gets none. The text appears in no log and no table.
- [ ] A template send that Meta rejects (a wrong template name in a test) records failed, and with SMS configured in a test would send SMS. In production SMS stays unconfigured, and the record says SMS was skipped.
- [ ] A bare 10-digit number reaches WhatsApp as `+91…`
- [ ] The replay code still arrives (WhatsApp when its template is approved, SMS fallback otherwise)
- [ ] The kill switch off puts every send back to the pre-phase behaviour
- [ ] Webhook: a bad signature gets 401, a repeated event is processed once, and no payload is stored or logged

---

## Scope Guard — DO NOT TOUCH

- The pre-visit ladder's stages, timings, and stamps (WA-15). This phase changes only which channels a send uses.
- No new visit messages and no prescription change. Those are Phase 2.
- No receptionist, no chat, no AI on WhatsApp (WA-11).
- No allowance or limit (Phase 3). Counting comes free from the message record.
- Ignore the numbered duplicate files (`* 2.ts` and so on). Do not edit or delete them. Whole-repo `tsc` errors from them are not a gate here. Report them.

---

## Owner decisions in this phase

1. **Opt-in wording** on the booking page and for the desk. `wam-06` proposes it and the owner approves. Counsel may change it later (`wam-01`).
2. **Auto-reply wording.** `wam-08` proposes it and the owner approves.
3. **Locked Decision 4 change.** WA-4 is accepted (29 Nov 2026). `wam-09` updates the docs that state the old rule.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`wam-04`](./Tasks/task-wam-04-template-sender.md) | Template sender and phone format | M | wam-02 step 2 | owner |
| [`wam-05`](./Tasks/task-wam-05-opt-in-record.md) | WhatsApp opt-in record | M | — | owner (migration) |
| [`wam-06`](./Tasks/task-wam-06-opt-in-capture.md) | Opt-in on the booking page and desk | M | wam-05 | owner (consent wording) |
| [`wam-07`](./Tasks/task-wam-07-message-record.md) | Message record | M | — | owner (migration) |
| [`wam-08`](./Tasks/task-wam-08-webhook.md) | WhatsApp webhook | L | wam-04, wam-05, wam-07 | owner (webhook) |
| [`wam-09`](./Tasks/task-wam-09-channel-order.md) | Channel order and copy fixes | M | wam-04, wam-05, wam-07 | owner |
| [`wam-10`](./Tasks/task-wam-10-phase-1-gate.md) | Phase 1 gate | S | all above | — |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COMPLIANCE.md`](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (§C consent, §H webhooks, retention) · [`CONTRACTS.md`](../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [`DB_SCHEMA.md`](../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md)

---

**Last Updated:** 2026-11-29
