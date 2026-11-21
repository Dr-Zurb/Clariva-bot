# Plan p14 — Social: the doctor adds an editor

## 6 Nov 2026 — Batch `social-assist` / `p14-editor-login` (`soc-40`…`43`)

> **Status:** Gate soc-43 walked 6 Nov 2026. Migration `278` is applied. The dummy editor was suspended, then deleted. The receptionist reached the desk on 7 Nov 2026. Admin conversion and a used email stay the unit tests.
> **Product note:** [`editor.md`](../../../../../Product%20plans/social-assist/editor.md)
> **Program:** [`../README.md`](../README.md) · Prior thread [`../p13-thread/`](../p13-thread/)
> **Exec order:** [`Tasks/EXECUTION-ORDER-p14-social-assist-editor-login.md`](./Tasks/EXECUTION-ORDER-p14-social-assist-editor-login.md)

Phases 9–11 stay the analytics plan. Phases 15–17 open the card, the thread, and the cut. They are not tasked in this batch.

---

## Why this phase

The doctor already types a name on a Making card. That name is not a person who can sign in. Staff already is: Settings → Staff takes an email and a name, creates a login, and shows a password once.

This phase does that for an editor. After they sign in they see one empty page, **Cards with you**. They do not reach the desk, the board, the chart, or Instagram.

---

## Decision lock

Inherit DL-1…26, ED-1…10, and CH-1…7. This phase adds the following.

| ID | Decision |
|---|---|
| **EL-1** | The doctor creates the editor from Settings → Staff. Email, display name, **Create login**. The password is shown once. |
| **EL-2** | The editor is a staff link to one doctor. The role is not receptionist and not assistant. The row has no desk capability. |
| **EL-3** | One login belongs to one doctor. An email already linked to another practice is refused. An admin account and a doctor account are not converted. |
| **EL-4** | After login the only page is **Cards with you**. It is empty. `/desk`, `/dashboard`, and `/admin` send the editor back there. |
| **EL-5** | Suspend or delete locks that login out. A receptionist still signs in to the desk. |
| **EL-6** | Email, name, and password are not logged. |
| **EL-7** | This phase does not hand over a card, play a file, write a message, or upload a cut. |

---

## What already exists (inspected 6 Nov 2026)

- `clinic_staff` links one staff user to one doctor (`UNIQUE` on `staff_user_id`, migration `200`). Roles in the database are `receptionist` and `assistant` (migration `235`). Capabilities are `front_desk`, `billing`, and `previsit`, and a row must have at least one. Active desk seats are capped per doctor.
- `provisionClinicStaff` creates the auth user with the receptionist role hint, or refuses an email that already has an account linked to another practice. It refuses converting an admin. A doctor-facing form is Settings → Staff (`/dashboard/settings/front-desk`). The password is shown once and is not logged.
- `isReceptionistRole` sends that login to `/desk`. The middleware test already expects a receptionist on `/dashboard` to be sent to `/desk`.
- `app_metadata.role` is a routing hint. The staff row is what grants access.
- The Making card still stores `editorName` as a label. This phase does not change that label.
- Latest migration file inspected: `277_social_card_turn_writer.sql`. Read the folder and take the next free number. Do not rewrite `200` or `235`.

---

## Scope Guard — DO NOT TOUCH

- The desk, its capabilities, and the receptionist route to `/desk`.
- Hand to editor, the review thread, the message box, and the file on the card.
- Instagram publish, the chart, the note, and patient records.
- A home that lists several doctors.
- Phases 9–11 and 15–17, beyond a pointer.

---

## Tasks

| ID | Title | Size | Depends on |
|----|-------|------|------------|
| [`soc-40`](./Tasks/task-soc-40-editor-seat.md) | An editor seat on the staff link | M | The staff table |
| [`soc-41`](./Tasks/task-soc-41-create-login.md) | The doctor creates the login | M | soc-40 |
| [`soc-42`](./Tasks/task-soc-42-empty-home.md) | Cards with you, empty | M | soc-40 |
| [`soc-43`](./Tasks/task-soc-43-phase-14-gate.md) | Phase 14 gate | S | soc-40…42 |

`soc-42` can be built against the seat. The gate walks it with a login from `soc-41`.

---

## Acceptance gate

- [x] The doctor can create an editor from Staff. The password is shown once and is not stored in the page after they leave.
- [x] That person signs in and sees **Cards with you**, with no cards on it.
- [x] Opening the desk, the board, or admin sends them back to that page.
- [x] A receptionist still reaches the desk. An admin account is not converted. An email already used by another practice is refused. The desk path was walked 7 Nov 2026. The other two stay the unit tests.
- [x] Suspending the editor locks that login out.
- [x] Email, name, and password are not in the logs.
- [x] No card is handed over, and nothing is sent to Instagram.
