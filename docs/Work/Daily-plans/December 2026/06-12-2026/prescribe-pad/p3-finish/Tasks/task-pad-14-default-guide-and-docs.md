# Task pad-14: The default for new doctors, the in-app guide, and the reference docs

## 📋 Task Overview

Prepare the change that makes a new doctor start in Prescribe, without switching it on. Bring the in-app guide and the reference documents in line with what now exists: two modes, a switch, and a Prescribe tab.

**Program / Phase:** prescribe-pad · Phase 3 (finish)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-7
**Batch:** [`plan-p3-prescribe-pad-finish-batch.md`](../plan-p3-prescribe-pad-finish-batch.md) — PF-6
**Execution order:** [`EXECUTION-ORDER-p3-prescribe-pad-finish.md`](./EXECUTION-ORDER-p3-prescribe-pad-finish.md)
**Estimated Time:** 4 hours
**Status:** 🔄 **BUILT; DEFAULT READY AND OFF** — 6 Dec 2026, not committed. Left: the owner's live AxoAid check (needs the AxoAid consent), and switching the default on in `pad-15`

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - After `pad-01`, every account starts in SOAP, new or old (PT-3, PF-6).
  - The in-app guide AxoAid answers from: `backend/src/services/liora/guide/guide.ts`. The agent rules say a new page, setting, or label also updates it.
  - `docs/Reference/product/cockpit/COCKPIT.md`, the reference for the visit screen. It still says "eight clinical tabs"; the code has six.
  - `DB_SCHEMA.md` has the three settings, from `pad-01`.
  - The cockpit parking lot: `docs/Work/capture/features/cockpit.md`.
- ❌ **What's missing:** The change for new doctors. Any document that says there are two modes.
- ⚠️ **Notes:**
  - On 6 Dec 2026 a search of the guide found no mention of the SOAP tabs by name. Read the guide before deciding where the two modes belong in it.
  - How the default is changed depends on where a doctor's settings row is first created, which `pad-01` found.

**Scope Guard:**
- Expected files touched: the default change (one small migration, or the place a settings row is created), `guide.ts`, `COCKPIT.md`, `FRONTEND_RECIPES.md` if `pad-02` did not add its pattern, the parking lot, and the product plan
- The default change is prepared here and switched on in `pad-15`
- Documents say what exists. No plans or promises in reference docs.

