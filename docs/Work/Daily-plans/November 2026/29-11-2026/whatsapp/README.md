# WhatsApp for patient messages — daily batches

> **Product plan:** [`v1.md`](../../../../Product%20plans/whatsapp/v1.md)
> **Governing docs:** [`COMPLIANCE.md`](../../../../../Reference/engineering/compliance/COMPLIANCE.md) · [Meta terms audit](../../../../../Reference/engineering/compliance/meta-terms/2026-09-15/AUDIT.md)

On 29 Nov 2026 the owner chose WhatsApp for reminders and prescriptions. Halo Aid runs one number for every clinic and pays Meta (WA-1). Visit messages are included in every plan, and packs pay only for extra messaging (WA-8, WA-16). SMS is only a fallback (WA-4). Phase 0 is owner and Meta work. It runs alongside Phase 1, which is built against Meta's test number.

| Phase | Folder | Status | Batch plan | Execution order |
|---|---|---|---|---|
| 0 — setup | [`p0-setup/`](./p0-setup/) | **Counsel read recorded 30 Nov 2026.** English and Hindi utility templates, including `rx_ready_pdf`, are in Meta review. The owner says the chat display name was updated the same day. Go-live has not been said. `rx_ready_link` and `login_code` are not submitted. | [`plan-p0-whatsapp-setup-batch.md`](./p0-setup/plan-p0-whatsapp-setup-batch.md) | [`Tasks/EXECUTION-ORDER-p0-whatsapp-setup.md`](./p0-setup/Tasks/EXECUTION-ORDER-p0-whatsapp-setup.md) |
| 1 — send | [`p1-send/`](./p1-send/) | **Code in, not live.** Owner applied migrations 293–295 on 30 Nov 2026. WhatsApp keys are on the live server. Kill switch stays off. | [`plan-p1-whatsapp-send-batch.md`](./p1-send/plan-p1-whatsapp-send-batch.md) | [`Tasks/EXECUTION-ORDER-p1-whatsapp-send.md`](./p1-send/Tasks/EXECUTION-ORDER-p1-whatsapp-send.md) |
| 2 — visits | [`p2-visits/`](./p2-visits/) | **Code in, gates not walked.** Confirm, prescription link mode, and the visit Messages block are in the repo. No live phone send. | [`plan-p2-whatsapp-visits-batch.md`](./p2-visits/plan-p2-whatsapp-visits-batch.md) | [`Tasks/EXECUTION-ORDER-p2-whatsapp-visits.md`](./p2-visits/Tasks/EXECUTION-ORDER-p2-whatsapp-visits.md) |
| 3 — allowance | — | Not committed. Model and numbers decided 29 Nov 2026 (WA-8): visit messages included up to about 3,000 a month, packs of 1,000 for ₹500 for extra messaging. Waiting on the billing program's purchase path. | — | — |
| 4 — doctor numbers | — | **Decided 30 Nov 2026. Not built.** Each doctor connects a clinic number through Tech Provider. The Axolem number stays until that doctor connects. | — | — |

**Prefix:** `wam`. Numbering never restarts. p0 uses `wam-01`…`03`, p1 `wam-04`…`10`, p2 `wam-11`…`16`. Next free: `wam-17`.

Inherit WA-1…WA-16 from the product plan. Dummy patients and team phones only until WA-12 clears.
