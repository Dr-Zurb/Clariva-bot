# Plan p1 — Liora: the frame

## 18 Nov 2026 — Batch `liora` / `p1-frame` (`lio-01`…`09`)

> **Status:** Walked again 19 Nov 2026. Gate not passed. The question list ran on the live model. One covered question came back "I do not know," and the GST answer added advice outside the guide. No invented page, setting, or price. Production switches stay off.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/liora/v1.md)
> **Program:** [`../README.md`](../README.md)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p1-liora-frame.md`](./Tasks/EXECUTION-ORDER-p1-liora-frame.md)

---

## Why this phase

The doctor should have one assistant they can open from anywhere in the app. Before any skill is chosen, the frame has to exist: the panel, the rules every skill inherits, the route that talks to the model, the records, and one honest skill that proves it all works.

App help is that skill. "Where do I set my fee?" and "What is OPD mode?" need no patient data and no doctor content. They do need a written guide, and without one she would invent settings.

---

## Decision lock

Inherit LI-1…18 from the product plan.

| ID | Decision |
|---|---|
| **FR-1** | Routes: `GET /api/v1/liora/status`, `POST /api/v1/liora/agreement`, `DELETE /api/v1/liora/agreement`, `POST /api/v1/liora/ask`. The shapes go into `CONTRACTS.md` in `lio-04`. |
| **FR-2** | The server keeps its own list of page keys and their kinds. It never trusts a kind sent by the browser. An unknown key counts as one patient. |
| **FR-3** | Order on each ask: the doctor, the switch, the agreement, the daily limit, the skill choice, redaction, the model, the reply check, the count, then the audit. |
| **FR-4** | Over the limit, nothing goes to the model. The doctor sees when the limit resets. |
| **FR-5** | The day is the doctor's own day, in their practice timezone. |
| **FR-6** | Only the app data class has a provider in this phase. A skill that declares any other class is refused, except in tests. |
| **FR-7** | A draft can be copied in this phase. **Insert** appears only when the open page offers a field. No page offers one until the first content skill. |
| **FR-8** | Counting a day must not scan `audit_logs`. Commit `592ba77` removed scans like that to stay under the database egress cap. |

---

## Acceptance gate

- [ ] With both switches off, there is no trace of her: no button, no palette row, and no route.
- [ ] The first open shows the agreement. Nothing can be sent before the doctor agrees. Turning her off brings the agreement back.
- [ ] App help answers the gate questions from the guide, and links open the right pages. She never invents a page or a setting.
- [ ] She is not offered on one-patient pages. The server refuses a one-patient page key. Desk and editor logins are refused.
- [ ] The daily limit stops the next ask, and nothing reaches the model.
- [ ] Audit rows and usage rows hold no words. Server logs and the browser console hold no words.
- [ ] A test adds a skill in one file, without changing a core file.

Walked again 19 Nov 2026. The gate stays open. On 25 Nov 2026 the Instagram and GST replies were re-asked and are right. Both switches off, and light/dark, are still open. Details are in [`task-lio-09-phase-1-gate.md`](./Tasks/task-lio-09-phase-1-gate.md).

---

## Scope Guard — DO NOT TOUCH

- No skill other than app help. No Social, chart, or counts skill.
- No saved chats. No desk or editor access.
- Do not change how the chart AI helpers call the model.
- Do not take over Cmd-K. Do not add a shortcut of her own.
- No page offers a draft field or a summary in this phase.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-01`](./Tasks/task-lio-01-the-panel.md) | Liora opens from anywhere | M | — |
| [`lio-02`](./Tasks/task-lio-02-agreement-and-daily-count.md) | The agreement and the daily count | M | — |
| [`lio-03`](./Tasks/task-lio-03-skill-slots.md) | Skill slots and the rules | M | — |
| [`lio-04`](./Tasks/task-lio-04-ask-route.md) | The ask route | L | lio-02, lio-03 |
| [`lio-05`](./Tasks/task-lio-05-app-guide.md) | The app guide | L | lio-01 (page list) |
| [`lio-06`](./Tasks/task-lio-06-app-help-skill.md) | App help, the first skill | M | lio-03, lio-05 |
| [`lio-07`](./Tasks/task-lio-07-panel-talks.md) | The panel talks | L | lio-01, lio-04 |
| [`lio-08`](./Tasks/task-lio-08-page-hand-off.md) | What a page can hand her | M | lio-07 |
| [`lio-09`](./Tasks/task-lio-09-phase-1-gate.md) | Phase 1 gate | S | lio-01…08 |