**Reference Documentation:**
- [AI_AGENT_RULES.md](../../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) (Doc drift guard) · [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [COCKPIT.md](../../../../../../../Reference/product/cockpit/COCKPIT.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the default mode for accounts created later. No existing account changes.
  - [x] **RLS verified?** No new column or rule
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — the guide is text the assistant reads; what is sent to a provider does not change in kind
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The default for new doctors
- [x] 1.1 Choose how a new account gets Prescribe, from what `pad-01` found. Write the choice in Notes.
- [x] 1.2 Prepare the change. It changes no account that already exists.
- [x] 1.3 If it is a migration: written, reviewed, and not applied. The owner applies it in `pad-15`. — Not a migration; no migration needed
- [x] 1.4 If it is code: it is off until `pad-15`, through validated config, and can be turned back off

### 2. The in-app guide
- [x] 2.1 Read `guide.ts` and find where the visit screen is described
- [x] 2.2 The guide says there are two ways to write a visit, where the switch is, and what is on the Prescribe page
- [x] 2.3 The guide answers "where do I type medicines, the diagnosis, the vitals?" for each mode
- [x] 2.4 The guide's own tests pass, or are updated for the new text

### 3. Reference documents
- [x] 3.1 `COCKPIT.md`: the two modes, the switch, the Prescribe tab and its default sections, the layouts by mode, where each mode's layout is kept, and how search and commands land
- [x] 3.2 `COCKPIT.md`: correct the tab count where this work touches it
- [x] 3.3 `FRONTEND_RECIPES.md`: the pattern for placing a section outside its tab, if `pad-02` did not add it
- [x] 3.4 `CONTRACTS.md` and `DB_SCHEMA.md`: confirm they match what was built

### 4. Planning documents
- [x] 4.1 The cockpit parking lot: this program under Promoted / done, and the items in the product plan's "Not in v1" under Future features
- [x] 4.2 The product plan and the program README: status lines

### 5. Verification
- [x] 5.1 Every link in the changed documents resolves
- [x] 5.2 Backend type-check, lint, and the guide's tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No account that exists changes mode (PP-7).
- Nothing is switched on in this task (PF-6).
- Never read `process.env` outside validated config.
- The guide describes the product. It gives no clinical advice and makes no claim the product does not meet.

---

## ✅ Acceptance & Verification Criteria

- [x] The default change is ready, reviewed, and off
- [ ] AxoAid, asked on a test account where to type medicines, answers correctly for both modes — the guide text is in every slice and tested; the live ask is left to the owner, because AxoAid first asks the doctor to agree to sending text to OpenAI, and that agreement is the owner's
- [x] `COCKPIT.md` matches the screen
- [x] The parking lot lists what was left for later

---

## 📝 Notes

**Done 6 Dec 2026. Not committed. No migration.**

### 1.1 The choice: a config date, not a migration

`pad-01` found that settings rows are created lazily, and a doctor with no row reads the in-code default. Changing the column default or `DEFAULT_SETTINGS` would therefore also move **existing** doctors who never saved a setting (no row yet) into Prescribe, which PP-7 forbids. PP-7 also says who stays in SOAP: an account that existed when the default was switched on. So the rule is keyed to the account's creation time:

- `PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM` (validated in `backend/src/config/env.ts`; ISO 8601 with a zone; an empty value counts as unset). **Unset today = off**: every account starts in SOAP, exactly as before.
- When set, a doctor **with no settings row** whose account was created at or after that moment starts in Prescribe. Any row that exists keeps its mode. Unset it to switch back; accounts that already have a row keep what they have.
- `backend/src/services/visit-writing-mode-default.ts`: the pure rule, the account read (Supabase admin `getUserById`, only when the date is set; any failure → SOAP; nothing about the account is logged), and a helper that creates the row first for the upsert path.
- Wired into the four places a doctor without a row is met: the settings read (`getDoctorSettingsForUser`), the first settings save (insert branch; a save that sets the mode keeps the doctor's choice), the letterhead/branding first insert (`letterhead-service.ts`), and saving layout presets (row created first with `ignoreDuplicates`, so an existing row is never overwritten).
- `pad-15`: on the owner's yes, set `PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM` to the moment of the yes in the backend environment and restart. `backend/.env.example` documents it.

### 2. The guide

`guide.ts` had one line for the visit screen, and AxoAid does not open on a visit: asked from another page, it sees only the glossary and each page's first sentence. So the two modes went into the **glossary** (sent with every ask): the switch, the Prescribe page's sections in order and Manage sections, and where complaints, vitals and examination, the diagnosis and medicines sit in SOAP. The visit entry gained the switch, Manage sections and Custom section. Longest slice before: 4,701 of 6,000; still under the limit (tested). No clinical advice.

### 3. Reference documents

- `COCKPIT.md`: "eight clinical tabs" corrected to the six in `COCKPIT_TAB_ORDER` plus the Prescribe tab (the old table listed Snapshot, History and Investigations tabs that no longer exist; investigations live in Plan). New "The Prescribe page" section: default sections, content always shows, Manage sections, custom sections, search / `/` bar / describe box landing (pad-12), phones and keyboard (pad-13). Mobile, Persistence (mode, page lists, the new-account default, the `::prescribe` browser layout) and Key files updated. Every link resolves. Not claimed: that folding a section on the page leaves the SOAP tab's fold memory alone (PA-7 covers order and hidden list only, and this was not checked).
- `FRONTEND_RECIPES.md`: F8 Section placement already added by `pad-02`. No change.
- `DB_SCHEMA.md`: `objective_custom_sections` (migration 299, `pad-10`) was missing; added with its three sibling custom-section columns. The `visit_writing_mode` line notes the new-account rule.
- `CONTRACTS.md`: does not list doctor-settings fields; nothing to change.

### 4. Planning documents

Parking lot (`docs/Work/capture/features/cockpit.md`): prescribe-pad under Promoted / done (unticked until `pad-15`); the six "Not in v1" features under Future features; the phone stacking question under Decisions needed; the repeated desk-vitals 400 under Debt.

### Checks

- New: `backend/tests/unit/services/visit-writing-mode-default.test.ts` (13): off reads no account; new vs older account; unreadable account → SOAP; the read, the first save (with and without a chosen mode), presets, and an existing row left alone. Config parsing checked separately (unset, empty, `Z`, `+05:30`, bad value refused).
- `guide.test.ts`: new test that every page's slice carries both modes. AxoAid tests: 20 suites, 138 passed.
- Backend `tsc --noEmit`: no errors outside the numbered duplicate files. ESLint on the changed source files: clean.
- Backend unit suite: 60 failed (44 suites), the recorded baseline; none in settings, letterhead, presets, config or AxoAid.
- Not covered by a test: the letterhead first-insert line (same helper; a storage mock would be needed).
- Browser: the backend dev server had not reloaded since 20:13, so it was restarted (terminal "backend dev"); the visit opens in Prescribe with 11 sections. The live AxoAid ask stopped at its consent screen ("Not now" pressed).
- While checking, `npx tsx` fetched the `tsx` package into the npm cache once; it is not added to the project.

---

## 🔗 Related Tasks

- [`pad-01`](../../p1-tab/Tasks/task-pad-01-mode-and-page-settings.md) — the settings and where a row is created
- [`pad-15`](./task-pad-15-close-gate.md) — switches the default on

---

**Last Updated:** 2026-12-06
