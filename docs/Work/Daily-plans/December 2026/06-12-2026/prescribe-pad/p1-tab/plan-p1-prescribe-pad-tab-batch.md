# Plan p1 — Prescribe pad: the tab

## 6 Dec 2026 — Batch `prescribe-pad` / `p1-tab` (`pad-01`…`pad-06`)

> **Status:** 🔄 In progress. `pad-01` to `pad-05` done and walked in the browser 6 Dec 2026 (`pad-06`: all flows pass). Migration `297` applied. Not committed. Left: the owner's look and one real video call.
> **Production:** behind the mode. Every account, new or old, stays in SOAP and sees one new thing: the switch on the top row. A doctor who uses the switch sees the new page.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/prescribe-pad/v1.md). Inherit PP-1…PP-16.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p1-prescribe-pad-tab.md`](./Tasks/EXECUTION-ORDER-p1-prescribe-pad-tab.md)
> **Implementer:** owner's choice. Tasks marked *owner review* change what a doctor sees while writing a visit. The owner looks at them in the browser before merge.

---

## Why this phase

A doctor who does not think in SOAP cannot find where to type today:

- **The note is in four tabs.** `cockpit-tabs.tsx` registers Subjective, Objective, Assessment and Plan beside Consult and AxoAid.
- **The Plan tab is medicines and orders only.** It is the visit form with everything else switched off (`cockpit-tabs.tsx` ~L247–265).
- **The form can already stack all four,** in SOAP order, with no Patient background and no Allergies (`PrescriptionFormCompositionRoot.tsx` ~L103–121).
- **No section can leave its tab.** Each tab file draws its own sections in its own order.

This phase gives the doctor one page with the eleven sections in the order the owner chose, and a switch to go back to the tabs. Order, hiding, and custom sections come in Phase 2.

---

## How it works

```
 the doctor's account                                                              pad-01
   mode: Prescribe or SOAP · the Prescribe order · the Prescribe hidden list
        │
        ▼
 the visit screen reads the mode                                                   pad-05
   ├─ Prescribe ──▶ tabs offered: Consult · Prescribe · AxoAid
   │                layouts: Consult + Prescribe · Prescribe only
   └─ SOAP ───────▶ tabs offered: as today · layouts: Call · Notes · Write · After
   the switch on the top row changes the mode and saves it

 the Prescribe page                                                                pad-04
   one visit form, with the patient
   eleven sections in the PP-3 order, each one the section its SOAP tab shows
        ▲
        │ sections placed outside their tab, each tab's logic running once         pad-02 · pad-03
   Objective · Subjective · Assessment · Plan
