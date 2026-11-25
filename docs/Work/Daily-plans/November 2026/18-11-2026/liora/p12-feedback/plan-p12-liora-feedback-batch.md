# Plan p12 — Liora: thumbs up and down

## 25 Nov 2026 — Batch `liora` / `p12-feedback` (`lio-55`…`58`)

> **Status:** Planned 25 Nov 2026. Not started. Starts after gate `lio-54`. Adds one migration (the next free number, `290` when planned). One contract change.
> **Product plan:** [`v3.md`](../../../../../Product%20plans/liora/v3.md) — CX-10
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p11-streaming/`](../p11-streaming/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p12-liora-feedback.md`](./Tasks/EXECUTION-ORDER-p12-liora-feedback.md)

---

## Why this phase

The eval set checks rules. It cannot tell which skill doctors find useful. A thumb on each reply shows that, without keeping a word of the chat.

---

## Decision lock

Inherit everything through v3. CX-10 applies here.

| ID | Decision |
|---|---|
| **FB-1** | A rating is up or down on one of her replies. No free text, no reason box, no question or answer. |
| **FB-2** | The record holds the doctor, the skill key, the rating, the model, the page kind, and the time. Nothing else. |
| **FB-3** | One rating per reply. The doctor can change or clear it while the chat is open. |
| **FB-4** | A doctor reads only their own ratings. The service writes. Desk and editor logins are refused. |
| **FB-5** | Ratings are deleted with the account, through the account-deletion scrub that already clears `liora_notes` and `liora_profiles`. |
| **FB-6** | The owner reads counts per skill and week from a script. The output holds no doctor id and no words. |
| **FB-7** | `COMPLIANCE.md` names ratings as a stored class: metadata, purpose, retention, deletion. |

---

## Acceptance gate

- [ ] Thumbs show under each reply. Pressing one saves. Pressing again clears. Pressing the other changes it.
- [ ] The saved row holds skill, rating, model, page kind, and time. No text column exists.
- [ ] A second doctor cannot read the first doctor's ratings. Desk and editor are refused.
- [ ] The readout prints up and down counts per skill and week, with no doctor id.
- [ ] Account deletion on a throwaway doctor removes their ratings.
- [ ] Logs and audit hold no reply text.

---

## Scope Guard — DO NOT TOUCH

- No free-text feedback. No chat text stored anywhere.
- No change to how replies are made.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-55`](./Tasks/task-lio-55-ratings-record.md) | The ratings record | M | lio-54 |
| [`lio-56`](./Tasks/task-lio-56-thumbs-in-panel.md) | Thumbs in the panel | S | lio-55 |
| [`lio-57`](./Tasks/task-lio-57-owner-readout.md) | The owner's readout | S | lio-55 |
| [`lio-58`](./Tasks/task-lio-58-phase-12-gate.md) | Phase 12 gate | S | lio-56, lio-57 |
