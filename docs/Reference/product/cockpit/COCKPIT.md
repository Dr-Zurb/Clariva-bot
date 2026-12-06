# Cockpit architecture reference

> **Single source of truth for cockpit state.** As of **2026-06-02**, the
> **Cockpit v3** program is **shipped**: the live appointment-detail cockpit is
> `CockpitV3Shell` (editor groups + pane palette + always-on tabs + Cursor-style
> drag-and-drop). The legacy `PatientProfileShell`, customize mode, the 5-zone
> `PaneDropOverlay`, and the `NEXT_PUBLIC_COCKPIT_V3` flag are **deleted**
> (cv3x-03). This file describes the **post-cutover** world only.
>
> Prior product plans (`plan-cockpit-v2.md`, `plan-cockpit-v3.md`) and the
> pane-freedom program remain in `docs/Work/Product plans/` and daily-plans
> folders for history. **Future cockpit work updates this file** in each batch's
> close-out task.

> Agent-facing map of the patient-profile cockpit shell, Rx form wiring, and
> production mount points. Last cutover doc pass: **cv3x-04** (2026-06-02).

---

## Composition root and shared form state

All prescription SOAP fields on the appointment-detail page share **one**
`<RxFormProvider>` lifted at the top of `PatientProfilePage`. The cockpit v3
shell sits **inside** that provider stack; clinical-safety chrome is passed in
as anchored docks.

```
PatientProfilePage
└── RxFormProvider                    ← single autosave timer (DL-30)
    └── RxSafetyProvider
        └── RxFormActionsBridgeProvider
            └── PrescriptionFormShellProvider
                └── SideSheetHost
                    └── CockpitV3Shell  ← editor-group canvas (live)
                        ├── safetyDock  → SafetyStickyStrip (anchored)
                        ├── describeSlot → VisitDescribeFormBar (palette on lg+)
                        ├── actionDock  → PlanActionFooter (anchored)
                        └── panes       → flat tab registry (buildCockpitTabs)
```

**Mount surfaces (DL-30):**

| Surface | Path | Notes |
|---|---|---|
| Appointment detail (desktop + mobile) | `frontend/app/dashboard/appointments/[id]/page.tsx` → `PatientProfilePage` | Canonical route; v3 flat-tab registry. |
| Rx column (desktop) | `plan` tab → `RxPane` → `RxWorkspace` → `PrescriptionForm` | Same provider as Subjective/Objective tabs. |
| Rx pill (mobile `<lg`) | `CockpitMobileFallback` pill bar → `RxWorkspace` | Flat mobile view; no editor-group splits. |

In-call mini-panel and post-call summary still use `PrescriptionForm` through
their own trees; they are **not** wrapped by `PatientProfilePage`'s provider.
Regression-test those separately.

**ESLint:** Direct `<ResizablePanelGroup>` usage outside
`CockpitGroupView.tsx` is forbidden. Mount panes through the v3 shell and the
`PaneDefinition` contract in `foundation.ts`.

---

## Live shell — Cockpit v3 (cv3x-03 cutover)

**Route:** `/dashboard/appointments/[id]`  
**Shell:** `frontend/components/patient-profile/v3/CockpitV3Shell.tsx`  
**Tab registry:** `frontend/lib/patient-profile/v3/cockpit-tabs.tsx` (`buildCockpitTabs`, `buildWalkInCockpitTabs`)  
**Layout hook:** `useCockpitV3Layout` → `useShellLayout` (same `PaneTreeNode` v5 shape)  
**Persistence key:** `patient-profile/v5-tree-layout::<storageKey>` — default `patient-profile/v5-tree-layout::telemed-video` (`TELEMED_VIDEO_LAYOUT_STORAGE_KEY`); walk-in uses `WALKIN_LAYOUT_STORAGE_KEY`.

### Interaction model (always on — no customize mode)

| Capability | How it works |
|---|---|
| **Add / remove panes** | Header **pane palette** (`CockpitPalette`) — toggle each of the visit's tabs on/off (six in SOAP mode, three in Prescribe mode — see below); blank canvas shows discoverable add affordance. |
| **Move / split / tab** | Grab any tab → **Cursor-style** single translucent preview (`CockpitDropOverlay`) → drop on left/right half (column), top/bottom half (row), or tab bar (stack as tab). **No mode toggle.** |
| **Context menu** | Right-click tab/header → `CockpitLeafMenu` — move/split/extract (keyboard / no-pointer path). |
| **Resize** | `react-resizable-panels` inside `CockpitGroupView` at every split depth. |
| **Caps** | `MAX_LEAVES = 10`, `MAX_PANES_PER_TABS = 6` — soft toast on hit (v3-DL-7). |
| **Live-consult guard** | `body` tab not draggable while `consultActive` (v3-DL-6). |

