# Task AXT-01: Align app colours with the Axolem logo

> **Filename:** `task-axt-01-brand-colour-alignment.md` in `axolem-theme/Tasks/`.
> Links to `process/` are `../../../../../process/`; links to `Reference/` are `../../../../../../Reference/` (flat single batch, no `pN-` folder).

---

## 📋 Task Overview

The new Axolem logo is a cyan → blue → violet gradient with a near-black navy wordmark. The app is blue, but the violet in the logo has no meaning anywhere in the product. This task makes four connected colour changes:

1. **Violet means AI.** Add one semantic AI colour (sampled from the logo violet) and use it on every surface where AI drafts, proposes or is invoked. A doctor should see at a glance which content the AI drafted and which content they or the patient entered. This supports rule 3 of the clinical AI doc ("Every AI output is marked").
2. **Fix the amber hover.** The `--accent` token is amber-500, the same colour as `--warning`. The shared UI primitives use `--accent` as their hover/selected surface, so menus, ghost/outline buttons and toolbar toggles can turn amber. Make `--accent` a calm neutral.
3. **Marketing gradient matches the logo.** Change the blue → sky marketing gradient to the logo's cyan → blue → violet, and match the marketing heading navy to the wordmark navy.
4. **Remove violet that does not mean AI.** After this task, violet in the UI means AI and nothing else.

This is a visual change only. No behaviour, gating, data, copy claims or API changes.

**Program / Phase:** axolem-theme · single batch
**Batch:** [`../README.md`](../README.md)
**Estimated Time:** 4–6 hours
**Status:** 🔄 **IN PROGRESS** — tokens and surfaces are in. The signed-in browser check is still open.
**Completed:** —

**Change Type:**
- [ ] **New feature**
- [x] **Update existing.** Follow [CODE_CHANGE_RULES.md](../../../../../process/CODE_CHANGE_RULES.md).

**Current State** (audited 2026-11-29 on branch `liora/p5-p8-saved`):

