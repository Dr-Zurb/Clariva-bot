# Task cai-52: Halo Sense in the record: entry, sheet, and pane

## 📋 Task Overview

Put Halo Sense in the record: a button in the record's toolbar beside **Layouts**, an **Ask Halo Sense** row in the record's Cmd+K palette, a side sheet by default, and a dockable **Halo Sense** pane through Layouts. Full screen on a phone.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-1, AG-2
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 6 hours
**Status:** ✅ CODED 26 Nov 2026. The visit toolbar and Cmd+K open Halo Sense. The side sheet is the default, full width on a phone. The same chat can sit in a Layouts pane. Focus return and a click-through in the browser are still open (`cai-57`).

**Change Type:**
- [x] **Update existing** — the record toolbar, command registry, pane definitions, the panel. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The record hides the dashboard header, so the global Halo Sense button does not show there. The record toolbar is `frontend/components/patient-profile/v3/CockpitPalette.tsx`. Side sheets mount through `frontend/components/patient-profile/SideSheetHost.tsx` (`useSideSheet()`, one sheet, 480 px default), with contracts in `frontend/lib/patient-profile/aux-surfaces.ts`. Panes are defined in `frontend/lib/patient-profile/v3/cockpit-tabs.tsx` and laid out by `CockpitV3Shell.tsx`. Record commands register through `frontend/lib/patient-profile/command-registry.ts` (`registerCommand`). The conversation UI is `frontend/components/liora/HaloSensePanel.tsx` (send, stop, edit, copy, streaming).
- ❌ **What's missing:** The entry points, the sheet and pane hosts, and the phone layout.
- ⚠️ **Notes:** Reuse the panel's conversation UI in both hosts. Do not fork it. The doctor's choice of sheet or pane is remembered on this browser, like the panel width.

**Scope Guard:**
- Expected files touched: `CockpitPalette.tsx`, a command registration, a pane definition in `cockpit-tabs.tsx`, sheet usage, `HaloSensePanel.tsx` hosting props, tests

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — UI entry only
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Entry
- [x] 1.1 Toolbar button and Cmd+K row, shown only when chart mode is allowed; otherwise disabled with the reason

### 2. Sheet
- [x] 2.1 Opens the panel in the side sheet

### 3. Pane
- [x] 3.1 A Halo Sense pane that can be placed through Layouts. The same conversation whichever host

### 4. Phone
- [x] 4.1 Full-screen sheet

### 5. Quality
- [ ] 5.1 Keyboard shortcut, focus return, screen reader labels
- [ ] 5.2 Tests for each entry

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/patient-profile/v3/CockpitPalette.tsx`
- ⚠️ `frontend/lib/patient-profile/command-registry.ts` usage
- ⚠️ `frontend/lib/patient-profile/v3/cockpit-tabs.tsx`
- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One conversation per patient, whichever host shows it.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor opens Halo Sense from the toolbar or Cmd+K, as a sheet or a docked pane

---

## 🔗 Related Tasks

- `cai-03`, `cai-54`

---

**Last Updated:** 2026-11-26
**Pattern:** Previous Rx side sheet and existing pane definitions.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