The pure mutation engine is **unchanged** from pane-freedom / v2:
`layout-tree-mutations.ts` (`dropPaneIntoZone`, `addToTabsNode`, `extractFromTabsNode`, `setActiveTab`, …). v3 only replaced the **renderer + overlay UX**.

### Anchored clinical-safety chrome (v3-DL-6)

These render as **fixed shell docks** outside the draggable tree — never
hideable, never draggable:

| Piece | Component | Mount |
|---|---|---|
| Safety strip | `SafetyStickyStrip` | `safetyDock` prop on `CockpitV3Shell` |
| Send footer | `PlanActionFooter` | `actionDock` prop on `CockpitV3Shell` |

`RxFormActionsBridgeProvider` stays at the **page root** so the docked footer
fires `sendAndFinish` regardless of where the `plan` tab is dragged.

### Desktop layout sketch

```
┌──────────────────────────────────────────────────────────────────────────┐
│ (app Header hidden on /dashboard/appointments/:id — CKD-DL-4)             │
│ CockpitContextSurface (one border, one bg)                                │
│   CockpitHeader — ← All N/M · prev · #token Name age/sex · next · kebab   │
│   Context row (lg+): vitals · brief  — collapses when empty (CKD-DL-1)    │
├──────────────────────────────────────────────────────────────────────────┤
│ SafetyStickyStrip (anchored — never in the tree)                          │
├──────────────────────────────────────────────────────────────────────────┤
│ Palette: [describe…] [S][O][A][P] [Layouts] [undo][redo] [fullscreen] │
├───────────────────────────┬──────────────────────────────────────────────┤
│ ┌ Snapshot │ History │     │ ┌ Consult │ Subjective │ [section chrome] │   │
│ │  (tabs)  │         │     │ │  (tabs) │            │ expand/clear…    │   │
│ ├──────────┴─────────┤     │ ├─────────┴────────────┴──────────────────┤   │
│ │  active pane body  │     │ │  active pane body (no in-pane toolbar)  │   │
│ └────────────────────┘     │ └─────────────────────────────────────────┘   │
├───────────────────────────┴──────────────────────────────────────────────┤
│ PlanActionFooter (anchored): Saved · Treating · 12:04   [Send Rx & finish] │
└──────────────────────────────────────────────────────────────────────────┘
```

Clinical section chrome (expand / collapse / clear / templates / manage
sections) portals into the leaf tab strip (`SoapPaneChromePortal` →
`SoapPaneChromeSlot` in `CockpitLeafView` trailing actions). Isolated section
tests have no host and keep the toolbar in-flow. Palette glyphs are S · O · A ·
P (pane ids stay `subjective|objective|assessment|plan`).

### Mobile (`<lg`, v3-DL-8)

`CockpitMobileFallback` — flat stacked / pill view of visible panes; **no**
drag-to-split. Safety strip + finish/send affordance remain reachable. In
Prescribe mode the stack is Consult then Rx pad; the `Rx pad | SOAP`
switch sits above it.

### Walk-in (no `patient_id`)

`buildWalkInCockpitTabs` — palette offers **`body`** + **`plan`** only;
chart-rail tabs omitted. Storage key: `WALKIN_LAYOUT_STORAGE_KEY`.

---

## The visit's tabs (flat registry)

Source of truth: `COCKPIT_TAB_ORDER` in `cockpit-tabs.tsx` (six tabs) and
`buildPrescribeTab` for Prescribe mode. Each tab is a
**self-contained** `PaneDefinition` (no nested `left-column` / `middle-column`
wrappers). Bodies are **ported by reference** from the v2 template factories.

| Tab id | Label (live) | Body (by reference) |
|---|---|---|
| `body` | **Consult** (live) / **Visit summary** (review) | `ConsultSurfaceSlot` (host on `PatientProfilePage`) |
| `subjective` | Subjective | `SubjectivePane` |
| `objective` | Objective | `ObjectivePane` (vitals, examination, reports) |
| `assessment` | Assessment | `AssessmentSection` (diagnoses) |
| `plan` | Plan | `RxPane` — investigations / orders, medicines, advice, follow-up, and "Send Rx & finish" |
| `halo-sense` | AxoAid | `ChartSensePanel` |
| `prescribe` | Prescribe | `PrescribePane` — Prescribe mode only, in place of the four SOAP tabs |

