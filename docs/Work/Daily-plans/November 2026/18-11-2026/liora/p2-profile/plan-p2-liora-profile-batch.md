# Plan p2 — Liora: the doctor's profile

## 18 Nov 2026 — Batch `liora` / `p2-profile` (`lio-10`…`13`)

> **Status:** Walked 21 Nov 2026. Migration `288_liora_profile.sql` applied 21 Nov 2026. Gate `lio-13` passed. The provider test passed locally. CI was not run.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/liora/v1.md)
> **Program:** [`../README.md`](../README.md) · Prior phase [`../p1-frame/`](../p1-frame/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p2-liora-profile.md`](./Tasks/EXECUTION-ORDER-p2-liora-profile.md)

---

## Why this phase

Skills that write for the doctor need to know who the doctor is: their specialty, their city, the languages they make content in, and the claims they will not make. That small profile is Liora's only memory (LI-16). The doctor has to be able to see all of it and change it.

This phase can run right after phase 1, or wait for the first skill that needs it. App help does not use it.

---

## Decision lock

Inherit LI-1…18 and FR-1…8.

| ID | Decision |
|---|---|
| **PR-1** | The profile is specialty, city, languages, and claims the doctor will not make. Nothing else. |
| **PR-2** | Specialty stays in `doctor_settings` and is edited in Practice setup. The profile reads it from there and does not copy it. |
| **PR-3** | City, languages, and claims are new. Each is short and has a limit. Claims are a short list of lines. |
| **PR-4** | Routes: `GET /api/v1/liora/profile`, `PATCH /api/v1/liora/profile`, `DELETE /api/v1/liora/profile`. Delete clears the new fields. It does not touch specialty. |
| **PR-5** | The profile reaches the model only for a skill that declares the profile class. The audit records that the class was handed over, never the values. |
| **PR-6** | The doctor sees and edits it in her menu, under **What Liora knows about you**. There is no separate Settings page. |
| **PR-7** | Turning Liora off does not clear the profile. Clearing is its own action. |

---

## Acceptance gate

- [x] The doctor can see, edit, and clear the profile from her menu.
- [x] App help does not receive the profile. The audit shows which classes were handed over.
- [x] A test skill that declares the profile receives it, with no core change beyond adding the provider.
- [x] Doctor B cannot read doctor A's profile. Desk and editor logins are refused.

---

## Scope Guard — DO NOT TOUCH

- No skill uses the profile in this phase except a test skill.
- Do not move specialty out of `doctor_settings`.
- No chat memory. The profile is the only memory.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`lio-10`](./Tasks/task-lio-10-profile-records.md) | The profile records | S | lio-09 |
| [`lio-11`](./Tasks/task-lio-11-profile-provider.md) | Skills can read the profile | M | lio-10 |
| [`lio-12`](./Tasks/task-lio-12-what-liora-knows.md) | What Liora knows about you | M | lio-11 |
| [`lio-13`](./Tasks/task-lio-13-phase-2-gate.md) | Phase 2 gate | S | lio-10…12 |
