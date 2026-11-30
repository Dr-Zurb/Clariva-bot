# Plan p0 — WhatsApp: setup

## 29 Nov 2026 — Batch `whatsapp` / `p0-setup` (`wam-01`…`wam-03`)

> **Status:** ⏳ Planned 29 Nov 2026.
> **Production:** no code. Owner work in Meta and with counsel. Claude can guide each step and draft the wording.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/whatsapp/v1.md). Inherit WA-1…WA-16.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p0-whatsapp-setup.md`](./Tasks/EXECUTION-ORDER-p0-whatsapp-setup.md)
> **Runs alongside:** [`../p1-send/`](../p1-send/plan-p1-whatsapp-send-batch.md). Phase 1 needs only the test number from `wam-02` step 2 to start.

---

## Why this phase

Nothing can be sent until Meta has a WhatsApp account, a number, a token, and approved templates for Halo Aid. Only the owner can do these steps: they need the Meta business login, a card, and a phone. Meta reviews take from minutes to days, so they start first.

Where things stand on 29 Nov 2026 (`tracks.md` M2):
- Meta business verification passed on 13 Sep 2026 (portfolio Halo-Aid).
- The Security Centre still shows WhatsApp "needs more information". Parked until now.
- `instagram_business_manage_messages` was refused on 22 Oct 2026 (5.7.5). Do not open a second app.
- No WhatsApp keys in any env.

---

## Acceptance gate

- [ ] The WhatsApp question is in the L10 counsel packet, with the date sent (`wam-01`)
- [ ] WhatsApp "needs more information" is answered, and Meta's sentence is pasted in `tracks.md`
- [ ] WhatsApp is added to the existing Meta app. The test number sends Meta's sample template to a team phone.
- [ ] A permanent system-user token exists and is stored in Render env and local `.env` only
- [ ] The real number is registered. Display-name status is recorded.
- [ ] A payment method is on the WhatsApp account
- [ ] The template set is approved by the owner and submitted. Each template's Meta status is recorded (`wam-03`).
- [ ] `tracks.md` records the WhatsApp account id, phone number id, display-name status, messaging limit, and quality rating. No secrets.

The webhook subscription is done after `wam-08` is deployed (step 6 in `wam-02`). It is not part of this gate.

---

## Owner decisions in this phase

1. **Display name.** "Halo Aid" matches the verified portfolio. The logo and domain are moving to Axolem. A display-name change later needs a new Meta review. The owner picks before registering the number.
2. **Which phone number.** It must be a number not on the WhatsApp or WhatsApp Business app, able to receive one SMS or call for the code. A new SIM is simplest.
3. **Template wording.** The owner approves the wording in `wam-03` before it goes to Meta.

---

## Tasks

| ID | Title | Size | Depends on | Who |
|----|-------|------|------------|-----|
| [`wam-01`](./Tasks/task-wam-01-counsel-question.md) | The WhatsApp question for counsel | S | — | owner (Claude drafts) |
| [`wam-02`](./Tasks/task-wam-02-meta-account-and-number.md) | WhatsApp account, number, token, payment | M | — | owner (Claude guides) |
| [`wam-03`](./Tasks/task-wam-03-message-templates.md) | Message templates | M | wam-02 step 2 | Claude drafts, owner approves and submits |

---

## Scope Guard — DO NOT TOUCH

- No code in this phase.
- Do not start Meta Access verification or Tech Provider (WA-1).
- Do not request `instagram_business_manage_messages` again. Do not open a second Meta app (WA-13).
- Never paste a token, app secret, or patient number into the repo, a doc, or a chat.

---

**Last Updated:** 2026-11-29
