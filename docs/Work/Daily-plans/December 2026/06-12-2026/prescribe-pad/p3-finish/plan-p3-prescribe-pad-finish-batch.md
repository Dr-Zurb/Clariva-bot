# Plan p3 — Prescribe pad: finish

## 6 Dec 2026 — Batch `prescribe-pad` / `p3-finish` (`pad-12`…`pad-15`)

> **Status:** 🔄 In progress. `pad-12` done 6 Dec 2026 (built, tested, walked in both modes; not committed). `pad-13` built, tested and walked 6 Dec 2026, not committed; the owner's look on a phone is left. `pad-14` built 6 Dec 2026, not committed; the default is ready and off. `pad-15` close gate walked 6 Dec 2026, not committed: same visit gives the same saved visit, PDF and patient text in both modes; five defects found and fixed (half-entered follow-up broke saves; allergy search crash; a new allergy not checked until reload; allergy alert could not be acknowledged; a voice/text visit hid Examination for every visit). The owner said yes 6 Dec 2026; the new-doctor default is on in the local backend (from 2026-12-06T16:52:45+00:00). Left: the same value on Render (the owner skipped a new-account test).
> **Production:** this phase ends with the close gate. After it, and the owner's yes, a new doctor starts in Prescribe.
> **Prior phase:** [`../p2-arrange/`](../p2-arrange/plan-p2-prescribe-pad-arrange-batch.md). Inherit PT-1…PT-10 and PA-1…PA-8.
> **Product plan:** [`v1.md`](../../../../../Product%20plans/prescribe-pad/v1.md). Inherit PP-1…PP-16.
> **Exec order:** [`Tasks/EXECUTION-ORDER-p3-prescribe-pad-finish.md`](./Tasks/EXECUTION-ORDER-p3-prescribe-pad-finish.md)
> **Implementer:** owner's choice. Tasks marked *owner review* change what a doctor sees while writing a visit.

---

## Why this phase

After Phase 2 the page works, and three things around it still assume SOAP tabs:

- **Field search and its jump name a SOAP tab.** `rx-fields.ts` ties every field to Subjective, Objective, Assessment or Plan, and `rx-focus.ts` re-opens that tab. In Prescribe mode the tab is not there.
- **The `/` command bar un-hides a section in its tab** (`command-bar/rx-hidden-set.ts`), not on the page.
- **Phones were only kept working.** Below the large screen size the visit screen shows tabs as a flat list (`CockpitMobileFallback.tsx`). Nobody has looked at the Prescribe page there.

No document yet says there are two modes: not the in-app guide, not `COCKPIT.md`. And every account is still in SOAP by default.

---

## How it works

```
 in Prescribe mode
   field search ──▶ jump ──▶ the section on the Prescribe page: shown, opened, focused      pad-12
   `/` command bar ──▶ brings a hidden section onto the page, or sets a value                pad-12
   describe the visit ──▶ what is applied lands on the page                                  pad-12

 phones and keyboards                                                                         pad-13
   Prescribe is one of the tabs in the flat list · one column · Send stays reachable
   the Tab key moves down the page in the page's order

 the default and the documents                                                                pad-14
   the in-app guide · COCKPIT.md · the schema notes · the parking lot
   the change that makes a new doctor start in Prescribe, ready and not yet switched on

 close gate ──▶ the owner's yes ──▶ a new doctor starts in Prescribe                          pad-15
```

---

## Decision lock

Inherit PP-1…PP-16, PT-1…PT-10 and PA-1…PA-8. Phase-local:

| ID | Decision |
|---|---|
| **PF-1** | **A jump lands on the page.** In Prescribe mode a jump shows the section if it is hidden, opens it if it is folded, scrolls to it, and puts the cursor in the field. |
| **PF-2** | **Words follow the mode.** In Prescribe mode a search result does not name a SOAP tab the doctor cannot see. |
| **PF-3** | **SOAP mode is untouched** (PP-5). Search, the command bar, and the describe box behave as today in SOAP mode. |
| **PF-4** | **On a phone the page is one column.** Prescribe is one of the tabs in the flat list. The safety strip and Send stay reachable. The switch is reachable on a phone. |
| **PF-5** | **The keyboard follows the page.** The Tab key moves through the sections in the order they are on the page, and the focused field is always visible. |
| **PF-6** | **The default changes last.** Until the close gate passes and the owner says yes, every account, new or old, starts in SOAP. `pad-14` prepares the change. `pad-15` switches it on. |

---

## Acceptance gate

- [ ] In Prescribe mode, searching for a vital and choosing it puts the cursor in that vital on the page
- [ ] The same for a section that is hidden on the page: it is brought in first
- [ ] In Prescribe mode the `/` command bar brings a hidden section onto the page and sets a vital
- [ ] What the describe-the-visit box applies shows on the page
- [ ] In SOAP mode all three behave as before
- [ ] On a phone-sized screen a whole visit can be written on the Prescribe page and sent, and the mode can be switched
- [ ] With the keyboard alone a visit can be written top to bottom on the page
- [ ] The in-app guide answers "where do I type medicines?" correctly for both modes
- [ ] `COCKPIT.md` describes the two modes, the switch, and the Prescribe tab
- [ ] Every Phase 1 and Phase 2 gate item still passes
- [ ] The same entries written in either mode give the same saved visit and the same prescription PDF
- [ ] After the owner's yes: a newly created test doctor starts in Prescribe, and an account that existed before is still in SOAP

---

## Scope Guard — DO NOT TOUCH

- No change to what field search indexes. Custom sections stay out of it.
- No change to what the describe box understands or how it asks before applying
- No change to any AI behaviour
- No Prescribe page for walk-in visits
- No hint or tour for the switch
- No new section titles
- Ignore the numbered duplicate files (`* 2.ts` and so on).

---

## Owner decisions in this phase

1. **The yes that makes a new doctor start in Prescribe,** after `pad-15` passes. If that change is a migration, the owner applies it.
2. **A look at the page on a phone** before `pad-13` merges.

---

## Tasks

| ID | Title | Size | Depends on | Review |
|----|-------|------|------------|--------|
| [`pad-12`](./Tasks/task-pad-12-find-and-jump.md) | Search, commands, and the describe box land on the page | M | Phase 2 gate | — |
| [`pad-13`](./Tasks/task-pad-13-phones-and-keyboard.md) | Phones, narrow screens, and the keyboard | M | pad-12 | owner |
| [`pad-14`](./Tasks/task-pad-14-default-guide-and-docs.md) | The default for new doctors, the in-app guide, and the reference docs | S | pad-12, pad-13 | owner (migration, if one) |
| [`pad-15`](./Tasks/task-pad-15-close-gate.md) | Close gate | S | all above | owner |

---

## Read before starting

[`AGENTS.md`](../../../../../../../AGENTS.md) · [`AI_AGENT_RULES.md`](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md) · [`COCKPIT.md`](../../../../../../Reference/product/cockpit/COCKPIT.md) · [`FRONTEND_STANDARDS.md`](../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [`FRONTEND_RECIPES.md`](../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) · [`CODE_CHANGE_RULES.md`](../../../../../process/CODE_CHANGE_RULES.md) · [`DEFINITION_OF_DONE.md`](../../../../../../Reference/engineering/development/DEFINITION_OF_DONE.md) · the [rx-fast-entry plan](../../../../../Product%20plans/plan-rx-fast-entry.md) for `pad-12`

---

**Last Updated:** 2026-12-06
