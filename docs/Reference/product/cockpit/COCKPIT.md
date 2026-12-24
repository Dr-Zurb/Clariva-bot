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
| **Add / remove panes** | Header **pane palette** (`CockpitPalette`) — toggle each of the visit's tabs on/off (see the two modes below). AxoAid has no icon here: its named button at the end of the row opens it (pane or side sheet, whichever was used last) and closes it; blank canvas shows discoverable add affordance. |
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
│ Palette: [describe…] [S][O][A][P] [Rx pad·SOAP] [Layouts] [Handouts] [My notes] [Help] [undo][redo] [fullscreen] [AxoAid] │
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

### Cancel appointment (header kebab)

`<CancelVisitDialog>` asks first, then calls the front desk's
`POST /appointments/:id/desk-cancel`, which also accepts the doctor. It writes
the audit entry and updates the OPD queue. It sends no message to the patient
and returns no money, and the dialog says so. The item shows only before the
patient has arrived (`canDeskCancelVisit`), the same rule as the front desk.
Afterwards the visit shows "Cancelled" and takes no more notes. OPD lists it
under "No-show / skipped" with the status "Cancelled".

### Reschedule and Book again

`<RescheduleVisitDialog>` picks a date and a free time, then asks for one more
click. No message goes to the patient either way, and the dialog says so.

- **Reschedule** (header kebab) moves an open visit with the front desk's
  `POST /appointments/:id/desk-reschedule`. It shows only before the patient has
  arrived (`canDeskMoveVisit`).
- **Book again** (header button on a cancelled or no-show visit) creates a new
  visit for the same patient with `POST /appointments`, because the server
  refuses to move a closed one. The old visit stays as it is, and money paid for
  it does not carry over. Reason and consultation type are copied; the reason
  can be edited.
- A queue day with no free clock time offers "Next in the queue".

Opening today's in-clinic visit checks the patient in, and after that it cannot
be moved or cancelled. So the row menus in OPD (**Reschedule** and **Cancel
slot** in the slot list, **Reschedule** and **Cancel appointment** in the queue
list) open the visit with `?do=reschedule` / `?do=cancel`: the dialog opens, and
the patient is marked neither arrived nor called. "Running late" slot rows have
both items too. The queue list for
phones and small tablets (under 1024 px) has no row menu.

Moving a visit to another day removes it from the old day's queue, also when the
new day uses clock times.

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
"Write the visit as", no caption) sits on the palette row **just after the pane
buttons** (owner, 13 Dec 2026). The buttons differ in number by mode; after them
the switch keeps its place and the describe bar takes up the difference. It saves to the account, and keeps the chosen mode
with a "Not saved" message and Retry if the save fails. Walk-ins ignore the mode.

