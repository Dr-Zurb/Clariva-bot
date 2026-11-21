# Task lio-01: Liora opens from anywhere

## 📋 Task Overview

The doctor can open Liora from any dashboard page and close her without losing their place. She knows which page she is on. She cannot answer yet: the box is there, and nothing is sent anywhere.

This is the shell every later skill plugs into. Asking, skills, the app guide, the doctor's profile, and the usage cap are later tasks.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 5 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — adds a panel to the dashboard shell, a button to the header, and a row to the Cmd-K palette. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md).

**Current State:**
- ✅ **What exists:**
  - `DashboardShell.tsx` mounts the header, sidebar, main area, and the Cmd-K palette. It owns the Cmd-K listener and ignores it while a field has focus.
  - `Header.tsx` has the search trigger, Start consult, the bell, and the profile menu. The shell does not render the header on the cockpit (`/dashboard/appointments/:id`).
  - `GlobalCommandPalette.tsx` has a source list (patients, fields). Its telemetry in `lib/telemetry/cmdk.ts` is counts only, never the query.
  - `app/dashboard/layout.tsx` already sends an editor to `/editor` and a receptionist to `/desk`. Only the doctor reaches the shell.
  - `components/ui/sheet.tsx` exists. It is a modal overlay that covers the page.
  - One public on/off switch already exists for a frontend feature (`NEXT_PUBLIC_CATALOG_PREVIEW_MATCH_ENABLED`, read in `lib/api.ts`).
- ❌ **What's missing:** The panel, its header button, its palette row, the page map, and the on/off switch.
- ⚠️ **Notes:**
  - Cmd-K already belongs to search. Liora does not take the shortcut over. She is a row inside the palette.
  - The existing sheet blocks the page. On a wide screen Liora sits beside the page, so the sheet may not fit as it is.
  - Nothing named Liora exists in the code or the docs yet.

**Scope Guard:**
- Expected files touched: the shell, the header, the palette, the palette telemetry, one new panel folder, one new page map, their tests, and `frontend/.env.example`
- No backend. No API route. No model call. No migration.

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — no read, no write, no route
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No. What the doctor types is never logged, stored, or sent
- [ ] **External API or AI call?** N — nothing leaves the browser. Redaction and the audit record belong to the task that adds asking
- [ ] **Retention / deletion impact?** N — chats are not saved

---

## ✅ Task Breakdown