Ordered investigations live inside the Plan tab (`PlanSection`'s
`InvestigationsChipRow`); there is no standalone Investigations tab.

**Built-in presets** (`default-layouts.ts`; ids stable, hotkeys `mod+shift+1..4`):

| id | Label | Tree |
|---|---|---|
| `consult` | Call | Tele default — Consult dock ~22% + Plan ~78%. SOAP hidden. |
| `read` | Notes | Subjective + Objective; Consult, Plan, Assessment hidden. |
| `document` | Write | In-clinic default — Subjective ~30% + Plan ~70%. Consult / O / A hidden. |
| `review` | After | Visit summary strip over Plan (vertical 18/82). SOAP hidden. |

**First-open seed:** full 5-pane registry seeds **Write/`document`**. Tele (video/voice/text) passes `seedLayoutId="consult"`. Walk-in 2-tab (`body`+`plan`) stays a blank canvas. Persistence still wins when `localStorage` already has a tree (key prefix `v5-tree-layout`).

**Prescribe mode** (prescribe-pad, `doctor_settings.visit_writing_mode`): a
visit with a chart offers either the SOAP set above or `body` · `prescribe` ·
`halo-sense` (Consult, Rx pad, AxoAid) — never both. `PatientProfilePage`
reads the mode once (`useVisitWritingMode`) and draws neither set until it is
known; if the account cannot be read it uses the last mode seen in this browser,
else SOAP. The `Rx pad | SOAP` switch (`VisitWritingModeSwitch`, radio group
"Write the visit as", no caption) is the **first** item on the palette row, so
it keeps its place across modes (the pane buttons after it differ) and stays
apart from the Layouts menu. It saves to the account, and keeps the chosen mode
with a "Not saved" message and Retry if the save fails. Walk-ins ignore the mode.

**How a switch draws** (fixed 6 Dec 2026; it froze ~150 ms, flashed a
placeholder and jumped sideways): the highlight is one pill that slides
(150 ms) on the click, from the switch's own state; the tab swap starts once
the pill has slid (`VISIT_WRITING_MODE_SLIDE_MS`; at once with reduced motion)
and renders as a React transition (`useVisitWritingMode`). A click back during
the slide cancels the swap; a quick switch back lands on the last choice. The
shell fades its canvas in once (opacity 0.55 → 1, 160 ms, skipped with reduced
motion) when `storageKey` changes in place, and `TabSetSwapProvider`
(`lib/patient-profile/v3/tab-set-swap.tsx`) tells panes the tabs are being
swapped, so `ObjectivePane` draws its content at once instead of its one-frame
placeholder (kept for a single tab add). Residual: the swap itself is still one
blocking render (~150–190 ms in development), because `useShellLayout` reads the
new key's tree in a layout effect after the first render; it now runs after the
slide, so nothing on screen stalls.

| id | Label | Tree |
|---|---|---|
| `prescribe-consult` | Consult + Rx pad | Tele default — Consult ~22% + Rx pad ~78%. AxoAid hidden. `mod+shift+1`. |
| `prescribe-only` | Rx pad only | In-clinic default — Rx pad 100%. `mod+shift+2`. |

`mod+shift+3` / `4` do nothing in Prescribe mode, and saved layouts (which name
SOAP tabs) are not offered there. Prescribe keeps its own browser layout under
`<storageKey>::prescribe` (`prescribeLayoutStorageKey`). The shell is **not**
keyed by mode: `panes` and `storageKey` change in place so the Consult host and
a live call stay mounted. On a key change `useShellLayout` flushes a pending
write to the old key, clears undo/redo, and falls back to the new default when
nothing is saved under the new key; `useCockpitV3Layout` re-seeds and drops any
Focus session. In Prescribe mode a request to show a SOAP tab (AxoAid) opens the
Prescribe tab instead.

### The Prescribe page (prescribe-pad)

**Name on screen:** the doctor sees this page, its tab and its mode as **Rx pad**
(owner decision, 6 Dec 2026). "Prescribe" is the internal name: the stored
mode `prescribe`, the tab id, files and this section's title.

