# Plan p22 — Social: the other person hears about it

## 12 Nov 2026 — Batch `social-assist` / `p22-thread-alerts` (`soc-74`…`76`)

> **Status:** `soc-74` and `soc-75` coded 13 Nov 2026. Uses migration `283`. No new table. Gate `soc-76` is not walked. Residual for that gate: there is no way to turn these emails off yet.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md) — “Mail. One email when it is the other person’s turn.”
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p21-thread-seen/`](../p21-thread-seen/) · Next (optional) [`../p23-card-in-step/`](../p23-card-in-step/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p22-social-assist-thread-alerts.md`](./Tasks/EXECUTION-ORDER-p22-social-assist-thread-alerts.md)

---

## Why this phase

If the editor is not on the page, a doctor’s line waits until they happen to look. The product note already decided this: one email when it is the other person’s turn. Without it, the thread moves back to WhatsApp.

Inside the app, a doctor on the board or an editor on their card list should also see that the other person replied, without opening each card.

---

## Decision lock

Inherit EL-1…21 and CH-1…23. **CH-7 is revised:** mail is in, as below.

| ID | Decision |
|---|---|
| **CH-24** | When one side’s line sits unread by the other side for **10 minutes**, the other side gets one email. At most one email per card per person per hour. A read before then cancels it. |
| **CH-25** | The email says only that there is a new note on a content card in Halo Aid, with a link to sign in. No words from the line. No card title, note, caption, or name. |
| **CH-26** | No email to a suspended or deleted editor, for a card that has left Making, or for a card that is no longer handed over. |
| **CH-27** | Inside the app, a new line on another card shows a small alert with **Open**. It names who replied and the card. It never shows the words. No alert when that card’s sheet is already open. |

How it sits, inspected against the code on 12 Nov 2026:

- `sendEmail` in `backend/src/config/email.ts` sends through Resend. With no key it skips and logs only the length of the address. It returns true or false and never throws.
- `getDoctorEmail` in `notification-service.ts` finds the doctor’s address. The editor’s address is on their staff login. Read both at send time. Never store them on the read row. Never log them.
- `social-card-publish-cron.ts` is the pattern for the job: an in-process loop switched by an env flag, on in production by default, plus `POST /cron/social-card-publish` with `CRON_SECRET` in `routes/cron.ts`.
- `social_card_reads.notified_at` exists from `283`. It is empty until this phase.
- The last commit stopped Render writing a Supabase log every few seconds. Keep this job quiet: one query per run, and a log line only when something was sent.
- The frontend has no shared toast. Components such as `service-reviews/ActionToast.tsx` draw their own. Reuse that pattern. Do not add a toast library.

---

## Acceptance gate

- [ ] The doctor sends, and the editor does not open the card for 10 minutes. One email reaches the dummy editor’s inbox. It has no words from the line and no card title.
- [ ] A second doctor line 20 minutes later, still unread, sends no second email within the hour.
- [ ] The editor reads within 10 minutes. No email.
- [ ] The editor is suspended. No email.
- [ ] The editor sends, and the doctor is away. The doctor gets one email.
- [ ] The doctor on the board sees “… replied · Open” for a line on another card. Not when that card’s sheet is open. The editor on their card list sees the same for the doctor.
- [ ] Logs hold counts only. No address, no words.
- [ ] The job can be turned off by env. The cron route needs `CRON_SECRET`.

---

## Scope Guard — DO NOT TOUCH

- WhatsApp, SMS, and phone push.
- A digest, or a settings page for email choices. Record that as a residual.
- Any words from a line, the note, the caption, or the card title in an email.
- A new table. `283` already has `notified_at`.
- The publish job and its env flag.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-74`](./Tasks/task-soc-74-one-email.md) | One email when it is their turn | M | Phase 21 gate |
| [`soc-75`](./Tasks/task-soc-75-in-app-alert.md) | An alert elsewhere in the app | M | Phase 21 gate |
| [`soc-76`](./Tasks/task-soc-76-phase-22-gate.md) | Phase 22 gate | S | soc-74, soc-75 |

`soc-74` is server only and `soc-75` is screen only. They run together. The gate walks them together.
