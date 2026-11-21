# Plan p21 — Social: seen and unread

## 12 Nov 2026 — Batch `social-assist` / `p21-thread-seen` (`soc-69`…`73`)

> **Status:** `soc-69`…`72` coded 12 Nov 2026. Migration `283` is applied. Gate `soc-73` is not walked.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p20-thread-reads/`](../p20-thread-reads/) · Next [`../p22-thread-alerts/`](../p22-thread-alerts/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p21-social-assist-thread-seen.md`](./Tasks/EXECUTION-ORDER-p21-social-assist-thread-seen.md)

---

## Why this phase

A sender cannot tell whether the other person has read the line. An editor with three cards cannot tell which one has a new line without opening each. The doctor cannot see from the board that the editor replied.

This phase stores one read time per side per card. That time drives “Seen”, the unread counts, and the “New” divider. Phase 22 uses the same row to decide when to send an email.

---

## Decision lock

Inherit EL-1…21 and CH-1…17.

| ID | Decision |
|---|---|
| **CH-18** | Each side has one read time per card. A line is unread for you when the other side wrote it after your read time. |
| **CH-19** | Only the server writes the read time. It only moves forward, and never past the newest line on the card. It holds a time, not words. |
| **CH-20** | The sheet marks lines read only when it is open, the tab is visible, and the thread is at the bottom. |
| **CH-21** | Your newest saved line shows **Sent**, then **Seen** with the time once the other side’s read time passes it. Only the newest line shows it. |
| **CH-22** | Unread counts show on the editor’s card list, on the doctor’s Making card on the board, and as a dot on the doctor’s Social link. They are numbers, not words. |
| **CH-23** | **Mark ready** with unread editor lines asks once before the card moves. |

How read state sits, inspected against the code on 12 Nov 2026:

- Nothing stores read state for the card thread. Text consult has a read cursor seeded from its first catch-up (`chatReadAt` in `TextConsultRoom.tsx`). Copy the client idea, not the table.
- `clearSocialCardTurns` in `social-card-service.ts` deletes a card’s lines and their frames when the handoff clears or the card leaves Making. The read rows must go in the same place.
- `GET /api/v1/editor/cards` returns `{ id, title, hasFile }`. `EditorHome.tsx` is a plain list. The doctor’s board shows “With” the editor’s name on a Making card (`SocialBoard.tsx`). The Social link is in `Sidebar.tsx`.
- Migration `282` added `editor_can_read_social_card_turn`. It decides who may read a card’s lines. Reuse it for the read rows.
- Latest migration file: `282_social_card_turn_live.sql`. Take `283`. Do not rewrite `282`.

---

## Acceptance gate

- [ ] Migration `283` is applied. The doctor and the handed editor can read that card’s read rows. Another editor of the same doctor cannot. An anonymous connection cannot.
- [ ] The editor reads the doctor’s line. The doctor sees “Seen” with the time within 2 seconds, without a refresh.
- [ ] A sheet that is open but scrolled up, or in a hidden tab, does not mark anything read.
- [ ] The editor’s list shows “2 new” and puts that card first. The doctor’s Making card shows “2 new”. The Social link shows a dot. Opening the card clears them.
- [ ] Opening a card with unread lines lands on a “New” divider above the first one.
- [ ] **Mark ready** with unread editor lines asks once.
- [ ] Clearing the handoff removes the read rows with the lines.
- [ ] The read row holds no words. Logs hold no message text and no name.

---

## Scope Guard — DO NOT TOUCH

- A read receipt on every line. Only the newest of your lines shows **Seen**.
- Typing and online indicators. That is phase 23.
- Email and alerts outside the app. That is phase 22.
- The `social_card_turns` table. Read state is its own table.
- A write policy on the read table. Writes stay on the service role.
- Rewriting `282`.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-69`](./Tasks/task-soc-69-read-times.md) | Read times on the card | M | Phase 20 gate, migration `282` |
| [`soc-70`](./Tasks/task-soc-70-seen.md) | Seen under your last line | M | soc-69 |
| [`soc-71`](./Tasks/task-soc-71-unread-counts.md) | Unread outside the sheet | M | soc-69 |
| [`soc-72`](./Tasks/task-soc-72-new-divider.md) | The “New” divider and the Mark ready check | S | soc-70 |
| [`soc-73`](./Tasks/task-soc-73-phase-21-gate.md) | Phase 21 gate | S | soc-69…72 |

`soc-69` is the only schema change. `soc-70` and `soc-71` touch different screens and can run together. `soc-72` waits for the sheet. The gate walks them together.