**Section colours** (owner, 13 Dec 2026): each of the four parts has one colour on
its section icons, left edges, tab icon and S · O · A · P button, in both modes.
Set in `section-chrome.tsx` and `pane-icons.ts`; rules in
[BRAND.md](../../business/BRAND.md#section-colour-rule).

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
  Applying adds only the parts the template carries, by each part's own
  add-only rule (TPL-D1 below). `visit_full` templates list only on the Rx pad. A locked visit keeps Expand / Collapse; Clear and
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

### Section templates (TPL-D1, owner, 13 Dec 2026)

One rule set for every saved template, in both Rx pad and SOAP mode, whether it
is picked in a search box, in a section's Templates drawer, or as a whole tab or
whole visit.

- **Search.** After two letters, a section's search box lists up to three of that
  section's own templates whose **name** matches, with a short preview and
  "Template · 4 medicines". Boxes: Chief complaints, Patient background (past
  medical), Past surgical history, Family history, Examination, Reports,
  Diagnoses, Known conditions, Investigations, Medications, Referral.
  **Allergies has none** on purpose: it saves straight to the patient's permanent
  record. Sections without a search box (advice, follow-up, notes, vitals, social
  history) keep the Templates button only.
- **Enter keeps the typed words.** A template is taken only by a click, or by an
  arrow key and then Enter, and hovering never selects one. Investigations is
  the one exception: Enter may take a template there (INV-D12).
- **Templates only add.** What is already on the note is skipped and left as
  written, also at another strength, duration or wording. Examination, vitals and
  social history fill only what is blank; text goes under the text that is there;
  the doctor's primary diagnosis stays primary; a history marked "None" stays so.
- **The old patient's details stay out** (owner, 13 Dec 2026), also from templates
  saved earlier. They are left blank for the doctor to fill:
  - Complaints: duration and severity.
  - Reports: value, flag, remark and date. The test, its unit and its normal range
    come in, each test once. Picked in the Reports box, they go under the date in
    the Date box, as typed tests do; from a drawer or a larger template they have
    no date. Results kept as plain text are not added. A test not filled in yet is
    left out of the saved `test_results` text.
  - Past surgery: how long ago. A part of the note that is only a date goes too; a
    date inside the doctor's own sentence stays.
  - Vitals: an Objective or whole-visit template neither saves nor adds them, and
    one that holds only vitals is not listed. A template saved from the Vitals
    section keeps its values, since those are saved on purpose.
- **One line says what happened**, under the box: "Added 3 medicines from "Viral
  fever" · 1 already there, left as written · Undo". Undo goes away once the doctor
  edits what was added, so it never removes newer writing. Known conditions and
  past medical history are saved to the chart at once, so their Undo archives the
  rows the template made. A row the doctor has changed since stays on the chart, and
  a message names it. A locked note offers no Undo.
- **A whole tab or whole visit is undone in one go** (owner, 13 Dec 2026). The same
  line sits beside its Templates button: "Added "Viral fever" · Undo". One Undo takes
  off every part: the note, the medicines and the rows it saved to the chart. On a
  phone the name may be cut short, never Undo. So a message pops up when nothing was
  added, or when some of it could not be.
- **Saving under a name already used in that section asks first**: update that
  template, use another name, or cancel.

How to wire a box: F9 in `FRONTEND_RECIPES.md`. The older form
(`components/consultation/PrescriptionForm.tsx`) does not follow this yet.

**Uploaded files open in a popup** (owner, 13 Dec 2026). Clicking a photo or PDF
in Reports (report scans, and files from staff or the patient) opens
`AttachmentViewerDialog` (`components/cockpit/rx/media/`) over the pad. It draws
the uploaded file itself: a photo, or every page of a PDF in one scroll. Arrows
step between files; **Open original** opens the file in a new tab. Complaint photos and
advice handouts share the strip, so they open the same way. It works on a locked
visit. Each view asks for a fresh 5-minute signed link, so it is in the access log.

- **Files are fetched before the click** (owner, 13 Dec 2026). `useAttachmentFiles`
  and `lib/cockpit/attachment-file-store.ts` keep a visit's files in memory.
  A photo's thumbnail and the popup share one copy. A PDF is fetched when the mouse
  rests on it for 0.1 s or a finger touches it, and the next file is fetched while
  the current one is read. The PDF reader loads in the background when the visit has
  a PDF. Not every file is fetched when a visit opens: a visit can hold many large
  scans. When the device asks to save data, PDFs wait for the click.
  - Files are fetched with `no-store`, kept in memory only, and let go when the
    visit is left. Do not move them to browser storage.
  - Opening a file always asks for a new link, even when the file is already in
    memory. That request is the access-log entry. Fetching ahead also needs a link,
    so a file from staff or the patient can be logged without being opened.
- **Viewing tools** (`AttachmentViewerBody`, `AttachmentViewerToolbar`): zoom
  (buttons, `+` `-` `0`, double-click, Ctrl or ⌘ + wheel, pinch), drag to move,
  fit width, fit page, rotate (`R`), go to page, Find in a PDF (⌘F / Ctrl F),
  download, print (⌘P / Ctrl P) and full window. 100% means as wide as the popup.
  Zoom and turn start afresh for each file and nothing is saved.
- **A locked PDF** asks for its password in the popup. The password is held in
  memory only. Printing a locked PDF goes through Open original.
- **No picture adjustment, on purpose.** Brightness, contrast, invert, measuring
  and marking are left out: image modification as an aid in diagnosis can make the
  product a medical device
  (`docs/Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md` §3).
- **Uploaded PDFs never run script.** Open them only through
  `loadReportPdf` (`lib/cockpit/report-pdf.ts`), which sets
  `isEvalSupported: false` (CVE-2024-4367). Patients can upload PDFs.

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

### Chief complaints

**The title is what the doctor typed** (owner rule, 13 Dec 2026). The app does
not reword, translate or re-order it; it only capitalises the first letter and
moves the time to Duration. What the words mean is worked out from the title
each time and is never saved. English and Hindi are understood, Hindi in English
or Hindi letters. Any other language stays as typed and gets the general details.

| Typed | Result |
|---|---|
| `pain in left leg 3 days` | "Pain in left leg", 3 days, Side Left, leg pain details |
| `fever, cough, cold 3 days` | Three cards, 3 days on each |
| `fever, chills, headache 3 days` | "Fever, chills" and "Headache", 3 days on each |
| `bukhar 3 din se` | "Bukhar", 3 days, fever details |

- **Time** leaves the title and lives only in Duration (`complaint-time-text.ts`).
  Side, severity, temperature, pain score and words like "burning" or "at night"
  stay in the title and also fill their own boxes (`complaint-title-details.ts`).
- **One line, several cards** (`complaint-line-split.ts`). A line is split only
  when every complaint in it is clear; one unclear part keeps the whole line on
  one card. A part that only says more stays with the complaint before it, as
  typed: "chills", "high grade", "no cough", "worse at night", or "swelling"
  after "left knee pain". In the associated symptoms box every comma starts a new
  symptom.
- **A word fills a box only when it is about that card's complaint**
  (`complaint-own-words.ts`). "Fever with severe headache" does not set the fever
  grade, and in "weakness with body ache" the card is about the weakness. Denied
  words ("no blood", "not at night") and what helps ("relieved by rest") never
  fill the opposite box. Two different answers for one box leave it empty.
- **Enter adds the typed words.** A suggestion replaces them only when it is
  tapped or picked with the arrow keys. Shift+Enter keeps the line as one card.
- **More details follows the meaning** (`complaint-meaning.ts`). When the meaning
  is not clear the card gets the general details, never a guess. "Details for" on
  the card shows what was understood and changes it; only that choice is saved
  (`category`).
- **A box the doctor filled is never changed.** Editing the title updates only
  boxes that the title had filled. When the title and a box disagree (left and
  right, 3 days and 5 days) the card says so and changes neither.
- **No doubles.** A complaint that is already there is not added again; new
  details go to its empty boxes.
- **One way in.** Typed lines, quick picks, describe visit, the visit chat and
  last visit all go through `lib/cockpit/complaint-capture.ts`. AxoAid keeps the
  doctor's words too: the server puts them back when the model rewords a name
  (`services/chart-ai/doctor-words.ts`).
- **Print.** `buildRxPayload` builds two texts from the cards on every save.
  `cc` is each title with its duration: "Fever × 3 days, Pain in left leg".
  `hopi` is only what the cards add, without repeating the title, followed by the
  doctor's own note from Additional history notes. It is empty when there is
  nothing to add. On reopening a visit the note is separated from the built lines
  again, so it is kept on the next save.
- **Hindi letters and symbols in the PDF.** Hindi prints in Noto Sans Devanagari,
  symbols such as ≥ ≤ → ↑ β in Liberation Sans, everything else in Helvetica. Hindi
  is included only in the normal weight, so a Hindi name or title is not bold. The
  rules for line ends and spacing are in
  `backend/src/templates/prescription-pdf/Text.tsx`, so every text on the
  prescription goes through that `Text`, not the library's.
- **Letters that no font has.** The library prints these as a wrong letter or not
  at all: a dash pasted from Word or a website vanished, so "3-5 days" came out as
  "35 days". So `printable.ts` in the same folder replaces them first, with a plain
  form where the meaning stays the same (SpO₂ → SpO2, 10⁹ → 10^9, ⅓ → 1/3, ✓ → √),
  otherwise with an empty box □. Only the PDF changes, not the chart.
- **Known limit.** Scripts other than English and Hindi print as empty boxes.
- **Consultation transcripts** (chat and voice) use the same fonts and the same
  replacements, through `drawText` in `services/transcript-pdf-text.ts`. A saved
  transcript PDF is only a copy. When its look must change for old visits too,
  `SAVED_COPY` in `transcript-pdf-service.ts` gets a new number, and the copy is
  made again from the messages at the next download.
- **Calls in transcripts.** Calls are normally not transcribed, so the PDF of a
  voice or video visit says "Chat messages only". It says "transcription pending"
  only while transcription is on, Twilio records, and the call is in the queue.
- **Recordings in transcripts.** The footer says whom to ask for the audio only
  when a recording is kept that the patient may know about. While the doctor can
  still choose whether to keep it, or if this cannot be checked, the footer says
  nothing.
- **Transcripts that are not reused.** A PDF that can become more complete, or
  that mentions a recording (which may be deleted later), is made again at every
  download.
- **Page breaks in the PDF.** A section moves to the next page as a whole when it
  fits there. A longer one continues on the next page, and above about 20 lines it
  starts on the current page. A medicine stays in one piece with its dose and
  instructions, and the first one stays with the Rx heading. Do not use the
  library's `wrap={false}` around text of unknown length: what does not fit on one
  page is then not printed. `page-breaks.tsx` has the way that loses nothing.
- **Room for the footer.** `footerHeight` in `Footer.tsx` tells the page how much to
  keep free. A new line in the footer must be added there too, or the footer is
  printed over the last lines.

### Social history

- **Sexual history never prints** (owner decision, 13 Dec 2026), because family
  members often read the prescription. Its title reads "Sexual history
  (private)". It stays in the visit, in templates and in last-visit copy. The
  rest of Social history prints as before, and so do the doctor's own
  Additional notes.
- **It is left out when the PDF is made,** not when the visit is saved
  (`backend/src/utils/social-history-format.ts`), so visits saved earlier print
  without it too. The preview does the same
  (`frontend/lib/cockpit/rx-output-format.ts`); keep the two in step.
- **A prescription already sent keeps its file.** Sent files are not remade.

### Examination

**One box for the whole examination** (owner decision, 13 Dec 2026). The doctor
types the findings in one line and each one goes to its own card. The cards stay
closed and show the result; tapping through them still works as before. It runs
in the browser, with no AI and no network call.

| Typed | Result |
|---|---|
| `pallor+, chest b/l wheeze, rest normal` | General: Pallor. Respiratory: Wheeze, Bilateral. The doctor's other cards: Normal |
| `P/A soft, tender RIF` | Abdomen: Tenderness, Right iliac, and the word "soft" |
| `chest clear` | Respiratory is normal and prints "Chest clear" |
| `no pallor, icterus, edema` | Nothing is ticked. General prints "No pallor, icterus, edema" |
| `scaly red plaque on both elbows` | Skin, hair and nails: Plaque (Elbows, Both sides, Red, Scaly) |
| `Rt ear: wax, TM dull. Throat congested` | Ear, nose and throat: Wax (Right), Eardrum (Right, Dull), Throat congested |
| `Rt knee: swelling, ROM painful 0-90. Lt knee: crepitus` | Joints and spine: Right knee (Swelling, Movement painful, 0-90), Left knee (Crepitus) |
| `left breast lump` | Additional notes, as typed |

- **A finding is ticked only when the words plainly say it is there** and the
  card can hold everything typed about it. Otherwise the words go to that
  system's notes as typed ("pallor improved", "reduced AE left base").
- **"No" never ticks.** "No", "absent", "nil", "-", "nahi", "?", "h/o" and
  "resolved" count for the whole list, before or after it. When a list can be
  read in two ways it stays as words. `read-exam-text.test.ts` checks about
  81,000 ways of writing this; keep it passing when words are added.
- **Nothing is dropped.** What has no card (eyes, breast) or is not
  understood goes to Additional notes.
- **What is on a card is never changed.** New details fill empty boxes. When a
  card would say two opposite things ("Wheeze" and "chest clear") a line under
  the box says so and the doctor decides.
- **"Rest normal" means the cards the doctor keeps on the page** that have nothing
  written, so a dermatologist's "rest normal" never says the chest was examined.
  "Systemic exam normal" names the heart, chest, abdomen and nerves, so it marks
  those four wherever their cards are. "CVS normal" marks that card, kept or not.
- **Enter adds**, Shift+Enter starts a new line, and leaving the box adds too, so
  typed findings are not lost. The line under the box shows where each finding
  will go, and after adding it opens those cards or undoes the whole line.
- **Exam cards** (owner decision, 14 Dec 2026) is the fourth icon above the cards,
  after Expand all, Collapse all and Clear all. Its badge counts the cards that are
  off the page. The panel lists every card: show, hide and move, kept for all
  visits in `doctor_settings.exam_cards`. **This visit** adds a card for one patient
  and saves nothing. There are no Add buttons under the cards.
  - **The speciality picks the starting cards,** until the doctor changes them:
    Dermatology has Skin and General, ENT has ENT and General, a heart doctor has
    Cardiovascular first. `startingExamCards` in `lib/cockpit/speciality-page.ts` is
    the only list. An unknown or typed speciality gets the five systems. **Reset to
    default** saves an empty list, so the starting cards apply again.
  - **A card with something written always shows,** and typing reaches every card.
    Hiding deletes nothing. The last card cannot be hidden.
  - An empty card the doctor does not keep and did not add goes away when closed.
  - "Mark entire exam normal" marks every card on the page with nothing written,
    and nothing that is off it.
  - The order is for the page only. The prescription keeps its own order.
- **Skin, hair and nails** (owner decision, 13 Dec 2026):
  - Disease names ("tinea", "vitiligo") are not ticked. They stay on the card as
    typed, because the disease itself belongs in Diagnoses.
  - "Chest" and "abdomen" are also places for a rash, so "vesicles rt side of
    chest" is skin. "Ulcer", "nodule" and the like stay as words when the line
    is about the mouth, the eye or an organ. A scar on the belly stays on Abdomen.
  - The same finding in two places is one finding with both places. When the two
    look different, the second stays as typed.
  - The card has no "Save as template" of its own, because that list is fixed in
    the database. Examination and whole-visit templates include it.
- **Ear, nose and throat** (owner decision, 13 Dec 2026) has three groups: Ear,
  Nose and sinuses, Mouth and throat.
  - **A finding is a part and what is said about it.** "TM" and "dull" tick
    Eardrum, Dull. "Rt ear:" counts for everything up to the full stop, so
    "Rt ear: wax, TM dull" is the right ear twice.
  - **A "no" after a finding is about that finding only.** "Tonsils enlarged, no
    pus" ticks the tonsils with "no pus" in their notes. It never makes the card
    normal.
  - **One side says nothing about the other.** "Rt TM red, lt TM dull" ticks the
    right and keeps the left as typed. "Wax rt ear, wax lt ear" is Both sides.
  - Disease names ("otitis media", "pharyngitis") stay as typed, and so does
    "tonsils congested", because the button is Tonsils enlarged.
  - **Thyroid swelling** is on General, and so are the neck lymph nodes.
  - **Hearing tests** are here. The CNS card keeps its own hearing loss, used when
    the line starts with "CNS:".
  - "Ulcer on lip" and "boil in rt ear" are skin. "Ulcer on tongue" and "boil in
    rt ear canal" are ENT.
- **Joints and spine** (owner decision, 14 Dec 2026) has four groups: Neck and back,
  Shoulder to hand, Hip to foot, Elsewhere.
  - **The buttons are the joints,** and what was found is inside each. Right and
    left knee are two rows, so each side has its own findings. With both rows
    there, changing the side of one changes the other.
  - A joint with nothing said about it does not print.
  - **The whole phrase stays as typed when a row could not hold all of it:** "ankle
    and lateral epicondyle swollen", "rt knee swelling, lt also". A joint or a side
    is never left out. `read-exam-text-joints.test.ts` checks this on thousands of
    made-up lines; keep it passing when words are added.
  - A side that a row has no button for goes in its notes: Lower back (Tender, left).
  - Disease names ("OA rt knee", "?fracture") stay on the card as typed.
  - **Other cards keep what is theirs.** Ankle and pedal edema are on General.
    SLR, Spurling, power, reflexes, gait, muscle wasting and neck stiffness are on
    CNS. A rash, ulcer, nodule or scar over a joint is skin. "Swelling neck" goes
    to Additional notes, because it may be the thyroid or a node.
- **Adding another card:** the findings go in
  `extra-exam-cards.ts`, which also draws, orders and prints the card; its words
  go in a file like `exam-text-ent-words.ts`. `read-exam-skin.ts`,
  `read-exam-ent.ts` and `read-exam-joints.ts` hold the rules for reading those lines. The box reads at every
  letter, so `read-exam-text.test.ts` also reads unfinished lines; keep that test.
- **One way in.** The box, Describe visit and the visit chat all use
  `lib/cockpit/apply-exam-text.ts`. The words it knows are in
  `exam-text-words.ts`, plus every label on the cards (`exam-text-book.ts`).
- **Print.** The text in `examination_findings` is built from the cards on every
  save. A system with words and nothing ticked prints just the words. An old
  visit's plain text moves to Additional notes when its first card is filled.
  The patient preview (**Done**) uses the same text, one system per line.
- **Loading.** The describe bar stays closed until the saved visit is in, because
  loading it resets the form.
- **Known limits.** One system's notes hold 1,000 characters. Vitals typed here
  ("BP 130/80") stay as words and do not fill Vitals. Findings in Hindi letters
  go to Additional notes.

### Investigations (middle)

`<InvestigationsPane>` — chip row + autocomplete; autosaves via
`RxFormContext.fields.investigationsOrders` (semicolon-separated). Read-only in
`ended` / `terminal`. Telemetry: `cockpit_v2.r_middle_inv_landed`.

### Assessment strip

Working Dx + DDx chips; hosts canonical `id="diagnosis"`. PatientRibbon 🎯
focuses this input. `AssessmentSection` inside Plan hides duplicate Dx when the
strip is present.

### My notes

**My notes** in the top row opens a small pad over the visit for the doctor's own notes
(owner, 21 Dec 2026: part notebook, part sticky pad). It is the same pad as on every other
doctor page, and Ctrl/Cmd+J opens it even while typing in the Rx pad.

- **Pages.** A new page each day, and pages the doctor names. Two are there from the start:
  Topics to study and Fix in clinic. A new page offers more names, and is kept only once it
  has a name or writing.
- **One bar at the top** has the page's name, New page, Open full and Close. The name opens
  the list of pages over the pad: today, then named pages, last written on first, then
  earlier days. From nine pages on, the list has a Find box. The bar is soft blue: amber is
  for warnings and violet for AxoAid (owner, 21 Dec 2026).
- **Lines** are a heading, a tick, a bullet, a number, a picture or plain. Enter gives
  another of the same, and Enter on a blank one ends the list. "- ", "[] ", "1. " and "# "
  at the start of a line work too. Tab and Shift+Tab indent all the selected lines.
- **It writes like any notes app** (owner, 21 Dec 2026: "all basic notes features"). Any lines
  can be selected, copied, cut and pasted together. Undo and Redo are always on the toolbar,
  never in the menu (owner, 21 Dec 2026). Bold, italic, underline, strike
  through and highlight. What is pasted from a website or Word keeps its headings, lists,
  styles and links, and none of its pictures.
- **Links.** A typed web address becomes one. The link button puts one on the selected words.
  With the cursor in a link, a bar offers Open, change and remove.
- **Pictures** from the button (the camera on a phone), pasted, or dropped in. Each is made
  smaller first, which also removes where the photo was taken. A press shows it large. One
  that has not reached the server says so on the picture, and is sent again by itself.
- **Move to** puts the selected lines at the end of a named page. In the small pad it is behind
  the dots, with the buttons that do not fit. One plain line becomes a tick line there.
- **It saves by itself.** With no internet the words stay, the button shows a warning, and
  it tries again. The same page changed on two screens keeps the lines from both.
- **Small and full.** The pad can be dragged, does not block the page, and opens on today.
  Open full keeps the list beside the page.
- **Rename and Delete** are in a small menu behind the dots beside each page in the list, in
  both sizes. An earlier day has only a bin, and today has neither. Delete asks first, in the
  same menu, so the list never moves.
- **Every visit starts with it shut**, because the patient may see the screen. Closing it
  puts the cursor back where it was.
- A phone has the button beside AxoAid.

Not built, on purpose: reminders, due dates, colours, tables, folders, and a search inside
the notes.

Files: `components/my-notes/` (`MyNotesProvider.tsx` wraps the dashboard, `MyNotesPad.tsx`
is both sizes, `PageList.tsx` the list, `NotePageEditor.tsx` the page), `lib/my-notes/`
(`notes-store.ts` saves, `note-pictures.ts` sends pictures, `editor.ts` and `commands.ts` are
the Tiptap editor, `pasted-lines.ts` reads what is pasted), `own-note-service.ts`. The editor
loads after the page, so it does not slow the dashboard down.

### Handouts (Advice)

**Handouts** in the top row, next to Layouts, and **Add handout** in Advice open the
same window (owner, 13 Dec 2026). **My library** is the doctor's files in folders.
**Add new** takes a file or a link. The same library is a full page in Settings,
Practice setup, My handouts.

- **Quick adding in the Advice card** (owner, 21 Dec 2026). A search box under the
  Handouts heading finds a guide in any folder and gives it, without the window. A click
  in the empty box lists the guides given last and most often, then the rest by name.
  Enter takes the first match, and a guide whose own name fits comes before one whose
  folder fits. The box empties and stays ready for the next one. The guide shows at once
  as "Adding…". Guides picked quickly are saved one after another. The box only finds:
  typed words are never added.
- **Add file, or a file dropped anywhere on the Handouts part, is always for this patient
  only.** A PDF or a photo, up to 8. Nothing dropped there can reach the library or the
  QR page. A video or a link still goes through Add handout.
- **It works like the files on a computer, on purpose** (owner: "no need to invent
  anything new here"). Folders inside folders to any depth, a path to go back by,
  list or icon view, drag and drop, right click, rename, move, trash, and dropping in
  a whole folder from the computer. No tags and no language field: names do that job.
- **A click selects, a double click opens.** On a touch screen a tap opens a folder
  and selects a file. The box at the top of the list selects everything on show.
- **A guide opens in the app**, in the same popup as reports (owner, 13 Dec 2026), from
  the library and from the visit's Advice card. Arrows step through the folder. A
  YouTube video and an uploaded video play in a popup. Instagram and other sites open
  in a new tab, as they do not allow being shown inside.
- **Links** (owner, 14 Dec 2026). A pasted YouTube link fills in its own name and
  picture, unless the doctor typed a name. The form says when a video is private or not
  there. Any other link needs a typed name. A link pasted in a visit is saved in the
  library and given: there is no link for one patient only.
- **Videos.** MP4 or MOV up to 50 MB, library only. The server makes a 720p copy that
  every phone can play. Until it is ready the original opens. Longer videos belong on
  YouTube as Unlisted.
- In a visit the top level starts with the guides given last and most often. Several
  can be ticked and given together. A visit holds 8.
- **Trash keeps a patient's guide working** unless the doctor also hides it. Moving
  and renaming never change what a QR code opens.
- **Two kinds, kept apart.** Library guides are for any patient. They show as rows
  and print as one QR code, "Scan for your guides". A file added for this
  patient only shows as a thumbnail and goes on the private prescription link. It is
  never on the QR page. "Only for this patient" is chosen first for this reason.
- **The QR always opens the newest file.** The visit keeps the one given that day,
  and says when it has been replaced since.
- **No library guide, no QR.** A failure to make the code is logged and the
  prescription still prints without it.
- **Where the QR prints** (owner, 14 Dec 2026): bottom left of the last page, just
  above the footer, with the names on one line. The bottom right stays free for the
  signature and stamp.
- **Guides on paper.** The print window lists the visit's PDFs and photos with a tick
  box and the number of pages, and one **Print all** row on top when there are two or more. None is
  ticked at first. The choice is remembered for each guide on that computer
  (`rx-print-guides.ts`). Ticked guides print after the
  prescription and stay on the QR page too. They are never in a download, in what is
  sent, or in the stored prescription. On a clinic's own pre-printed pad they do not
  print with the prescription: **Print guides** prints them apart. Printing again after
  a correction prints the prescription only. A PDF with a password cannot be printed.
- The PDF made ready before printing is dropped when the guides or the ticks change
  (`givenHandoutsPrintKey`).

Files: `AdviceHandoutsStrip.tsx`, `VisitHandoutSearch.tsx`, `VisitHandoutsButton.tsx`,
`VisitHandoutsDialog.tsx`,
`components/handouts/` (`HandoutBrowser.tsx` is the library), `lib/handout-tree.ts`,
`lib/handout-upload.ts`, `doctor-handout-folder-service.ts`,
`prescription-handout-service.ts`, `handout-print-service.ts`,
`handout-video-service.ts`, `useGuidesOnPaper.ts`, `HandoutsBlock.tsx`.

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

### Medicine box: Enter and the right arrow (owner, 21 Dec 2026)

Type two letters in Medications and one list opens: the doctor's frequent
medicines, their templates, then our catalog.

| Highlighted row | Enter | Right arrow |
|---|---|---|
| Frequent medicine | Adds it | Puts the full line in the box, to edit |
| Our catalog | Puts it in the box; Enter again adds it | Same as Enter |
| Template | Adds all its medicines, once the doctor has moved to it | Nothing |

- The right arrow picks a row only with the cursor at the end of the text;
  anywhere else it moves the cursor. The pencil on a frequent row does the same,
  for screens without arrow keys.
- On a line put in the box this way, only what the doctor changed comes from the
  text. The rest, with the catalog link behind the allergy and interaction checks,
  stays the frequent medicine's (`frontend/lib/cockpit/medicine-combo-line.ts`).
- The strength always shows: on frequent rows, medicine packs, template previews,
  the "adds …" line, the medicine card (closed or open) and the last-visit lines
  (`formatMedicineSigWithStrength`). A frequent row wraps on a narrow screen so
  the strength is never cut off.
- The past-medicines box in the patient's history has no right arrow: a pick
  there is saved to the chart at once.

### Drug favorites + autocomplete ranking

Favorite chips + `doctor_drug_usage` ranking (migrations 108–109).

### Patient ribbon (desktop, known patient)

Compact chips on the collapsing context row (`CockpitContextRow`, CKD-DL-1):
allergies (leftmost, reserved min-width — CKD-DL-2), chronic, active med
count. Treating Dx lives in `PlanActionFooter`. Hidden for walk-in, live
consult, and mobile `<lg`.

### Right column — Subjective / Objective

Full DL-24 field set; BMI client-side. The examination is the cards (see Examination above). Plain text from old visits is split by the `\n--- SYSTEMIC ---\n` delimiter (`frontend/lib/cockpit/exam-findings.ts`).

### Chart-rail density

Unified empty-state when all five chart signals empty; per-pane disclosure chevrons (session-only collapse).

### Visual system (cpv)

`PaneHeader`, semantic tokens, `pane-icons.ts` SoT, AssessmentStrip zero-state, SaveStatusPill states.

**Fields share one look.** Every box that takes words, and every main dropdown,
uses `RX_FIELD_INPUT_CLASS` (`components/cockpit/rx/sections/field-styles.ts`):
34 px for a single line, 8 px side padding, normal text. The search-and-add
boxes (chief complaint, diagnosis, investigations, medications, allergies,
history) use it too. Small number, unit and choice boxes inside a line (BP and
glucose extras, GCS, drinks per week, a medicine's strength) are 32 px with
small text. Do not set a height, padding or text size on a single field.

---

## Persistence

| Layer | Shape | Notes |
|---|---|---|
| Browser | `PaneTreeNode` v5 in `localStorage` | Key: `patient-profile/v5-tree-layout::<storageKey>` |
| Server presets | `doctor_settings.cockpit_layout_presets` | Migration 112; tree JSONB; max 5 custom presets |
| Writing mode | `doctor_settings.visit_writing_mode` | Migration 297; `soap` \| `prescribe`; per account. A doctor with no settings row starts in SOAP unless `PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM` is set and the account was created at or after it (backend `visit-writing-mode-default.ts`); unset today. |
| Prescribe page | `doctor_settings.prescribe_section_order`, `prescribe_section_hidden` | Migration 297; tab-qualified names (`plan:medications`); empty order = default page |
| Exam cards | `doctor_settings.exam_cards` | Migration 305; card ids in the doctor's order (`["skin","general"]`); empty = starting cards for the speciality. Shared by Rx pad and SOAP. Until 305 has run, the server leaves it out and a change lasts for that visit only |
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
