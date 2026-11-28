# Plan p1 — Clinical AI: Halo Sense agent in the record

## 26 Nov 2026 — Batch `clinical-ai` / `p1-agent` (`cai-01`, `cai-02`, `cai-03`, `cai-05`, `cai-46`, `cai-52`…`57`)

> **Status:** Coded 26 Nov 2026, gate open. Coded: `cai-46`, `cai-53`, `cai-02`, `cai-01`, `cai-03`, `cai-54`, `cai-52`, `cai-05`, `cai-55`, `cai-56`. Not passed: `cai-57`. Migration `291` is on this database as of 28 Nov 2026. Pass mark set 28 Nov 2026: **94 of 94**. `npm run chart:eval` on 26 Nov 2026 met it (0 missed, scripted reader). A live walk on 28 Nov 2026 opened Halo Sense. The misses are in `task-cai-57`. Fixes for those misses were checked the same day. The stale edit and the issued-yesterday prescription were walked later the same day and both matched. The gate stays open. On 28 Nov 2026 the owner asked for the visit chat to read like a chat. `cai-58`…`cai-62` were planned for that, and the gate re-walks it (AG-14…AG-17). Later on 28 Nov 2026 the owner rejected the keyword-rule replies ("hey how are you ?" got the facts-only line). The reply path is rebuilt in [`p2-conversation`](../p2-conversation/plan-p2-clinical-ai-conversation-batch.md), and this gate is re-walked inside `cai-70`.
> **Production:** yes. The agent documents the doctor's own instructions, which is outside medical-device rules (REG doc §4).
> **Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) · Everything else: [`more-features.md`](../../../../../Product%20plans/clinical-ai/more-features.md)
> **Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
> **Program:** [`../README.md`](../README.md) · Depends on [`../../launch-readiness/`](../../launch-readiness/README.md)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p1-clinical-ai-agent.md`](./Tasks/EXECUTION-ORDER-p1-clinical-ai-agent.md)

---

## Why this phase

Doctors want to talk to Halo Sense in the record and have it fill the structured fields, the way a coding assistant proposes edits to files and the developer accepts the diff. The owner chose this as the first clinical AI phase on 26 Nov 2026.

Writing down what the doctor says, editing on instruction, and applying the doctor's own templates are documentation, outside device rules. Suggesting what to do is decision support and needs a licence. This phase builds the agent on the documentation side of that line, with a server check that every value traces back to the doctor, the record, or the doctor's own templates.

It includes only the foundation the agent stands on: the mask on the parsers it reuses, the clinical switch and agreement, the consent decision, chart mode, and the clinical question router. Everything else is parked in `more-features.md`.

---

## How it works

```
 Doctor (side sheet or docked pane):
   "fever 3 days with body ache. PCM 650 SOS, CBC and dengue NS1,
    review in 3 days. change her metformin to 500 BD"

 Halo Sense:
   5 changes ready                       [Accept all]  [Review]
   + Complaints     Fever · 3 days · body ache
   + Medicines      Paracetamol 650 mg · SOS
   ~ Medicines      Metformin 1000 BD → 500 BD
   + Investigations CBC, Dengue NS1
   ~ Follow-up      → 3 days

 Each change also shows inside its section as a pending edit (✓ ✗ edit).
 One Undo restores the whole set until Send.