One page holds the visit's sections from all four SOAP tabs. Each tab is
mounted once with `placedSectionIds` and its sections are portalled into the
page's slots (F8 Section placement in `FRONTEND_RECIPES.md`), so a section's
fields, autosave and print are the same in both modes. Files:
`components/cockpit/rx/prescribe/` and `lib/cockpit/prescribe-page.ts`.

- **Default page** (`prescribeDefaultSections`): Vitals, Patient background,
  Allergies, Chief complaints, Examination, Reports, Diagnoses, Investigations /
  orders, Medications, Advice & education, Follow-up. Without a chart, Past
  surgical history takes the place of Patient background and Allergies.
- **A section that holds something for this visit always shows**, below the
  rest if it is not on the page, and cannot be hidden while it does.
- **Manage sections** (`PrescribeSectionsMenu`): every section by title, page
  first; show, hide, Move up / Move down (the menu stays open), and Reset to
  default after a confirm. Sections also move by their grip, by drag or by the
  arrow keys. Saves only `prescribe_section_order` / `prescribe_section_hidden`;
  the page never writes a SOAP tab's order or hidden list (PA-7).
- **Folding is shared.** A section's folded or open state is its SOAP tab's
  own setting, so folding it on the page folds it in that tab too, and the
  reverse (seen in pad-06; by design, since the page mounts the tab's section).
- **Custom section** (`PrescribeNewCustomSection`): the doctor picks
  Subjective (History), Objective (Examination), Assessment (Diagnosis) or Plan
  (Treatment); the section is created in that tab's custom sections, lands at
  the bottom of the page with the cursor in its title, also shows in that SOAP
  tab, and prints with that part of the prescription.
- **Whole-page tools** (owner, 6 Dec 2026), on the page's chrome row like a SOAP
  tab's: Expand all, Collapse all, Clear all, Save the whole visit as a
  template, Rx pad templates, then Manage sections. Each part placed on the page
  (Subjective, Objective, Assessment, Plan) registers what its own tab's buttons
  do (`prescribe-page-bulk.tsx`); the page runs them all. Expand / Collapse
  cover the sections the page shows (folding stays shared with the tabs). Clear
  all asks once, listing each part's own Clear all bullets, and clears only
  parts that hold something. Templates are **whole-visit**: scope `visit_full`
  (migration 301), one row carrying `subjective_json`, `objective_json`,
  `assessment_json`, `plan_json`, `medicines_json` and `pmh_json`, each built
  and applied by that part's own whole-tab builder; medicines come from Plan.
  Applying fills only the parts the template carries. `visit_full` templates
  list only on the Rx pad. A locked visit keeps Expand / Collapse; Clear and
  templates are off.
- **Search and commands land on the page** (pad-12). The shell publishes
  whether the page is on screen (`lib/cockpit/prescribe-page-on-screen.ts`).
  Field search results then read "Rx pad" / "Rx pad · Vitals"; a jump
  (`rxFocus`) activates the Prescribe tab, shows the section through the page's
  own list if it is off the page, opens it if folded, scrolls and focuses the
  field. The `/` bar offers off-page sections as "Show …" through the page's
  source (`registerRxHiddenSource("prescribe-page")`). The describe box flashes
  the Prescribe tab. SOAP mode is unchanged.
- **Phones and the keyboard** (pad-13). On a phone the page is one column in
  the stacked view; the switch, the safety strip and the Done bar stay on
  screen. Tab follows the page order; each section is a group named by its
  title for screen readers.

Plan/Rx splitter floor is `minSizePx: 520` so four skinny SOAP columns stay unreachable. Consult can dock to a ~220px thumbnail while the doctor types in a clinical pane (pin in the call header blocks auto-shrink; in-call chat still applies `MIN_CONSULT_WIDTH_FOR_SIDE_CHAT_PX`).

**Template dispatch** still uses `mapStateToTemplate(state, modality, override)`
→ `buildCockpitTabs(ctx, templateId)` picks body variant + tab subset. Doctor
override: `doctor_settings.cockpit_template_override` (migration 106).

**Phase-5 decouple:** Plan and Investigations are **independent tabs** (no
`InvestigationsAutoMerge` container-query marriage on the v3 path). Both still
write the shared `investigationsOrders` field in `RxFormContext`.

**First-open seed:** the full registry seeds the Write/`document` tree (or Call
for tele). Walk-in stays a blank 2-tab canvas. Doctors can still rebuild via the
palette.

---

## Pane bodies and clinical surfaces (unchanged below the shell)

The shell was rewritten; **pane bodies and Rx wiring were not.** The sections
below remain accurate for the tab bodies v3 mounts.

### Investigations (middle)

`<InvestigationsPane>` — chip row + autocomplete; autosaves via
`RxFormContext.fields.investigationsOrders` (semicolon-separated). Read-only in
`ended` / `terminal`. Telemetry: `cockpit_v2.r_middle_inv_landed`.

### Assessment strip

Working Dx + DDx chips; hosts canonical `id="diagnosis"`. PatientRibbon 🎯
focuses this input. `AssessmentSection` inside Plan hides duplicate Dx when the
strip is present.

### Plan pane dedup (ppd)

`RxPane` lift props (`subjectiveLifted`, `objectiveLifted`, `safetyLifted`,
`actionsInFooter`, …) hide duplicate blocks inside `PrescriptionForm`; the
right column owns SOAP documentation; Plan is **medicines-only** in production.

### Medicine row densification

Summary (~48px) vs editor (~260px) states; one active editor per `PlanSection`.

### Plan-pane keyboard shortcuts

Pane-scoped when focus is inside `data-cockpit-pane-id="plan"`:

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd+Enter` | Send Rx & finish |
| `Ctrl/Cmd+M` | Add medicine |
| `Ctrl/Cmd+Shift+T` | Open templates |
| `Ctrl/Cmd+Shift+P` | Open preview |

**Global:** `Ctrl/Cmd+K` command palette; `?` keyboard help.

### Previous-Rx side sheet

Plan zone → `previous-rx` anchor (480px); filter chips, virtual scroll, Append/Replace apply.
The sheet is modal (DL-4): a dark overlay, scroll locked, and Esc or a click outside closes it.

### AxoAid side sheet

On a desktop, AxoAid opens beside the chart with no dark overlay (AG-16).
The chart stays visible, scrolls, and takes clicks and typing. Esc closes AxoAid
only when focus is inside the sheet. Every other sheet, including Previous Rx, keeps
the overlay. At 640px or less, AxoAid is full screen and modal, as before.

### Drug favorites + autocomplete ranking

Favorite chips + `doctor_drug_usage` ranking (migrations 108–109).

### Patient ribbon (desktop, known patient)

Compact chips on the collapsing context row (`CockpitContextRow`, CKD-DL-1):
allergies (leftmost, reserved min-width — CKD-DL-2), chronic, active med
count. Treating Dx lives in `PlanActionFooter`. Hidden for walk-in, live
consult, and mobile `<lg`.

### Right column — Subjective / Objective

Full DL-24 field set; BMI client-side; examination split via `\n--- SYSTEMIC ---\n` delimiter (`frontend/lib/cockpit/exam-findings.ts`).

### Chart-rail density

Unified empty-state when all five chart signals empty; per-pane disclosure chevrons (session-only collapse).

### Visual system (cpv)

`PaneHeader`, semantic tokens, `pane-icons.ts` SoT, AssessmentStrip zero-state, SaveStatusPill states.

---

## Persistence

| Layer | Shape | Notes |
|---|---|---|
| Browser | `PaneTreeNode` v5 in `localStorage` | Key: `patient-profile/v5-tree-layout::<storageKey>` |
| Server presets | `doctor_settings.cockpit_layout_presets` | Migration 112; tree JSONB; max 5 custom presets |
| Writing mode | `doctor_settings.visit_writing_mode` | Migration 297; `soap` \| `prescribe`; per account. A doctor with no settings row starts in SOAP unless `PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM` is set and the account was created at or after it (backend `visit-writing-mode-default.ts`); unset today. |
| Prescribe page | `doctor_settings.prescribe_section_order`, `prescribe_section_hidden` | Migration 297; tab-qualified names (`plan:medications`); empty order = default page |
| Prescribe layout (browser) | `PaneTreeNode` under `<storageKey>::prescribe` | Kept apart from the SOAP layout |

v3 reuses the pane-freedom layout model (v3-DL-10). Layouts saved under the
old shell hydrate in v3 via `validateLayout` / `upgradeV4LeavesToV5`.

**Scope today:** per-doctor per storage key (per-browser in practice). **Deferred:** per-(doctor × consult-type) keys (V3-Q6 fast-follow).

**Preset CRUD UI:** data + API remain; header preset picker / save dialogs were removed with the old shell. **Deferred:** port preset management UI to v3.

---

## Retired interaction model (not live — do not document as current)

Removed in **cv3x-03** (2026-06-02). Listed here only so agents do not resurrect
these paths:

| Removed | Was |
|---|---|
| `PatientProfileShell` (`Shell.tsx`) | Nested 8-pane template renderer |
| Customize mode | `customize-mode-context`, `CustomizeBar`, `⌘⇧L` gate |
| 5-zone overlay | `PaneDropOverlay` ("Add as tab" dashed boxes) |
| Flag branch | `cockpitV3Enabled()`, `NEXT_PUBLIC_COCKPIT_V3`, kill-switch |
| Header layout UX | Layout dropdown, `PresetPicker`, save/manage preset dialogs on header |

**Still in tree (legacy glue — deferred deletion):** `templates.tsx` column
factories, `InvestigationsAutoMerge.tsx`, `@container/middle-bottom` wrapper —
no longer on the v3 mount path; safe to delete once reference audit is green
(see capture inbox `[cv3t-03 → cv3x-03 handoff]`).

---

## Telemetry events

| Event | When |
|---|---|
| `cockpit_v3.shell_rendered` | First v3 shell mount per session |
| `cockpit_v3.drag_drop` | Successful v3 drop (split or tab) |
| `cockpit_v2.*` / `cockpit_pane_freedom.*` / `cockpit_polish.*` | Legacy one-shot landings from pane bodies and page mount — still fire at unchanged mount sites |

Implementation: `frontend/lib/patient-profile/telemetry.ts`.

---

## Key files

| File | Role |
|---|---|
| `PatientProfilePage.tsx` | DL-2 bridge; builds `v3Tabs`, mounts `CockpitV3Shell` unconditionally |
| `v3/CockpitV3Shell.tsx` | Shell entry — palette, canvas, docks, mobile branch |
| `v3/CockpitGroupView.tsx` | Recursive editor-group renderer |
| `v3/CockpitCanvas.tsx` | Layout tree → groups |
| `v3/CockpitPalette.tsx` | Add/remove panes toolbar |
| `v3/CockpitDropOverlay.tsx` | Cursor-style drop preview (v3) |
| `v3/CockpitDndContext.tsx` | Always-on DnD wiring |
| `lib/patient-profile/v3/cockpit-tabs.tsx` | Flat tab registry (six tabs) and the Prescribe tab |
| `components/cockpit/rx/prescribe/` | Prescribe page, switch, Manage sections, custom section |
| `lib/cockpit/prescribe-page.ts` | Prescribe page sections, titles, defaults |
| `lib/patient-profile/v3/useCockpitV3Layout.ts` | Layout state + mutations |
| `lib/patient-profile/layout-tree-mutations.ts` | Pure tree ops (kept) |
| `lib/patient-profile/layout-tree.ts` | `PaneTreeNode` schema (kept) |
| `components/patient-profile/panes/*` | Pane bodies (kept by reference) |
| `PatientRibbon.tsx` | Context strip above shell |
| `lib/patient-profile/telemetry.ts` | PHI-free event logger |

---

## Program references

| Artifact | Location |
|---|---|
| Product plan (Shipped) | [`docs/Work/Product plans/plan-cockpit-v3.md`](../../../Work/Product%20plans/plan-cockpit-v3.md) |
| Daily batches | [`docs/Work/Daily-plans/May 2026/30-05-2026/cockpit-v3/`](../../../Work/Daily-plans/May%202026/30-05-2026/cockpit-v3/) |
| Parity matrix (flat tabs) | [`PARITY-MATRIX-cv3t-03.md`](../../../Work/Daily-plans/May%202026/30-05-2026/cockpit-v3/p5-tab-model/PARITY-MATRIX-cv3t-03.md) |
| Cutover tasks | [`p4-cutover/Tasks/`](../../../Work/Daily-plans/May%202026/30-05-2026/cockpit-v3/p4-cutover/Tasks/) |
| Prescribe mode (prescribe-pad) | [`docs/Work/Product plans/prescribe-pad/v1.md`](../../../Work/Product%20plans/prescribe-pad/v1.md) · [batches](../../../Work/Daily-plans/December%202026/06-12-2026/prescribe-pad/README.md) |

**Predecessor programs:** cockpit-v2 (nested tree + modality templates), cockpit
pane-freedom (tabs + DnD + customize + chrome docks — interaction layer
superseded by v3).
