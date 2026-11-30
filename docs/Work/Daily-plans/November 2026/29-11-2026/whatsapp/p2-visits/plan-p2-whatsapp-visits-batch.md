# Plan p2 — WhatsApp: visits

## 29 Nov 2026 — Batch `whatsapp` / `p2-visits` (`wam-11`…`wam-16`)

> **Status:** ⏳ Planned 29 Nov 2026.
> **Production:** yes. The switch to real patients happens only inside `wam-16`, after WA-12 clears and the owner says go.
> **Prior phase:** [`../p1-send/`](../p1-send/plan-p1-whatsapp-send-batch.md). Inherit WS-1…WS-7. Its gate `wam-10` must pass first.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/whatsapp/v1.md). Inherit WA-1…WA-16.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p2-whatsapp-visits.md`](./Tasks/EXECUTION-ORDER-p2-whatsapp-visits.md)
> **Implementer:** owner's choice. Tasks marked *owner review* touch a migration, the prescription path, or go-live.

---

## Why this phase

Phase 1 proved one message, the 24h reminder. This phase moves every visit moment to WhatsApp, lets the patient confirm, and sends the prescription. It also shows the doctor what arrived. After it, a patient can go from booking to prescription on WhatsApp alone.

```
 booked ─▶ visit_booked / visit_booked_prep                       wam-13
 T−24h  ─▶ visit_reminder  [Confirm] [View visit]                 wam-09 (p1), wam-12
                 └─ Confirm ─▶ "Confirmed by patient" for the doctor   wam-12
 T−30 / T−15 / T−5 ─▶ visit_checkin [Open waiting room]            wam-11
 T=0 / text consult ready ─▶ visit_starting [Join now]             wam-11
 prescription sent ─▶ rx_ready_link [View prescription]            wam-14
                      rx_ready_pdf (PDF attached, after counsel)   wam-14
 doctor ─▶ per visit: sent · delivered · read · failed · not on WhatsApp   wam-15
```

---

## Decision lock

Inherit WA-1…WA-16 and WS-1…WS-7. Phase-local:

| ID | Decision |
|---|---|
| **WV-1** | **One template per kind of moment, not per stage.** `visit_checkin` serves T−30, T−15, and T−5. The time label carries the difference. Stage stamps stay as they are (WA-15). |
| **WV-2** | **Confirm is the patient's word, not a booking state.** A Confirm tap records when the patient confirmed attendance. It does not change the appointment's status. The desk and doctor see it. A cancel or reschedule clears it. |
| **WV-3** | **Changing a visit.** The "View visit" button opens the visit page. The visit page shows the clinic's contact for changes. A self-serve change from the visit page is in scope only if the booking page's change mode can work from the visit token without new auth. Otherwise it becomes a follow-up. |
| **WV-4** | **Prescription modes.** A validated config value picks `link` or `pdf`. It defaults to `link`. `pdf` cannot be turned on until counsel's read is recorded (WA-7, WA-12). The owner flips it. |
| **WV-5** | **Prescription link life.** The patient prescription link lives 24 hours today (`PRESCRIPTION_SHARE_LINK_TTL_SECONDS`). WhatsApp patients return to it days later. The expired page already offers "request a new one". Owner decision below. |
| **WV-6** | **The doctor sees status, not content.** Per visit: each message's moment, channel, and status. No text. "Not on WhatsApp" when the patient never opted in. |

---

## Acceptance gate

- [ ] A dummy patient books on the booking page with WhatsApp ticked and gets `visit_booked` (or `visit_booked_prep` when the clinic uses the form). A desk booking does the same.
- [ ] The 24h reminder arrives. Tapping Confirm shows "Confirmed by patient" on the doctor's and desk's day view within a minute, and the patient gets a short thanks.
- [ ] The check-in message arrives at T−30, T−15, and T−5, and is skipped while the patient is in the waiting room, exactly as the ladder does today
- [ ] "Starting now" arrives at T=0. A text consult's "ready" message arrives on WhatsApp.
- [ ] The doctor sends the prescription. The patient gets `rx_ready_link`, opens it, and downloads the PDF. Email still carries the PDF.
- [ ] With `pdf` mode switched on in a test environment, the PDF arrives in the chat. Production stays on `link` until counsel's read.
- [ ] The doctor's visit view shows each message's status, and "Not on WhatsApp" for the unticked patient
- [ ] Every template exists in English, Hindi, and Punjabi, and a Hindi-language dummy conversation gets Hindi templates
- [ ] Go-live (`wam-16`): counsel's read is recorded, the owner says go, and Render moves to the real number

---

## Scope Guard — DO NOT TOUCH

- The ladder's stages, timings, and stamps (WA-15)
- No allowance or limit (Phase 3)
- No chat, receptionist, or AI on WhatsApp (WA-11)
- Patient sends left on SMS and email in v1 (see `wam-09` §3.3): consultation link at booking, payment confirmation, replay notice, chat history, OPD mode change
- Ignore the numbered duplicate files. Do not edit or delete them.

---

## Owner decisions in this phase

1. **Prescription link life (WV-5).** Proposed: 30 days for links sent on WhatsApp, with the existing "request a new one" after that. The owner decides. Counsel may weigh in.
2. **PDF mode (WV-4).** The owner flips it after counsel's read.
3. **Go-live (`wam-16`).** The owner says go, after the gate walk and counsel's read.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`wam-11`](./Tasks/task-wam-11-previsit-on-whatsapp.md) | Every pre-visit message on WhatsApp | M | wam-10 | — |
| [`wam-12`](./Tasks/task-wam-12-confirm-and-change.md) | Confirm and change from the reminder | M | wam-10 | owner (migration) |
| [`wam-13`](./Tasks/task-wam-13-booking-confirmation.md) | Booking confirmation on WhatsApp | S | wam-10 | — |
| [`wam-14`](./Tasks/task-wam-14-prescription-on-whatsapp.md) | Prescription on WhatsApp | M | wam-10 | owner |
| [`wam-15`](./Tasks/task-wam-15-delivery-status-for-doctor.md) | Delivery status for the doctor | M | wam-10 | — |
| [`wam-16`](./Tasks/task-wam-16-phase-2-gate.md) | Phase 2 gate and go-live | S | all above, wam-01 answer | owner |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COMPLIANCE.md`](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) · [`CONTRACTS.md`](../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [`FRONTEND_STANDARDS.md`](../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md)

---

**Last Updated:** 2026-11-29