```

| The agent can (documentation) | The agent cannot (decision support) |
|---|---|
| Write what the doctor said into the right fields | Add a dose, test, diagnosis, or referral the doctor did not say |
| Change or remove on instruction | Change anything on its own judgement |
| Apply the doctor's own templates and favourites | Fill gaps with clinical advice |
| Pull from the record and the last visit | Interpret results |
| Read back the draft | Answer "what should I give?" beyond the recorded facts |

---

## Decision lock

Inherit REG-1…12 and CA-1…13.

| ID | Decision |
|---|---|
| **AG-1** | Halo Sense opens in the record from a button in the record's toolbar and an **Ask Halo Sense** row in the record's Cmd+K palette. It opens as a side sheet by default and can be docked as a pane through **Layouts**. On a phone it is full screen. |
| **AG-2** | The chart chat is sealed (CA-2): fresh for each patient, ended when the doctor leaves, no memory notes, never feeding another skill, never the Social chat. |
| **AG-3** | The agent proposes **typed edit operations** (add, change, remove) on the prescription's sections. It never writes the form itself. The doctor's browser applies accepted operations through the form's existing reducer and autosave. |
| **AG-4** | Each reply carries one **change set**, shown as a summary in the chat and as pending edits inside each section. Nothing applies until the doctor accepts all or item by item. A per-doctor setting, **off by default**, lets a single-field edit from an explicit instruction ("add CBC") apply at once with a visible Undo. |
| **AG-5** | **Trace-back.** Every value in an operation comes from the doctor's message, the current draft, the patient's record, an accepted document, or the doctor's own template or favourite. The server drops anything it cannot trace. A dose, frequency, or duration the doctor did not say stays blank. |
| **AG-6** | **No clinical origination.** The agent never proposes a diagnosis, medicine, dose, test, or referral the doctor did not state, and never changes one on its own judgement. A clinical question gets the facts-only reply (REG-4, `cai-05`). A mixed message gets the documentation done and the question answered with facts only. |
| **AG-7** | If the prescription is not writable (the write guard: issued on an earlier day, superseded, or the appointment locked), the agent proposes nothing and says why. Revisions follow the existing revise flow. |
| **AG-8** | One Undo restores every field an accepted change set touched, until **Send**. Pending items left at **Send** are discarded with a notice. |
| **AG-9** | Each operation records the value it expected to replace. If the doctor changed that field since, the item is marked stale and needs a fresh accept. |
| **AG-10** | The describe-visit bar keeps working as it does. The agent reuses its parsers and apply helpers. Moving the bar onto change sets is a later step. |
| **AG-11** | Text only in this phase. Voice into the agent waits until dictation runs on a provider with recorded terms (see `more-features.md`). |
| **AG-12** | Audit holds the skill, data classes, operation counts by section, the decision (accept, edit, reject, undo), the model, and the time. Never a value. |
| **AG-13** | The agent runs on Halo Sense core: the same model setting (`gpt-6.2-sol` at low effort today), streaming, daily limits, and the mask. A model change reruns the agent eval (`cai-56`) first. |
| **AG-14** | *28 Nov 2026.* The visit chat uses the same chat pieces as Today's Halo Sense: bubbles, the thinking indicator, the message box, and starter chips. Halo Sense has one look. This finishes `cai-52`'s "reuse, do not fork". |
| **AG-15** | *28 Nov 2026.* Each change set shows as a card inside the reply that proposed it. The doctor decides there or in the chart, and both always agree. Only the newest card is live. An earlier card shows what happened to it, and a replaced pending row is never dropped without a word. |
| **AG-16** | *28 Nov 2026.* On a desktop, the Halo Sense sheet has no dark overlay and does not block the chart. Every other side sheet keeps DL-4. On a phone it stays full screen. |
| **AG-17** | *28 Nov 2026.* Starter chips are instruction shapes the chart eval already covers. They fill the message box and never send. They name no medicine, dose, test, or diagnosis (REG-6). |

---

## Acceptance gate

- [ ] With the clinical switch on and the doctor's agreement, the toolbar button and Cmd+K open Halo Sense as a side sheet. It docks as a pane through Layouts. On a phone it is full screen.
- [ ] "Fever 3 days with body ache. PCM 650 SOS, CBC and dengue NS1, review in 3 days" gives one change set across complaints, medicines, investigations, and follow-up, shown inline and in the chat. Accept all saves through autosave. One Undo restores everything.
- [ ] "Change metformin to 500 BD" edits the existing row. "Remove the CBC" removes it. An item whose field the doctor changed meanwhile shows as stale.
- [ ] "The usual for viral fever" proposes the doctor's own template as a change set.
- [ ] No dose, test, diagnosis, or referral appears that the doctor did not say. "What should I give?" gets facts only.
- [ ] A dummy patient name in the doctor's message never reaches the model.
- [ ] On an issued-yesterday prescription, the agent proposes nothing and says why.
- [ ] Leaving the patient ends the chat. The Social chat is untouched.
- [ ] The agent eval meets the owner's threshold. Audit rows hold no values. Pass mark set 28 Nov 2026: 94 of 94. The 26 Nov scripted run met it. The 28 Nov 2026 live walk is recorded in `task-cai-57` and did not clear this gate.
- [ ] The visit chat reads as a chat: bubbles, a thinking indicator, starter chips that fill the box and never send, and a retry on a failed message (`cai-58`, `cai-59`).
- [ ] Each change set is a card in its reply. Accept, reject, edit, and Undo work from the card and from the chart, and both agree. A replaced pending row is shown, not dropped (`cai-60`).
- [ ] On a desktop, the chart stays visible and usable while the Halo Sense sheet is open. Other sheets keep the overlay (`cai-61`).
- [ ] "hey" and "thanks" get the friendly line, and the eval still meets 94 of 94 (`cai-62`).

---

## Scope Guard — DO NOT TOUCH

- No voice input to the agent in this phase (AG-11).
- The describe-visit bar's behaviour is unchanged (AG-10).
- No licensed (Track B) feature. No patient-facing output. No saved chats.
- The visit chat rework (`cai-58`…`62`) adds no streaming text, ratings, copy buttons, or edit-and-resend. It does not change what is sent to the server.
- Everything else is parked in `more-features.md`. Do not start a parked task from this phase.

---

## Owner decisions in this phase

1. **Consent mode** (`cai-01`), chosen 26 Nov 2026: **agreement**. The agent and the chart parsers run under the doctor's clinical agreement, with masking, while patient consent rolls out. Missing consent does not stop today's describe-visit parsing. A withdrawal stops future clinical AI for that patient. The clinical switch still defaults off and gates the agent.
2. **Wording:** the owner approved the clinical agreement and the English and Hindi patient notice on 28 Nov 2026. A lawyer has not reviewed them. Reading copies: `docs/Legal/`. Version stays `2026-11-26`.
3. **Zero data retention:** request it from OpenAI for clinical data.
4. **Direct instructions** (AG-4): the per-doctor setting ships off by default. Change the default only after the eval.
5. **Eval threshold** (`cai-56`), set 28 Nov 2026: **94 of 94**. Every case in this set must pass. A miss fails the run. The 28 Nov 2026 live walk is recorded and the gate stays open.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`cai-46`](./Tasks/task-cai-46-mask-chart-parsers.md) | Mask the chart AI parsers | M | lr-07 |
| [`cai-02`](./Tasks/task-cai-02-clinical-switch-and-agreement.md) | Clinical switch, agreement, and provider terms | M | lr-07 |
| [`cai-01`](./Tasks/task-cai-01-patient-notice-and-consent.md) | Patient AI notice and consent | M | lr-07 |
| [`cai-03`](./Tasks/task-cai-03-chart-mode.md) | Chart mode for Halo Sense | L | cai-02 (and cai-01 per its decision) |
| [`cai-53`](./Tasks/task-cai-53-edit-operations.md) | Edit operations: the agent's typed changes | L | lr-07 |
| [`cai-54`](./Tasks/task-cai-54-change-sets-and-review.md) | Change sets and review | L | cai-53 |
| [`cai-52`](./Tasks/task-cai-52-record-entry.md) | Halo Sense in the record: entry, sheet, and pane | M | cai-03 |
| [`cai-05`](./Tasks/task-cai-05-clinical-question-router.md) | Clinical question router and facts-only reply | M | cai-03 |
| [`cai-55`](./Tasks/task-cai-55-agent-skill.md) | The agent skill: instructions into change sets | L | cai-05, cai-53, cai-54, cai-46 |
| [`cai-56`](./Tasks/task-cai-56-agent-eval.md) | Agent eval | M | cai-55 |
| [`cai-57`](./Tasks/task-cai-57-phase-1-gate.md) | Phase 1 gate | S | cai-56, and cai-60…62 for the re-walk |
| [`cai-58`](./Tasks/task-cai-58-shared-chat-pieces.md) | Shared chat pieces for Halo Sense | M | — (added 28 Nov 2026) |
| [`cai-59`](./Tasks/task-cai-59-visit-chat-conversation.md) | The visit chat as a conversation | M | cai-58 |
| [`cai-60`](./Tasks/task-cai-60-change-card-in-chat.md) | The change card inside the reply | L | cai-59 |
| [`cai-61`](./Tasks/task-cai-61-sheet-without-overlay.md) | Halo Sense sheet without the dark overlay | M | — |
| [`cai-62`](./Tasks/task-cai-62-small-talk-reply.md) | A friendlier reply to small talk | S | — |