### 1. The page map
- [ ] 1.1 One list names every dashboard page Liora knows, with a plain name the doctor would use ("Social board", "Practice setup → Booking rules")
- [ ] 1.2 Each page has one kind. The kind decides what a later skill may read. In this task Liora reads nothing from a page except its name
  - [ ] 1.2.1 **App:** Getting started, Get verified, Recording attestation, and every Settings page
  - [ ] 1.2.2 **Content:** the Social board and the idea page
  - [ ] 1.2.3 **Counts:** Insights
  - [ ] 1.2.4 **Patient list:** Home (it shows today's queue and schedule), OPD today, Appointments, Patients, Booking review, Alerts
  - [ ] 1.2.5 **One patient:** the cockpit and its sub-pages, a consult room, a patient's profile, and the Inbox
- [ ] 1.3 A page missing from the map is treated as one patient. A new page has to be added on purpose
- [ ] 1.4 The name "Liora" lives in one place, so renaming her is one change

### 2. The panel
- [ ] 2.1 On a wide screen she opens beside the page. The page stays usable: the doctor can scroll, click, and type in it while she is open
- [ ] 2.2 On a narrow screen she covers the page, with a close button at the top
- [ ] 2.3 Her top line shows her name, the page she is on, and a close button. The page name updates when the doctor moves to another page with her open
- [ ] 2.4 An empty state says in one line what she is: she helps with the app, she suggests, and the doctor decides
- [ ] 2.5 A text box the doctor can type in. Sending is off, and a short line says she cannot answer yet
- [ ] 2.6 Unsent text stays while the doctor moves between pages that allow her. A reload clears it

### 3. Opening and closing
- [ ] 3.1 A Liora button in the header's right zone, next to the bell, at every width the header shows
- [ ] 3.2 In the Cmd-K palette, an **Ask Liora** row. With text typed, the row carries that text. Choosing it opens the panel with the text in the box, not sent
  - [ ] 3.2.1 The row never enters the palette's recent list
  - [ ] 3.2.2 Its telemetry is a source key only, never the text
  - [ ] 3.2.3 Patient and field search keep working as they do today
- [ ] 3.3 Opening moves focus into the box. Esc closes her and returns focus to whatever opened her
- [ ] 3.4 Open or closed may be remembered on this browser. The typed text never is

### 4. The wall, from the first day
- [ ] 4.1 On a one-patient page, the header button and the palette row do not appear
- [ ] 4.2 If she is open when the doctor goes to a one-patient page, she closes and the typed text is dropped. Coming back does not restore it
- [ ] 4.3 Nothing the doctor types reaches browser storage, the URL, telemetry, or the console
- [ ] 4.4 With the on/off switch off, no trace of her renders. Off is the default. The switch is listed in `frontend/.env.example`

### 5. Verification
- [ ] 5.1 Tests
  - [ ] 5.1.1 Every dashboard page is in the map. Adding a page without a map entry fails a test
  - [ ] 5.1.2 An unknown path is treated as one patient
  - [ ] 5.1.3 She opens from the button and from the palette row, and closes on Esc and the close button
  - [ ] 5.1.4 She is hidden on one-patient pages, and closes and drops the text when the doctor enters one
  - [ ] 5.1.5 The palette's Liora telemetry carries no text
  - [ ] 5.1.6 Switch off renders nothing
- [ ] 5.2 Browser walk with the test doctor and dummy patients only
  - [ ] 5.2.1 Open her on Home, the Social board, and Practice setup. The page name is right each time, and updates as you move with her open
  - [ ] 5.2.2 Type in Cmd-K, choose Ask Liora. The text is in her box and nothing is sent
  - [ ] 5.2.3 Open a dummy patient's profile with her open. She closes and the button is gone. Go back: the text is gone
  - [ ] 5.2.4 At 375 px wide she covers the page and closes cleanly
  - [ ] 5.2.5 Keyboard only: open, type, Esc, and focus lands back where it was
  - [ ] 5.2.6 Light and dark both read cleanly
- [ ] 5.3 Type-check, lint, and the focused tests pass
- [ ] 5.4 Update the palette's header comment to list the Liora row. Add the panel to `FRONTEND_ARCHITECTURE.md` if the shell is described there

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/layout/DashboardShell.tsx` — mount the panel, close it on a one-patient page
- ⚠️ `frontend/components/layout/Header.tsx` — the button
- ⚠️ `frontend/components/layout/GlobalCommandPalette.tsx` — the Ask Liora row
- ⚠️ `frontend/lib/telemetry/cmdk.ts` — a source key for the row
- ❌ `frontend/components/liora/` — the panel
- ❌ `frontend/lib/liora/` — the page map
- ❌ Tests for the map and the panel, next to the existing palette tests
- ⚠️ `frontend/.env.example` — the on/off switch

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Design tokens only, both themes, visible focus, and a labelled button and panel (FRONTEND_STANDARDS, Styling and Accessibility).
- Nothing typed in logs, telemetry, or storage (FRONTEND_STANDARDS, Privacy and Logging; COMPLIANCE §D and §G).
- The Cmd-K listener still ignores the shortcut while a field has focus.
- One broken palette source still cannot break the palette.
- No API shape is invented. `CONTRACTS.md` does not change in this task.
- Copy is short and plain. She never says she did something. She only suggests.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor can open Liora from the header and from Cmd-K on every page except one-patient pages
- [ ] On a wide screen the page keeps working while she is open
- [ ] She shows the right page name and keeps it current
- [ ] Entering a one-patient page closes her and drops the text
- [ ] Nothing typed reaches storage, the URL, telemetry, or the console
- [ ] With the switch off, she is not there at all
- [ ] Every dashboard page is on the map, and a missing one fails a test
- [ ] The narrow-screen walk and the keyboard-only walk both pass

---

## 📝 Notes

**Inherits LI-1…18** from the product plan, especially LI-2 (doctor only), LI-3 (header and Cmd-K, side panel), LI-6 (page kinds), LI-8 (the wall), LI-9 (no saved chats), and LI-15 (switches off by default).

**Why one-patient pages are closed in phase 1.** Chart help is not in this phase. Hiding her there keeps the wall real before any skill exists, and the chart phase can open her there on purpose with its own rules.

**Not in this task:** sending a question, the server side, skills, the app guide, the doctor's profile, and the daily cap.

**Out of scope:** a shortcut of her own beside Cmd-K (LI-18).

**Model:** Grok, medium effort. Bounded UI work with no data and no AI call.

---

## 🔗 Related Tasks

- [`task-lio-05-app-guide.md`](./task-lio-05-app-guide.md) — uses this page list as its index
- [`task-lio-07-panel-talks.md`](./task-lio-07-panel-talks.md) — makes this panel send and answer
- [`task-lio-09-phase-1-gate.md`](./task-lio-09-phase-1-gate.md) — walks this panel

---

**Last Updated:** 2026-11-18
**Pattern:** The Cmd-K palette's mount in the shell, and its source list.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
