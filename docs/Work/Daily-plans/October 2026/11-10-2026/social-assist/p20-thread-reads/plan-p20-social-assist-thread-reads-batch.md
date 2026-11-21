# Plan p20 — Social: the thread reads like a chat

## 12 Nov 2026 — Batch `social-assist` / `p20-thread-reads` (`soc-65`…`68`)

> **Status:** `soc-65`…`67` coded 12 Nov 2026. Gate `soc-68` not walked. No schema and no API change.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p19-thread-live/`](../p19-thread-live/) · Next [`../p21-thread-seen/`](../p21-thread-seen/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p20-social-assist-thread-reads.md`](./Tasks/EXECUTION-ORDER-p20-social-assist-thread-reads.md)

---

## Why this phase

Once lines arrive, the thread still has to be quick to scan. Both sides’ lines use the same grey. There is no date, so 07:45 and 19:32 sit together without a day. Enter does nothing, so every line needs the mouse. The editor’s sheet has no header saying who they are talking to.

This phase changes how the thread looks and how the box types. It stores nothing new.

---

## Decision lock

Inherit EL-1…21 and CH-1…12.

| ID | Decision |
|---|---|
| **CH-13** | Your own lines sit on the right in a light tint of the primary color. The other person’s sit on the left in grey. An unsent line stays clearly unsent. |
| **CH-14** | Lines one person sends within 5 minutes of each other, on the same day, form a group. The other person’s name sits above the group. The time sits under the last line. |
| **CH-15** | A day line sits between days: **Today**, **Yesterday**, then the weekday and date. |
| **CH-16** | Enter sends. Shift+Enter starts a new line. Enter while an input-method editor (IME) is still composing does not send. |
| **CH-17** | An unsent draft stays with its card when the person switches between Draft and Review or closes the sheet. It lasts until the page reloads. It is kept in memory, not in browser storage. A draft can name a patient. |

How the thread sits, inspected against the code on 12 Nov 2026:

- Each line carries `data-review-side`. Your own lines are on the right and the other person’s on the left (phase 16). Both use `bg-muted`. An unsent line has a red border and Retry.
- The time under each line comes from `formatTime`. There is no date.
- The box is an editable block, not a text field, so times can sit inside the sentence as chips. `onBoxKeyDown` handles Backspace only, to remove a chip. Over 500 characters is trimmed (`trimOverflow`). The server limit is 500.
- The doctor’s header says “With” the editor’s name. The editor’s sheet has no header. The editor’s card response does not carry the doctor’s name.
- Times, frames, and the Resource pointer stay inside a line. Do not change them.

---

## Acceptance gate

- [ ] On both sides, your own lines are on the right and tinted, and the other person’s are on the left and grey. An unsent line is still clearly unsent.
- [ ] Lines within 5 minutes group. The name sits above the first line, and the time under the last.
- [ ] Day lines are right across midnight, in the browser’s time zone.
- [ ] Enter sends. Shift+Enter starts a new line. Typing with an IME does not send mid-word. Enter on an empty box does nothing.
- [ ] A counter shows from 450 characters. Send is off past 500.
- [ ] A draft survives Draft ↔ Review and closing the sheet. It is gone after a reload.
- [ ] Contrast passes in light and dark. A keyboard-only send works. A screen reader hears “New message from” the other person, without the words.

---

## Scope Guard — DO NOT TOUCH

- The database, the API, and `CONTRACTS.md`.
- Reactions, replies, pins, edit, and delete.
- A draft in local storage, session storage, or the server.
- Time chips, frames, the drawing tools, and the Resource pointer.
- `SocialCardPanel.tsx`, beyond passing a prop if one is needed.
- The doctor’s name on the editor side, if it needs a new field. Stop and raise it. Do not add it quietly.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-65`](./Tasks/task-soc-65-bubbles-say-who.md) | Lines that say who wrote them | M | Phase 19 gate |
| [`soc-66`](./Tasks/task-soc-66-day-lines.md) | Day lines | S | soc-65 |
| [`soc-67`](./Tasks/task-soc-67-fast-box.md) | A box that types fast | M | soc-65 |
| [`soc-68`](./Tasks/task-soc-68-phase-20-gate.md) | Phase 20 gate | S | soc-65…67 |

All three build tasks change `SocialCardReview.tsx`. Run them one after another. The pure rules (grouping, day labels) go in `review-thread.ts` with their own tests.