```

---

## Decision lock

Inherit PP-1…PP-16. Phase-local:

| ID | Decision |
|---|---|
| **PT-1** | **One copy of each tab's logic.** On the Prescribe page the logic of each of the four tabs runs once for the visit. Because the Prescribe tab and the SOAP tabs are never on the screen together (PP-2), no section is ever mounted twice. |
| **PT-2** | **A fixed page in this phase.** The page shows the PP-3 sections in the PP-3 order. There is no reorder, no hide, and no Manage sections on the page yet. A doctor's SOAP hidden lists do not affect the page. |
| **PT-3** | **One migration for all three settings.** The mode, the Prescribe order, and the Prescribe hidden list go in together, so the owner applies one. Every account starts in SOAP, new or old; the default for new doctors changes at the close gate (`pad-14`, `pad-15`). This phase reads and writes only the mode. Phase 2 uses the other two. |
| **PT-4** | **Controls that act on a whole tab are not on the page.** Tab headings, each tab's Manage sections menu, tab-wide Clear all, whole-tab templates, and each tab's drag handles are left out. Section headers, folding, template buttons inside a section, and last-visit strips stay. |
| **PT-5** | **The page hosts the visit form the Plan tab hosts today.** Send, preview, templates, and the interaction and allergy checks keep working. Entry mode, the photo option, and the safety strip stay where they are today. |
| **PT-6** | **No flash of the wrong mode.** Until the mode is known, neither mode is drawn. If the mode cannot be loaded, the screen uses the last mode seen in this browser, or the SOAP screen if there is none. |
| **PT-7** | **Switching keeps what is typed.** That includes text in a field the doctor has not left yet. |
| **PT-8** | **Each mode has its own layout memory.** The first two layout shortcuts apply the two Prescribe layouts in Prescribe mode. The other two do nothing there. |
| **PT-9** | **Walk-in visits are not touched.** On a phone the Prescribe tab must open and work; making it good there is `pad-13`. |
| **PT-10** | **Nothing breaks when something points at a SOAP tab.** Field search, the `/` command bar, and the describe-the-visit box may not land in the right place in Prescribe mode until `pad-12`. They must not break the screen or lose what was typed. |

---

## Acceptance gate

- [ ] The owner has applied the migration. Every test account, new or old, is in SOAP until its doctor uses the switch.
- [ ] In Prescribe mode the top row shows the switch and buttons for Consult, Prescribe and AxoAid, and no S · O · A · P buttons
- [ ] For a dummy patient with a chart, the Prescribe page shows the eleven sections in the PP-3 order
- [ ] A whole visit is written on the page and sent with Send Rx & finish: a complaint, vitals, an examination finding, a report, a diagnosis, an investigation, two medicines, advice, and a follow-up
- [ ] Switching to SOAP shows each entry in its tab. Switching back shows them on the page. Nothing is lost, including a half-typed field.
- [ ] The same entries written in Prescribe and in SOAP give the same saved visit and the same prescription PDF
- [ ] An interaction or allergy warning appears in Prescribe mode and must be acknowledged, as in SOAP
- [ ] Each mode keeps its own layout after a reload. Both Prescribe layouts apply from the Layouts menu.
- [ ] The mode is the same after signing in on a second browser
- [ ] In SOAP mode nothing looks or behaves differently. The existing tests for the four tabs pass without being edited.
- [ ] Frontend `tsc --noEmit` and lint show no new errors against the recorded baseline. The backend tests for doctor settings pass.

---

## Scope Guard — DO NOT TOUCH

- No reorder, hide, Manage sections, or custom sections on the page. That is Phase 2.
- No change to where field search, the `/` command bar, or the describe-the-visit box land. That is `pad-12`. They must only fail quietly (PT-10).
- No section is rewritten, renamed, or restyled. No SOAP tab changes for the doctor (PP-5).
- No change to the saved visit, the printed prescription, or anything a patient sees.
- No change to walk-in visits.
- No change to any AI behaviour.
- Ignore the numbered duplicate files (`* 2.ts` and so on). Do not edit or delete them. Report whole-repo `tsc` errors from them; they are not a gate here.

---

## Owner decisions in this phase

1. **The planner's choices in the product plan** (the place of Examination and Allergies, any order from the start, new doctors in Prescribe, a section with content always shows, titles unchanged). Say before `pad-04` starts if any should change.
2. **Applying the migration** from `pad-01`. Only the owner applies migrations.
3. **A look at the page in the browser** before `pad-04` and `pad-05` merge.
4. **Whether the switch is held back if the product launches before the close gate.** Not needed while only test accounts exist.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`pad-01`](./Tasks/task-pad-01-mode-and-page-settings.md) | The mode and the page settings on the doctor's account | M | — | owner (migration) |
| [`pad-02`](./Tasks/task-pad-02-sections-outside-their-tab.md) | Sections can sit outside their tab: Objective and Subjective | L | — | — |
| [`pad-03`](./Tasks/task-pad-03-assessment-and-plan-sections.md) | The same for Assessment and Plan | M | pad-02 | — |
| [`pad-04`](./Tasks/task-pad-04-prescribe-page.md) | The Prescribe page | M | pad-02, pad-03 | owner |
| [`pad-05`](./Tasks/task-pad-05-switch-and-layouts.md) | The switch, the tabs by mode, and the layouts | L | pad-01, pad-04 | owner |
| [`pad-06`](./Tasks/task-pad-06-phase-1-gate.md) | Phase 1 gate | S | all above | — |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COCKPIT.md`](../../../../../../Reference/product/cockpit/COCKPIT.md) · [`FRONTEND_ARCHITECTURE.md`](../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [`FRONTEND_STANDARDS.md`](../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [`FRONTEND_RECIPES.md`](../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md) · for `pad-01`: [`MIGRATIONS_AND_CHANGE.md`](../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [`DB_SCHEMA.md`](../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

**Last Updated:** 2026-12-06
