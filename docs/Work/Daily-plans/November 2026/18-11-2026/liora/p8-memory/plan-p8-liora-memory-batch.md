# Plan p8 — Halo Sense: memory notes

## 24 Nov 2026 — Batch `liora` / `p8-memory` (`lio-36`…`40`)

> **Status:** Passed 25 Nov 2026. Gate `lio-40`. Migration `289` was applied the same day. The owner approved the agreement wording the same day, as written. The signed-in walk and the throwaway checks matched the gate. Eval hard checks: 45 cases, 27 pass, 0 miss, 18 read this. Those 18 were not a voice review.
> **Product plan:** [`v2.md`](../../../../../Product%20plans/liora/v2.md) — JP-8, JP-9
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p7-writing/`](../p7-writing/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p8-liora-memory.md`](./Tasks/EXECUTION-ORDER-p8-liora-memory.md)

---

## Why this phase

A partner remembers. Today Halo Sense forgets everything when the panel closes, except the small profile the doctor fills in. This phase adds memory notes: short lines about the doctor and their social work that she proposes and the doctor approves. They work like saved memories in a consumer chat app: visible, editable, and deletable.

The chat itself is still not saved. Only lines the doctor said Yes to are kept.

---

## Decision lock

Inherit LI-1…18, CO-1…9, MK-1…9, and WR-1…10, as revised by JP-1…10.

| ID | Decision |
|---|---|
| **ME-1** | A note is one short line about the doctor or their social work: audience, languages, goals, how often they post, tone, and topics they like or avoid. Never about a patient, even masked. Nothing about anyone's health, including the doctor's own. |
| **ME-2** | She proposes at most one note in a reply, as a question. Nothing is saved until the doctor presses **Yes**. The doctor can edit the line before saving. **No** discards it. |
| **ME-3** | A proposed or typed note goes through the mask. If the mask hid anything, or the line reads as being about a patient, it is refused and she says why. |
| **ME-4** | Notes live on the Halo Sense profile screen. The doctor can see, add, edit, and delete each note, and clear all of them. |
| **ME-5** | A skill receives notes only when it declares them. The coach, the title list, and the writing skill declare them. App help does not. |
| **ME-6** | There is a cap on how many notes a doctor keeps and how long one note can be. The numbers are set in `lio-37`. |
| **ME-7** | New agreement wording and a new version, on both sides. Every doctor agrees again before their next ask. The wording says only approved notes are saved. |
| **ME-8** | Withdrawing the agreement clears the notes. Account deletion clears the notes and the profile. |
| **ME-9** | Saving, editing, and deleting a note is audited as metadata: who, what action, when. Never the text. |
| **ME-10** | The chat is still not saved (LI-9 stands). No note is written without the doctor's Yes. |

---

## Acceptance gate

- [x] After the new wording ships, a doctor who agreed before sees the agreement again and must agree before asking.
- [x] Saying "I mostly post in Hindi for young parents" leads to a proposed note. **Yes** saves it. It shows on the profile screen.
- [x] A new conversation uses the note without being told again.
- [x] Editing and deleting a note work. Clearing all works.
- [x] A note with a patient's name or a patient case is refused, with the reason.
- [x] App help does not receive notes. The audit shows which classes each ask received.
- [x] Withdrawing clears the notes. A test account's deletion clears the notes and the profile.
- [x] Logs and audit hold no note text. Another doctor can never read a note.

Opening What Halo Sense knows could hide the notes when the profile returned first. The two loads are now separate, and a throwaway doctor then saw the saved note. Desk and editor were refused earlier the same day on the phase 5 gate, and that login was not repeated. The 18 read-this eval cases were not a voice review.

---

## Scope Guard — DO NOT TOUCH

- No saved chat history, and no automatic note without a Yes.
- No note about a patient, and no health detail about anyone.
- The profile's existing fields keep their limits and their screen. Notes are added below them.
- No change to the mask, the coach's voice, or the writing skill beyond declaring notes.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-36`](./Tasks/task-lio-36-purpose-and-agreement.md) | Purpose, compliance record, and new agreement | M | lio-35 |
| [`lio-37`](./Tasks/task-lio-37-notes-record.md) | The notes record | L | lio-36 |
| [`lio-38`](./Tasks/task-lio-38-propose-a-note.md) | Proposing a note in the chat | M | lio-37 |
| [`lio-39`](./Tasks/task-lio-39-notes-on-profile-and-skills.md) | Notes on the profile screen and in skills | M | lio-37 |
| [`lio-40`](./Tasks/task-lio-40-phase-8-gate.md) | Phase 8 gate | S | lio-38, lio-39 |

## Notes

25 Nov 2026. No doctor data export exists yet. When one is built, Halo Sense notes and the Halo Sense profile must be in it. Caps are 20 notes, each at most 160 characters. Notes are their own data class. The coach, the title list, and the writing skill declare them. App help and the idea note do not.
