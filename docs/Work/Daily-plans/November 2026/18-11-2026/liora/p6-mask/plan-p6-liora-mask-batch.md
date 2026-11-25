# Plan p6 — Liora: the patient-detail mask

## 24 Nov 2026 — Batch `liora` / `p6-mask` (`lio-28`…`32`)

> **Status:** Passed 25 Nov 2026. Rare list approved the same day. The signed-in panel showed **Sent as**. This phase adds no migration.
> **Product plan:** [`v2.md`](../../../../../Product%20plans/liora/v2.md) — JP-4, JP-5, JP-6
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p5-coach/`](../p5-coach/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p6-liora-mask.md`](./Tasks/EXECUTION-ORDER-p6-liora-mask.md)

---

## Why this phase

A coach invites the doctor to talk about their work, and their work is patients. Some doctors will type a name, for example "a patient named Riya asked me about PCOS." Today `redactPhiForAI` removes only emails and phone numbers, so that name would reach OpenAI.

This phase hides **who** the patient is and keeps **what is medically going on**. It must exist before phase 7 writes public captions and before phase 8 stores anything.

---

## Decision lock

Inherit LI-1…18 and CO-1…9, as revised by JP-1…10.

| ID | Decision |
|---|---|
| **MK-1** | The mask belongs to Halo Sense and runs on the server. It runs on the question, every earlier line, any page summary, and any title steer, before the model. The shared `redactPhiForAI` still runs, and is not changed. |
| **MK-2** | It hides person names (patient and family), phone numbers, emails, house, street, area, and pincode, exact dates, ID numbers (Aadhaar, ABHA, PAN, UHID, file and visit numbers), social handles, and links. |
| **MK-3** | It keeps age, sex, condition, symptoms, duration, test names, and the doctor's own city. A date becomes relative, such as "12 days ago", or a month. |
| **MK-4** | One person keeps one label, such as **Patient A**, for the whole conversation. Family stay as a relation, such as "her mother", or get their own label. |
| **MK-5** | Any name on the asking doctor's own patient list is hidden, wherever it appears. The list is read on the server for that doctor only. It is never logged, never shared across doctors, and never sent. |
| **MK-6** | When a condition on the rare list appears, the age becomes a band, such as "30s", and a place smaller than the doctor's city is dropped. The city stays. Approved 25 Nov 2026. |
| **MK-7** | When anything was masked, the reply carries the masked text and the panel shows it under the doctor's message as **Sent as**. When nothing was masked, nothing extra shows. |
| **MK-8** | Audit records how many of each kind were masked. Never a value. |
| **MK-9** | The agreement wording does not change in this phase. The mask is a safety net. "Do not type patient names or details" stays. |

---

## Acceptance gate

- [x] Every fixture sentence comes back as its expected masked text. The free-text catch rate is recorded.
- [x] A test doctor's dummy patient name, typed in the chat in any case or spacing, never reaches the model.
- [x] Age, sex, condition, symptoms, and duration survive the mask.
- [x] A rare-list condition comes back with an age band and no smaller place. The doctor's city stays when one is saved.
- [x] The panel shows **Sent as** only when something was masked.
- [x] Another doctor's patient names are never used to mask, and never appear.
- [x] Logs, audit rows, and the console hold no name, number, or masked value. Audit holds counts.
- [x] The DM bot and the chart helpers behave exactly as before. One older language case still fails, and those files were not changed.

---

## Fixture run

25 Nov 2026. `mask.test.ts`. Fixed clock 25 Nov 2026.

| Set | Result |
|---|---|
| Pattern | 45 pass |
| Free text | 0/10 |

A free-text line is a lowercase name with no honorific, no "patient named", no two-word capital name, and no name from the doctor's list. Those 10 still pass through. `lio-29` hides a name that is on the doctor's own list, even in that shape. A common-word name on that list (Asha, Sunny, Rose) is hidden only when it is capitalized or next to a name cue. The rate is printed by the test as `mask free-text catch rate 0/10`.

`lio-30` rare list approved 25 Nov 2026. A smaller place is replaced by the doctor's city. The city stays when it was already in the line.

`lio-31` runs the mask on the ask, the idea note, and the title list before redaction. The reply carries `sentAs` only when the typed question or steer changed. The panel shows that line under the doctor's message. Audit count keys are `mask_person`, `mask_contact`, `mask_place`, and `mask_list_ready`. The words name and phone are not used, because the audit writer blocks those words.

## Walk

25 Nov 2026. Two dummy patients, then deleted. A later count of those names was 0.

| Check | Result |
|---|---|
| Own lowercase name | Hidden. **Sent as** set. Not in the model payload |
| Phone, street, date, Aadhaar-shaped number | Hidden. 34F and PCOS stayed |
| Other doctor's lowercase name | Not in this doctor's list. Pattern did not catch it |
| Wilson's disease, 34, Wai | Age band and no Wai on that walk. Rule revised the same day: the doctor's city stays |
| Plain fee question | No **Sent as** |
| Title request with the dummy name | Name hidden |
| Audit | 6 ask rows, counts only |
| Eval | 22 pass, 0 miss, 15 read this |

Open item closed later the same day. Signed in on Social, Halo Sense answered, and **Sent as** showed under the doctor's message. The sent line was an age band and the condition, with the smaller place gone. The Halo Sense profile has no city saved, so none was added. The city stays when one is saved.

---

## Scope Guard — DO NOT TOUCH

- `redactPhiForAI` and its callers outside Halo Sense.
- The agreement wording and version.
- No migration and no stored mask table. The patient list is read for each ask, or cached in memory for that doctor for a short time.
- No hook, caption, or memory work.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-28`](./Tasks/task-lio-28-the-mask.md) | The mask and its fixtures | L | lio-27 |
| [`lio-29`](./Tasks/task-lio-29-own-patient-names.md) | The doctor's own patient names | M | lio-27 |
| [`lio-30`](./Tasks/task-lio-30-rare-conditions.md) | The rare-condition rule | S | lio-28 |
| [`lio-31`](./Tasks/task-lio-31-every-ask-and-sent-as.md) | Every ask through the mask, and Sent as | M | lio-28, lio-29 |
| [`lio-32`](./Tasks/task-lio-32-phase-6-gate.md) | Phase 6 gate | S | lio-30, lio-31 |
