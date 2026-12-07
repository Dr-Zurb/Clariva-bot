# Task pad-01: The mode and the page settings on the doctor's account

## 📋 Task Overview

The doctor's account can hold three new things: which mode they write visits in (Prescribe or SOAP), the order of sections on their Prescribe page, and the sections they have hidden there. The server accepts and returns them, and the frontend's settings client knows them. No screen uses them yet.

**Program / Phase:** prescribe-pad · Phase 1 (tab)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/prescribe-pad/v1.md) — PP-7, PP-10, PP-16
**Batch:** [`plan-p1-prescribe-pad-tab-batch.md`](../plan-p1-prescribe-pad-tab-batch.md) — PT-3
**Execution order:** [`EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./EXECUTION-ORDER-p1-prescribe-pad-tab.md)
**Estimated Time:** 4 hours
**Status:** 🟡 **CODE DONE 2026-12-06** — not committed; migration `297` waits for the owner to apply it

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `doctor_settings` already holds a doctor's screen preferences: each tab's section order, hidden list, and open or closed sections (migrations `146`, `148` and the ones after them), a consult template override (`106`), and saved layouts (`099`, `112`).
  - Backend: the fields in `backend/src/types/doctor-settings.ts` (~L341–461), their checks in `backend/src/utils/validation.ts` (~L1556–1845, with a size cap per list), and `backend/src/services/doctor-settings-service.ts`.
  - Frontend: `getDoctorSettings` and `patchDoctorSettings` in `frontend/lib/api.ts` (~L541, ~L550). `useRxFormProviderSetup.ts` loads the section settings once for the visit page.
  - Migration `146` records that the row-level rule on `doctor_settings` (migration `009`) covers every column, so a new column needs no new rule.
- ❌ **What's missing:** A field for the mode. An order and a hidden list for a page that mixes sections from all four tabs.
- ⚠️ **Notes:**
  - The latest migration on 6 Dec 2026 is `296`. Another program is adding migrations the same week. Take the next free number at the time of writing.
  - `cockpit_template_override` (`106`) is a different thing: it forces a consult template. Do not reuse it for the mode.
  - Custom section names have the same form in all four tabs (`custom_block:` and an id). A name in the combined order must point at one section only.
  - Where a doctor's settings row is first created was not checked while planning. `pad-14` needs it to make a new doctor start in Prescribe.
  - On 6 Dec 2026 `CONTRACTS.md` did not list the per-tab section settings. `DB_SCHEMA.md` has a `doctor_settings` section (~L429).

**Scope Guard:**
- Expected files touched: one new migration, the three backend files above, their tests, `frontend/lib/api.ts` types, `DB_SCHEMA.md`
- No screen reads or writes the new settings in this task
- No change to any existing setting

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md) · [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — doctor preferences only, no patient data
  - [ ] **RLS verified?** Confirm the existing rule on `doctor_settings` covers the new columns. Do not widen it.
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N — the settings go when the doctor's settings row goes

---

## ✅ Task Breakdown

### 1. The migration
- [x] ✅ 1.1 Read the earlier migrations in number order, as the migration rules require - **Completed: 2026-12-06** (the `doctor_settings` ones: 009, 146, 173, 178, 221, and the latest, 296)
- [x] ✅ 1.2 One migration adds the three settings (PT-3). It can be run twice safely, and its header documents the rollback, as migration `146` does. - **Completed: 2026-12-06** (`backend/migrations/297_doctor_settings_prescribe_pad.sql`)
- [x] ✅ 1.3 Every account is in SOAP afterwards: the ones that exist when it runs, and the ones created later (PT-3) - **Completed: 2026-12-06** (column default `soap`, and the in-code default for a doctor with no row)
- [x] ✅ 1.4 Find where a doctor's settings row is first created and write it in Notes. `pad-14` uses it to make a new doctor start in Prescribe. - **Completed: 2026-12-06**
- [x] 1.5 Hand the migration to the owner to apply. Write down the date it was applied. — handed over 6 Dec 2026; not applied yet

### 2. The server
- [x] ✅ 2.1 The mode accepts two values only - **Completed: 2026-12-06**
- [x] ✅ 2.2 The order and the hidden list are bounded in size, as the per-tab lists are - **Completed: 2026-12-06** (160 names: four tabs of 40; each name at most 100 characters)
- [x] ✅ 2.3 A name in either list points at one section across all four groups, including custom sections - **Completed: 2026-12-06** (`tab:sectionId`)
- [x] ✅ 2.4 The settings read returns all three. The settings update accepts each one by itself. - **Completed: 2026-12-06**
- [x] ✅ 2.5 Tests: each value accepted, bad values refused, another doctor's settings untouched - **Completed: 2026-12-06**

### 3. The frontend settings client
- [x] ✅ 3.1 The client's types know the three settings - **Completed: 2026-12-06** (`frontend/types/doctor-settings.ts`, which `lib/api.ts` uses)
- [x] ✅ 3.2 No component changes - **Completed: 2026-12-06**

### 4. Documents
- [x] ✅ 4.1 `DB_SCHEMA.md`: the three settings under `doctor_settings` - **Completed: 2026-12-06**
- [x] ✅ 4.2 `CONTRACTS.md`: update only if it lists doctor settings fields. A contract change needs the owner's yes. - **Completed: 2026-12-06** (it does not list them; no change)

### 5. Verification
- [x] ✅ 5.1 Backend type-check, lint, and the doctor settings tests - **Completed: 2026-12-06**
- [x] ✅ 5.2 Frontend `tsc --noEmit` shows no new errors against the recorded baseline - **Completed: 2026-12-06** (137)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Validate in the controller with Zod before the service, as the other settings do. No `try`/`catch` in the controller.
- The settings hold a mode and section names only. No patient data, no free text (PP-16).
- Follow the pattern of the existing per-tab settings. Do not invent a new shape for the response.
- Nothing is logged beyond what the settings update logs today.

---

## ✅ Acceptance & Verification Criteria

- [ ] After the owner applies the migration, an existing test doctor's settings and a newly created test doctor's settings both say SOAP
- [ ] Each of the three settings can be saved and read back for a test doctor — unit-tested against a mocked database; the live check waits for the migration
- [x] A bad mode, an oversized list, and a name that is not a section are refused with the standard validation error
- [x] The row-level rule is unchanged and still keeps one doctor from another's settings — the migration adds no policy (tested); the server also refuses another doctor's id before touching the database (tested)

---

## 📝 Notes

**6 Dec 2026 — built. Not committed. Migration not applied.**

**For the owner: apply `backend/migrations/297_doctor_settings_prescribe_pad.sql`.** It only adds three columns with defaults and checks. It changes no existing data and no row-level rule. It can be run twice. The rollback is in its header. 296 was the latest number, and no other branch has 297 or higher.

**Built.**
- `visit_writing_mode`: `soap` or `prescribe`, default `soap`.
- `prescribe_section_order` and `prescribe_section_hidden`: lists of names in the form `tab:sectionId` (`plan:medications`, `subjective:custom_block:<uuid>`). This is the same key the placement uses (`placementKey`), so `pad-07` needs no translation.
- `backend/src/types/prescribe-section-order.ts` checks a name against the four tabs' own section lists. Validation is in `utils/validation.ts`, and the field list, the read normalizer and the default are in `services/doctor-settings-service.ts`.
- **Stricter than the per-tab lists, as this task asks.** A save with a name that is not a section is refused (400). The per-tab lists drop such a name quietly. On read, a stored name that is no longer a section is dropped, so a renamed section never breaks the settings read. `pad-07` should send only names it got from the section lists.

**Where a settings row is first created (1.4, for `pad-14`).** Rows are created lazily. A doctor with no row reads the in-code `DEFAULT_SETTINGS` in `doctor-settings-service.ts`. The row is inserted by whichever comes first:
- the first settings save (`updateDoctorSettings`, the insert branch);
- the letterhead image upload (`letterhead-service.ts`, ~L535);
- saving a layout preset (the `cockpit_layout_presets` upsert, ~L2101).
To make new doctors start in Prescribe, `pad-14` must change both the column default and `DEFAULT_SETTINGS`. An account that already has a row keeps what it has.

**Checks run.**
- New tests: `tests/unit/utils/doctor-settings-prescribe-pad.test.ts` (37) and `tests/unit/migrations/297-doctor-settings-prescribe-pad-migration.test.ts` (6), all pass.
- All doctor-settings, settings-validation and migration tests: 1,017 passed.
- Full backend suite: 60 failed, the same as the recorded baseline of 60; none in doctor settings.
- Backend `tsc --noEmit`: no errors outside the numbered duplicate files.
- Backend ESLint on the changed source files: no new problems. Two older errors (`_drop`, `_legacy` in `validation.ts`) are in committed code. Test files are not in the backend lint project.
- Frontend `tsc --noEmit`: 137, unchanged.

- Migration `297` applied by the owner on 6 Dec 2026, confirmed with a read-only column check.

---

## 🔗 Related Tasks

- [`pad-05`](./task-pad-05-switch-and-layouts.md) — reads and saves the mode
- [`pad-07`](../../p2-arrange/Tasks/task-pad-07-page-order-and-hidden-list.md) — reads and saves the order and the hidden list
- [`pad-14`](../../p3-finish/Tasks/task-pad-14-default-guide-and-docs.md) — prepares the default for new doctors

---

**Last Updated:** 2026-12-06
