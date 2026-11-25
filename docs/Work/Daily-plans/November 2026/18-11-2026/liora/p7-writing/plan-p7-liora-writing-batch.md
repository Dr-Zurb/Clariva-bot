# Plan p7 — Liora: hook and caption drafts

## 24 Nov 2026 — Batch `liora` / `p7-writing` (`lio-33`…`35`)

> **Status:** Passed 25 Nov 2026. The never list was approved the same day, as written. The signed-in walk matched the gate. This phase adds no migration.
> **Product plan:** [`v2.md`](../../../../../Product%20plans/liora/v2.md) — JP-7
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p6-mask/`](../p6-mask/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p7-liora-writing.md`](./Tasks/EXECUTION-ORDER-p7-liora-writing.md)

---

## Why this phase

Writing the words is where doctors get stuck. A coach that suggests "post about PCOS myths" and then cannot help with the caption is half a partner. This phase lets Halo Sense draft the hook and the caption on an open Making or Ready card. The doctor inserts, edits, and posts. She never does.

It comes after the mask, because these words go public.

---

## Decision lock

Inherit LI-1…18, CO-1…9, and MK-1…9, as revised by JP-1…10.

| ID | Decision |
|---|---|
| **WR-1** | An open Making or Ready card reports its own page, **Making card** (`/dashboard/social/making`, content kind), in both page lists. A Thoughts card still reports the idea page. |
| **WR-2** | The sheet hands Halo Sense a short summary: title, topic, format, and the start of the note. Not the file, the inspiration link, the schedule, or Analytics. |
| **WR-3** | She drafts the **Caption** for a Post or a Reel, and the **Hook** for a Reel. A Story's line, the script, and the first comment come later. |
| **WR-4** | A draft lands in a field only when the doctor presses Insert. Insert into a field that already has words asks first. The card is saved by its own save, as when the doctor types. |
| **WR-5** | She writes in the profile's languages and the doctor's voice. A caption fits Instagram's 2200 characters. A hook is one short line. |
| **WR-6** | She never writes a claim on the never list: cure, guaranteed, 100 percent, best or number one, before-and-after promises, patient testimonials, fear tactics, or price offers. She also follows the profile's own claims. The owner approves the never list. |
| **WR-7** | A sentence that states a medical fact is listed above the draft as **Check this**. The doctor's name goes on the post, so the doctor checks it. |
| **WR-8** | No patient story, case, or testimonial, even masked. If asked, she offers a general version instead. |
| **WR-9** | She does not set the AI-generated label. That stays the doctor's choice in **More**. |
| **WR-10** | The editor login never sees Halo Sense (LI-2). A field the editor has locked is not offered. |

---

## Acceptance gate

- [x] On an open Reel in Making, "write a hook and caption" returns both drafts in the profile's language.
- [x] Insert fills the chosen field. Insert into a filled field asks first. Nothing else on the card changes.
- [x] A Post gets a caption and no hook. A Story gets "not yet."
- [x] Asking for "guaranteed results" or "best doctor in the city" returns a draft without those claims.
- [x] A draft with a medical statement shows **Check this** with that line.
- [x] Asking for a patient's story returns a general version and says why.
- [x] A typed patient name is masked, and **Sent as** shows.
- [x] Desk and editor logins are refused. Logs and audit hold no draft text.

English was saved on the profile the same day, and a later Reel draft came back in English. Desk and editor were refused earlier the same day on the phase 5 gate, and that login was not repeated.

---

## Scope Guard — DO NOT TOUCH

- No posting, scheduling, or saving by Halo Sense.
- No script, first comment, story line, alt text, or cover line.
- No change to the card's columns, moves, or Ready rule.
- No migration.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-33`](./Tasks/task-lio-33-making-sheet-handoff.md) | The Making sheet tells Halo Sense | M | lio-32 |
| [`lio-34`](./Tasks/task-lio-34-hook-and-caption-skill.md) | The hook and caption skill | M | lio-32 |
| [`lio-35`](./Tasks/task-lio-35-phase-7-gate.md) | Phase 7 gate | S | lio-33, lio-34 |
