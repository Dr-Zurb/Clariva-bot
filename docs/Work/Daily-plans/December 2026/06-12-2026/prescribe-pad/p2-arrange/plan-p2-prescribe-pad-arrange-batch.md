# Plan p2 — Prescribe pad: arrange

## 6 Dec 2026 — Batch `prescribe-pad` / `p2-arrange` (`pad-07`…`pad-11`)

> **Status:** 🟡 Built and walked 6 Dec 2026 (`pad-07`–`pad-11`). Migration `299` applied. Not committed. Left: the owner's look at Manage sections (`pad-09`), a real hand drag, one real send, and two owner decisions found by the gate (see `pad-11`).
> **Production:** behind the mode. Only doctors in Prescribe mode see any of it.
> **Prior phase:** [`../p1-tab/`](../p1-tab/plan-p1-prescribe-pad-tab-batch.md). Inherit PT-1…PT-10.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/prescribe-pad/v1.md). Inherit PP-1…PP-16.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p2-prescribe-pad-arrange.md`](./Tasks/EXECUTION-ORDER-p2-prescribe-pad-arrange.md)
> **Implementer:** owner's choice. Tasks marked *owner review* change what a doctor sees while writing a visit.

---

## Why this phase

After Phase 1 every doctor in Prescribe mode has the same page:

- **The order is fixed.** A doctor who wants Diagnosis before Reports cannot have it.
- **Only eleven sections are reachable.** Family history, Referral, and private notes exist in the SOAP tabs and cannot be brought onto the page.
- **Custom sections do not show.** A doctor who made one in a SOAP tab does not see it on the page.

The owner's decision on 6 Dec 2026: the doctor can change the order and add custom sections as they like, and everything outside the default list is reached from Manage sections.

---

## How it works

```
 the doctor's account
   the Prescribe order · the Prescribe hidden list (settings from pad-01)
        │ read once for the visit page                                             pad-07
        ▼
 the Prescribe page
   sections in the doctor's order
   ├─ move a section: drag, or up and down from the keyboard ──▶ saved             pad-08
   ├─ Manage sections: show, hide, bring back, reset to default ──▶ saved          pad-09
   └─ custom sections: show an existing one, make a new one                        pad-10

 a section that holds something for this visit always shows (PP-13)
 none of this changes a SOAP tab's own order or hidden list (PP-10)
```

---

## Decision lock

Inherit PP-1…PP-16 and PT-1…PT-10. Phase-local:

| ID | Decision |
|---|---|
| **PA-1** | **The doctor's order replaces the default.** With nothing saved, the page shows the PP-3 list. A saved order is used as it is. |
| **PA-2** | **A doctor's page does not change by itself.** A section added to the product later is listed in Manage sections, hidden, until the doctor brings it in. A saved name that no longer exists is ignored. |
| **PA-3** | **Hidden never hides what was written** (PP-13). A hidden section with content for this visit shows at its place in the doctor's order, or below the last section if it has none. |
| **PA-4** | **Move by drag and by keyboard,** as the SOAP tabs allow today. The new order is saved as the doctor makes it. If saving fails, the page keeps the new order for this visit and says it was not saved. |
| **PA-5** | **One menu, by title.** Manage sections lists every section from all four groups by its title. It does not ask the doctor to know which SOAP tab a section belongs to. |
| **PA-6** | **Reset asks first.** Reset to default restores the PP-3 order and hidden list after the doctor confirms. It does not touch any SOAP tab's settings or anything written in a visit. |
| **PA-7** | **The page and the tabs are independent** (PP-10). Nothing done on the page writes a SOAP tab's order or hidden list, and the reverse. |
| **PA-8** | **Custom sections wait for one answer.** Showing an existing custom section needs no decision. Making a new one from the page needs the owner's answer in `pad-10`. |

---

## Acceptance gate

- [x] A test doctor moves Diagnoses above Reports and Vitals to the bottom. After a reload, and in a second browser, the order is the same.
- [x] The same moves can be made with the keyboard alone
- [x] Hiding Advice & education removes it from the page. Manage sections brings it back.
- [x] Family history is brought in from Manage sections, placed between two sections, and works
- [x] A hidden section that holds something for this visit still shows (PP-13)
- [x] Reset to default restores the PP-3 page after a confirm
- [x] None of the above changed any SOAP tab's order or hidden list. Changing a SOAP tab's order did not change the page.
- [x] A custom section the test doctor already had can be shown on the page and edited
- [x] A new custom section can be made from the page. It is saved with the visit, and it shows and prints where the owner decided in `pad-10`.
- [x] Every Phase 1 gate item still passes
- [x] Frontend `tsc --noEmit` and lint show no new errors against the recorded baseline

---

## Scope Guard — DO NOT TOUCH

- No change to the four per-tab Manage sections menus or to how a SOAP tab reorders
- No new kind of custom section and no change to how custom sections are saved, beyond what the owner decides in `pad-10`
- No change to field search, the `/` command bar, or the describe box. That is `pad-12`.
- No new section titles
- No migration. The settings came with `pad-01`. If a task finds it needs one, stop and say so.
- Ignore the numbered duplicate files (`* 2.ts` and so on).

---

## Owner decisions in this phase

1. **Where a custom section made on the Prescribe page is stored** (`pad-10`). Today a custom section belongs to one of the four tabs. The task reports where each kind prints and what reads it, with a recommendation.
2. **A look at Manage sections in the browser** before `pad-09` merges.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`pad-07`](./Tasks/task-pad-07-page-order-and-hidden-list.md) | The page's own order and hidden list | M | Phase 1 gate | — |
| [`pad-08`](./Tasks/task-pad-08-reorder-on-the-page.md) | Move a section on the page | M | pad-07 | — |
| [`pad-09`](./Tasks/task-pad-09-manage-sections.md) | Manage sections for the page | M | pad-07, pad-08 | owner |
| [`pad-10`](./Tasks/task-pad-10-custom-sections.md) | Custom sections on the page | M | pad-09 | owner (decision) |
| [`pad-11`](./Tasks/task-pad-11-phase-2-gate.md) | Phase 2 gate | S | all above | — |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COCKPIT.md`](../../../../../../Reference/product/cockpit/COCKPIT.md) · [`FRONTEND_STANDARDS.md`](../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [`FRONTEND_RECIPES.md`](../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md)

---

**Last Updated:** 2026-12-06