- ✅ **Logo swap exists (uncommitted):** the Axolem logo is already wired into the header, marketing nav/footer, auth, desk, admin, editor, legal and public clinic shells from `frontend/public/brand/axolem/`. The brand package source is `Axolem/Brand Package/Axolem_Axial_Center_05/` (its README gives wordmark navy `#0B1020`). Do not redo or revert this work.
- ✅ **Theme tokens:** `frontend/app/globals.css` defines semantic tokens (`:root` light, `.dark` dim). `frontend/tailwind.config.ts` registers them as `bg-primary`, `text-success` and so on. Primary is royal blue `223 79% 50%` (#1E56E0), which already sits close to the logo's middle blue. **Keep it.**
- ⚠️ **`--accent` is amber** (`38 92% 50%` light, `38 92% 55%` dark), identical to `--warning`. It is used as a hover/selected surface in:
  - `components/ui/` primitives: `button` (outline, ghost variants), `dropdown-menu`, `select`, `context-menu`, `command`, `dialog`
  - about 42 `hover:`/`focus:` uses elsewhere (for example Halo Sense chat chips in `components/liora/chat-pieces.tsx` and `HaloSensePanel.tsx`)
  - direct selected/pressed states in `components/patient-profile/v3/PaneFocusButton.tsx`, `PaneShowHereButton.tsx`, `components/service-reviews/ReviewToolbar.tsx`, `ServiceReviewsInbox.tsx`, `components/patients-v2/list/PatientsToolbar.tsx`

  No audited use relies on accent to mean "Sent" or completion, although BRAND.md says that is its purpose.
- ⚠️ **AI surfaces look like ordinary UI.** AI proposals and triggers use `primary` tints or muted grey, so they can't be told apart from normal controls:
  - **Clinical proposals:** `DiagnosisAiProposal`, `InvestigationSuggestPanel`, `AiRefineProposal`, `VisitParseProposal`, `ParsedFieldsIndicator`, `ChartMedAiProposal`, `ChartChangeCard`
  - **"Refine with AI" triggers:** `MedicineRow`, `ComplaintCard`, `ChartMedicationCard`, `ChartMedicationCaptureBar`
  - **Open buttons:** `ChartSenseOpenButton` and the header Halo Sense button
- ⚠️ **Practice setup already uses raw violet for AI.** `components/practice-setup/ServiceOfferingDetailDrawer.tsx` (about 23 raw `violet-*` classes) and `ServiceCatalogEditor.tsx` (about 6) use violet for "Let AI fill in the details" and "Want AI to set up your service catalog?". These move to the new AI token. Don't recolour them to something else.
- ⚠️ **Violet that does not mean AI:** `components/opd/OpdModeBadge.tsx` paints the "Queue" mode badge violet.
- ✅ **Leave as is (content colours, not UI meaning):** the user-pickable `purple` card colour in `components/dashboard/social/idea-composer.tsx` and the fuchsia Instagram-style avatar gradient in `components/inbox/InboxClient.tsx`.
- ⚠️ **Marketing tokens:** the `.halo` scope in `globals.css` defines `--halo-blue`, `--halo-sky`, `--halo-navy` (#0F2E6E), `--halo-mist` and `--halo-wash`.
  - `.halo-gradient` is blue → sky. It is used decoratively in `AuthShell`, `PublicClinicFrame` and the marketing mocks, and **behind white text** in `components/marketing/FinalCtaBand.tsx`.
  - `.halo-arch-glow` uses `--halo-sky`.
  - `--halo-navy` is used in about 24 files for marketing headings and in card shadows.
- ⚠️ **BRAND.md is stale.** `docs/Reference/business/BRAND.md` still lists a teal primary and Clariva placeholder logo files.
- ⚠️ **Untracked duplicate files.** The working tree contains copies named like `VisitParseProposal 2.tsx`, `page 3.tsx` and `README 7.md`. **Never edit or reference any file whose name ends in `<space><number>.<ext>`.** They are not part of the app.

**Scope Guard:**
- Expected files touched: `globals.css`, `tailwind.config.ts`, the AI-surface components listed above, `ServiceOfferingDetailDrawer.tsx`, `ServiceCatalogEditor.tsx`, `OpdModeBadge.tsx`, `FinalCtaBand.tsx` (only if the gradient needs a text-safe variant), `BRAND.md`, and directly affected tests or snapshots. That is roughly 25 files, and this list is the approved scope.
- Anything beyond it (for example sweeping the 633 raw `blue-*` classes) needs explicit approval.

**Reference Documentation:**
- [CODE_CHANGE_RULES.md](../../../../../process/CODE_CHANGE_RULES.md)
- [AI_AGENT_RULES.md](../../../../../../Reference/engineering/development/AI_AGENT_RULES.md): read first
- [FRONTEND_STANDARDS.md](../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md): tokens over raw colours, contrast, visible focus
- [FRONTEND_RECIPES.md](../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)
- [FRONTEND_ARCHITECTURE.md](../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [BRAND.md](../../../../../../Reference/business/BRAND.md): canonical palette (update it in this task)
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md): §"Suggestions are pending" rule 3, and REG-6
- [COMPLIANCE.md](../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## ✅ Task Breakdown (Hierarchical)

### 1. Reproduce and audit before editing
- [ ] 1.1 Run the frontend locally and sign in as the dedicated **test doctor**. Use dummy patients only.
- [ ] 1.2 Reproduce the amber hover in light and dim mode. Hover a ghost/outline button, a dropdown menu item, a select option, a command palette item, and a selected toolbar toggle (patients list view, review density). Record what you see in Notes.
- [ ] 1.3 Grep `app/` and `components/` for every use of the accent token (bg, text, hover, focus, data-state). Confirm each is a hover/selected/pressed surface. If any use means "Sent" or completion, list it in Notes. It moves to `success` in 2.1.3.
- [ ] 1.4 Build the final AI-surface list. Start from Current State, then search for other AI entry points and drafts: "with AI", "AI", "Halo Sense", "Chart Sense", proposal/suggest components, and the social Halo Sense handoffs in `components/dashboard/social/`.
  - [ ] 1.4.1 An **AI surface** is content drafted or proposed by AI, or a control that invokes AI.
  - [ ] 1.4.2 The sparkle icon alone is not proof. The sidebar "Social" nav uses it and is not AI. Leave non-AI uses neutral.
  - [ ] 1.4.3 Record the final list in Notes.

### 2. Tokens
- [ ] 2.1 Make `--accent` neutral.
  - [ ] 2.1.1 Light: use the same pale slate as `--secondary`/`--muted`, with `--accent-foreground` matching `--foreground`.
  - [ ] 2.1.2 Dim: the matching dark slate used by `.dark` `--secondary`, with a light foreground.
  - [ ] 2.1.3 If 1.3 found a real "Sent"/completion use, move it to the `success` token.
  - [ ] 2.1.4 Leave `--warning` amber and untouched.
- [ ] 2.2 Add one semantic **AI colour** token pair (solid + foreground) in both `:root` and `.dark`, and register it in `tailwind.config.ts` the same way as `success`, `info` and the other tokens.
  - [ ] 2.2.1 Name it neutrally, for example "ai". **Not** "halo" or "sense": the brand name is changing, and the token must outlive product names.
  - [ ] 2.2.2 Light starting value: hue from the logo violet, about HSL `257 85% 55%` (≈ #622BEE), with white foreground. Adjust lightness only, until every check in 2.2.4 passes.
  - [ ] 2.2.3 Dim starting value: a lighter violet, about HSL `257 90% 72%`, with the dark foreground used by dim `--primary-foreground`.
  - [ ] 2.2.4 Contrast must pass:
    - foreground text on the solid ≥ 4.5:1
    - AI-coloured text on its own pale tint (the container background you choose) ≥ 4.5:1
    - the dim solid against the dim card background ≥ 4.5:1
- [ ] 2.3 Marketing tokens in the `.halo` scope.
  - [ ] 2.3.1 Add the logo's cyan and violet stops as marketing tokens next to the existing `--halo-*` tokens. Sample them from `frontend/public/brand/axolem/symbol-colour.svg`: cyan around `#03BEF6`/`#46D4FA`, violet around `#7C4AFB`. **Do not rename existing `--halo-*` tokens.**
  - [ ] 2.3.2 Change `--halo-navy` to the wordmark navy `#0B1020`. Visually check headings and the `halo-arch-card` shadows that use it.
- [ ] 2.4 Update the palette comment block at the top of `globals.css` (primary, accent, AI token, marketing gradient) so it matches BRAND.md.

### 3. Apply the AI colour to AI surfaces
- [ ] 3.1 **AI proposals and drafts** (clinical proposals, Chart Sense change cards, practice-setup AI banners and drafts): use a pale AI tint with an AI-coloured border and label, instead of primary tints.
  - [ ] 3.1.1 Accept/apply buttons inside a proposal stay `primary`. The doctor's decision is a normal product action, not an AI action.
  - [ ] 3.1.2 Containers holding values the doctor typed (for example the "Matching hints" field box in `ServiceOfferingDetailDrawer`) must **not** use the AI tint. Only the AI trigger, AI draft or AI explainer inside them does.
- [ ] 3.2 **Icon-only AI triggers** in dense clinical rows ("Refine with AI" in `MedicineRow`, `ComplaintCard`, `ChartMedicationCard`): keep them muted at rest so the cockpit stays calm, and show the AI colour on hover and keyboard focus.
- [ ] 3.3 **Persistent AI entry points** (header Halo Sense button, `ChartSenseOpenButton`, the `ChartMedicationCaptureBar` "Refine" button): use the AI colour at rest.
- [ ] 3.4 Replace every raw `violet-*` class in `ServiceOfferingDetailDrawer.tsx` and `ServiceCatalogEditor.tsx` with the AI token, following 3.1. Also replace the violet → blue gradient on the starter panel.
- [ ] 3.5 **Colour is never the only marker.** Each AI proposal must still carry a text marker (for example "AI draft" or "Suggested").
  - [ ] 3.5.1 Keep existing text markers unchanged.
  - [ ] 3.5.2 If a proposal has **no** text marker today, do not invent copy. List it in Notes for the owner to decide.
- [ ] 3.6 Do not change what any AI surface does, when it appears, its gating, or its copy. Restyle only.

### 4. Remove violet that does not mean AI
- [ ] 4.1 Recolour the OPD "Queue" badge in `OpdModeBadge.tsx` to a non-violet, non-status token. Primary tint or neutral are both fine. It must stay visibly different from the "Fixed slot" badge.
- [ ] 4.2 Afterwards, grep `app/` and `components/` (excluding numbered duplicates and the two content-colour exceptions in Current State). No raw `violet-*`/`purple-*` classes may remain.

### 5. Marketing gradient
- [ ] 5.1 Change `.halo-gradient` to the logo's cyan → blue → violet for **decorative** uses: auth and public clinic glows, the public clinic top strip, and the marketing mocks. Optionally give `.halo-arch-glow` a faint violet edge, but keep it subtle.
- [ ] 5.2 **Text on gradient must stay readable.** The light cyan end fails white-text contrast.
  - [ ] 5.2.1 For `FinalCtaBand` (white text on the gradient), use a deeper variant (blue → indigo → violet stops, or a darker overlay).
  - [ ] 5.2.2 Body text must reach ≥ 4.5:1 and large headings ≥ 3:1 at every point behind the text.
- [ ] 5.3 Change visuals only. Add no new marketing copy, and especially no AI or clinical claims (REG-6).

### 6. Docs
- [ ] 6.1 Update `docs/Reference/business/BRAND.md`.
  - [ ] 6.1.1 Palette table: actual primary (royal blue, not teal), the new neutral accent and its meaning (hover/selected surface), the new AI token, and dim values where listed.
  - [ ] 6.1.2 Add a short **"AI colour rule"** section:
    - violet means AI, and only AI
    - pale tint for drafts and proposals
    - muted-until-hover for icon triggers in dense clinical rows
    - solid for persistent AI entry points
    - the doctor's accept action stays primary
    - colour is never the only marker
  - [ ] 6.1.3 Marketing gradient: cyan → blue → violet from the logo, a text-safe deeper variant for text-bearing surfaces, and navy `#0B1020`.
  - [ ] 6.1.4 Brand assets table: replace the Clariva placeholder rows with the Axolem files in `frontend/public/brand/axolem/`, and note the brand package README's trademark-screening caveat.
  - [ ] 6.1.5 Add a Versioning row dated with the completion date.
- [ ] 6.2 Check [FRONTEND_RECIPES.md](../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md) and the design-system doc referenced in `tailwind.config.ts`. If they describe accent or AI styling, sync them. If not, no change.

### 7. Verification
- [ ] 7.1 Run frontend type-check and lint. Both must pass with no new errors.
- [ ] 7.2 Run focused Vitest suites for every touched component that has tests (`components/**/__tests__`).
  - [ ] 7.2.1 Update snapshots **only** where the diff is this colour change.
  - [ ] 7.2.2 Note any pre-existing failures without fixing unrelated ones.
- [ ] 7.3 Browser check in **light and dim**, desktop and about 390px wide, as the test doctor with dummy patients:
  - [ ] 7.3.1 Hover/selected surfaces are neutral, not amber, on all surfaces listed in 1.2. Warning chips are still amber.
  - [ ] 7.3.2 Consultation cockpit Rx: diagnosis, investigation, visit-parse and refine proposals show the AI tint and label. Refine triggers are muted at rest and violet on hover and focus. Accept buttons stay blue.
  - [ ] 7.3.3 Patient chart: the Chart Sense open button and change cards use the AI colour. The medication AI proposal and capture-bar Refine use the AI colour.
  - [ ] 7.3.4 Dashboard header: the Halo Sense button is AI-coloured. The panel opens, and chat chips hover neutral.
  - [ ] 7.3.5 Practice setup → service catalog: the AI starter panel and the "Let AI fill in the details" banner use the AI token. The doctor-typed field boxes are neutral.
  - [ ] 7.3.6 OPD: the "Queue" badge is not violet and is distinct from "Fixed slot".
  - [ ] 7.3.7 Marketing `/`, `/clinics`, `/pricing`, sign-in, and a public clinic page: the gradient reads cyan → blue → violet. The final CTA text is readable. Headings use the wordmark navy.
  - [ ] 7.3.8 Keyboard focus rings remain visible on all of the above.
- [ ] 7.4 Record screenshots or observations in Notes. Include no patient-identifying data.

**Note:** When marking items complete, use the format `- [x] ✅ 1.1 … - **Completed: YYYY-MM-DD**`.

---

## 📁 Files to Create/Update

**Existing Code Status:**
- ⚠️ `frontend/app/globals.css`: EXISTS. Accent → neutral; add the AI token (light + dim); marketing cyan/violet tokens; navy; gradient; header comment.
- ⚠️ `frontend/tailwind.config.ts`: EXISTS. Register the AI token.
- ⚠️ AI surfaces: EXIST, using primary/muted. See Current State and the final list from 1.4.
- ⚠️ `frontend/components/practice-setup/ServiceOfferingDetailDrawer.tsx`, `ServiceCatalogEditor.tsx`: EXIST. Raw violet → AI token.
- ⚠️ `frontend/components/opd/OpdModeBadge.tsx`: EXISTS. Violet → non-AI colour.
- ⚠️ `frontend/components/marketing/FinalCtaBand.tsx`: EXISTS. Only if a text-safe gradient variant is needed.
- ⚠️ `docs/Reference/business/BRAND.md`: EXISTS but stale. See §6.
- ✅ `frontend/components/ui/*`: no edit expected. They pick up the neutral accent through the token.

**When updating existing code:**
- [ ] Audit current implementation (done in §1)
- [ ] Map each change to concrete files (§2–§5)
- [ ] Remove obsolete raw violet classes (§4.2)
- [ ] Update tests, snapshots and docs (§6–§7)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Use tokens, not raw hex or raw palette classes, in components (FRONTEND_STANDARDS, BRAND.md). New colour meaning lives in `globals.css` + `tailwind.config.ts` only.
- Keep the "three-way sync" in BRAND.md: BRAND.md → `globals.css` → `tailwind.config.ts`.
- Do not add per-component dark overrides. The `.dark` block owns the dim palette.
- Primary blue, status colours (success, warning, destructive, info) and the warm cockpit canvas/pane tokens are out of scope. Do not change them.
- Out of scope: nudging the primary blue, migrating the roughly 633 raw `blue-*` classes, renaming `--halo-*` tokens, logo/favicon/manifest changes, and product-name copy.
- The clinical cockpit must stay calm. Violet appears where AI is, not as decoration.
- Contrast and visible focus are mandatory (FRONTEND_STANDARDS accessibility rules).
- AI styling must never make an AI proposal look already accepted. Pending stays visibly pending until the doctor acts (clinical AI doc rule 3).

---

## 🌍 Global Safety Gate (MANDATORY)

- [x] **Data touched?** N. Styling only.
- [x] **Any PHI in logs?** No. No logging changes.
- [x] **External API or AI call?** N. AI surfaces are restyled; no calls are added or changed.
- [x] **Retention / deletion impact?** N.

Testing uses only the dedicated test doctor and dummy patients. Notes and screenshots must contain no patient-identifying data.

---

## ✅ Acceptance & Verification Criteria

Task is complete **ONLY when:**
- [ ] Hover/selected surfaces across shared primitives and listed toolbars are neutral in light and dim. Amber appears only where something is a warning.
- [ ] One AI colour token exists (light + dim), is registered in Tailwind, and passes the contrast checks in 2.2.4.
- [ ] Every AI surface from the 1.4 list uses the AI token according to §3. Accept actions stay primary. Every AI proposal still carries a text marker, or is listed in Notes.
- [ ] No raw `violet-*`/`purple-*` classes remain in `app/` and `components/`, except the two documented content-colour exceptions. The OPD Queue badge is not violet.
- [ ] The marketing gradient follows the logo (cyan → blue → violet). Text on gradients meets contrast. Marketing navy matches the wordmark.
- [ ] Type-check, lint and focused tests pass. Exactly what ran is recorded in Notes.
- [ ] BRAND.md and the `globals.css` header comment match the shipped tokens.
- [ ] Browser checks in §7.3 are done and recorded.

**See also:** [DEFINITION_OF_DONE_FRONTEND.md](../../../../../../Reference/engineering/development/DEFINITION_OF_DONE_FRONTEND.md).

---

## 🐛 Issues Encountered & Resolved

_None yet._

---

## 📝 Notes

- Decision source: owner review on 2026-11-29. Of the four recommendations, the owner approved: violet = AI, fix the amber hover, logo-matched marketing gradient + wordmark navy, and remove non-AI violet. Nudging the primary blue was deliberately skipped.
- The audit found that most existing violet (practice setup) already means AI, which confirms the convention. Only the OPD Queue badge is a non-AI violet.
- **2026-11-29 implementation.** Accent is the same slate as secondary (light `210 40% 96%`, dim `217 33% 17%`). No accent use meant "Sent", so nothing moved to success. Warning stays amber.
- **Contrast (computed, not guessed).** Light AI `#622BEE` on white is 6.79:1. White on that solid is 6.79:1. AI text on the pale tint `#EFEAFD` is 5.77:1. Dim AI `#9C77F8` with dark foreground is 5.87:1 on the solid, and 5.68:1 against the dim card. AI text on the dim tint is 5.04:1. Final CTA stops (`#133CA4`, `#2727A5`, `#432395`) hold white at 9.46:1, 10.95:1, and 10.99:1. White at 90% opacity stays above 7.9:1 on each stop. Wordmark navy token resolves to `#0B1020`.
- **AI surfaces restyled.** Pale tint: DiagnosisAiProposal, InvestigationSuggestPanel, AiRefineProposal, VisitParseProposal, ChartMedAiProposal, ChartChangeCard, the practice-setup starter panel, the "Let AI fill in the details" banner, and the "AI suggested" column. Accept, Apply, Add, and Use stay primary. Icon-only Refine in MedicineRow, ComplaintCard, and ChartMedicationCard stays muted and turns AI on hover and focus. Header Halo Sense, ChartSenseOpenButton, and the capture-bar Refine are AI at rest. Matching-hints boxes and example-phrase chips are neutral. The Hints badge is muted. Apply selected / Apply all on the practice-setup diff are primary.
- **Left alone on purpose.** ParsedFieldsIndicator stays primary. Its own comment says deterministic parse, AI parse, and associated-symptom parse share it, so violet would mark work that is not AI. ChartChangeCard still says "1 change" / "N changes" and does not say AI. It sits inside a Halo Sense reply. No new copy was added. Social idea-card purple and the Instagram avatar gradient stay. `lib/call/actor-avatar.ts` violet is outside `app/` and `components/`.
- **Non-AI violet removed.** OPD Queue is a primary tint. The voice modality stripe in `service-catalog-editor-shared.tsx` moved from violet to sky so it stays distinct from text (blue) and video (emerald). After that, `app/` and `components/` have no raw `violet-*`. The only `purple-*` left is the idea-composer card colour.
- **Marketing.** Decorative `.halo-gradient` is cyan → blue → violet. `.halo-arch-glow` has a faint violet edge. `.halo-gradient-text` is the deeper band behind white text. `/clinics` was using a `brand-gradient` class with no CSS, so its white heading sat on a clear background. That one class now uses `.halo-gradient-text`.
- **Docs.** BRAND.md palette, AI colour rule, marketing section, and asset table updated. FRONTEND_RECIPES.md does not describe accent or AI styling. `docs/Work/Frontend-design-system.md`, the file named in `tailwind.config.ts`, is not in the repo. Neither was changed.
- **Checks that ran.** `npx next lint` exited 0. Warnings are the existing image and hook warnings. Focused Vitest: 10 files, 99 tests, all passed (ChartChangeCard, ChartSensePanel, ChartSenseHost, DiagnosisAiProposal, VisitParseProposal, AiRefine integration, MedicineRow, ComplaintCard, ChartMedAiProposal, Header). No snapshots needed an update. `tsc --noEmit` still reports about 170 errors in files this task did not change, including `ChartMedicationCaptureBar.tsx` lines 153 and 194 (`drug_name`). None are from the class edits.
- **Browser, signed out.** Home, `/clinics`, `/pricing`, and `/login` checked on desktop. Home also checked at a 390px layout (hamburger nav, navy heading, gradient play tile). Headings compute to `rgb(11, 16, 32)`. The final CTA on home, clinics, and pricing is the deep blue → violet band with white text. Decorative mocks use `rgb(2, 190, 247)` → `rgb(27, 84, 228)` → `rgb(125, 75, 251)`. `/dashboard` redirected to login. Light/dim cockpit, Halo Sense, practice setup, OPD Queue, and hover states inside the app were not opened.

---

## 🔗 Related Tasks

- None in this batch.

---

**Last Updated:** 2026-11-29
**Completed:** —
**Pattern:** Semantic design tokens (UI-1) in `globals.css` + `tailwind.config.ts`; BRAND.md as the palette source of truth
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
