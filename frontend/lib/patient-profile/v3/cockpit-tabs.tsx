'use client';

/**
 * cockpit-tabs.tsx — the Cockpit v3 flat tab registry (cv3t-01 · Phase 5).
 *
 * Returns the five real leaf tabs as uniform, self-contained `PaneDefinition`s
 * (no `children` / `groupWrapper` / `direction`), each rendering its existing
 * pane body BY REFERENCE. This is the v3 replacement for the nested column
 * template in `templates.tsx`, which the legacy `PatientProfileShell` keeps
 * using until cv3x-03 deletes it.
 *
 * Design locks (see `task-cv3t-01-flat-tab-registry.md`):
 *   - P5-DL-2 — port by reference; never rewrite a pane body. Each `render`
 *     below mounts the same component with the same props as the template
 *     factory; `RxPane`'s lifted-prop set is transplanted verbatim.
 *   - P5-DL-1 / v3-DL-2 — uniform, self-contained tabs. No tab references a
 *     sibling; cross-tab state flows only through the shared providers mounted
 *     above the shell (`RxFormProvider` / `RxSafetyProvider` / …).
 *   - SOAP fold — Investigations is no longer a standalone tab. Ordered
 *     investigations live inside the Plan (SOAP "P") tab via `PlanSection`'s
 *     `InvestigationsChipRow`, which writes the same `investigationsOrders`
 *     field the old standalone pane did. Lab/imaging RESULTS remain under the
 *     Objective tab. (Legacy `templates.tsx` still ships the old pane until
 *     cv3x-03 deletes it.)
 *   - Ribbon-expand Phase 2 — Snapshot / History are no longer tabs. Chart +
 *     visit history open from `PatientRibbon` side sheets; pane components stay.
 *   - P5-DL-3 / P0-DL-1 — legacy `templates.tsx` is untouched. The type-only
 *     import of the cockpit context below is the one remaining coupling; it is
 *     relocated by cv3x-03 when the column factories are deleted.
 *
 * The body tab is relabelled "Consult" (live) / "Visit summary" (review) with a
 * modality/state icon — one tab, internal switch (no second tab). The tab
 * itself only mounts `<ConsultSurfaceSlot />`; the real `BodyZone` /
 * `EndedConsultBody` surface is hosted once by `<ConsultSurfaceHost>` on the
 * page so layout moves never remount the live Twilio room. The shell keys
 * persistence / DnD off the stable id `body`.
 */

import { createRef, type RefObject } from 'react';
import type React from 'react';
import { Sparkles } from 'lucide-react';
import { ChartSensePanel } from '@/components/clinical-ai/ChartSensePanel';
import type { PaneDefinition } from '@/lib/patient-profile/v3/foundation';
import {
  mapStateToTemplate,
  type CockpitTemplate,
} from '@/lib/patient-profile/state';
import { AssessmentSection } from '@/components/cockpit/rx/sections/AssessmentSection';
// Type-only: the cockpit context contract the page builds (P5-DL-3 — relocated
// by cv3x-03 when templates.tsx is deleted; no runtime coupling).
import type {
  TelemedVideoContext,
  TelemedVideoLauncherHandle,
} from '@/lib/patient-profile/templates';
import {
  PANE_ICONS,
  BODY_VARIANT_ICONS,
  SOAP_PANE_DISPLAY,
} from '@/lib/patient-profile/pane-icons';
import RxPane from '@/components/patient-profile/panes/RxPane';
import SubjectivePane from '@/components/patient-profile/panes/SubjectivePane';
import ObjectivePane from '@/components/patient-profile/panes/ObjectivePane';
import PrescribePane from '@/components/cockpit/rx/prescribe/PrescribePane';
import { ConsultSurfaceSlot } from '@/components/patient-profile/ConsultSurfaceContext';
import { BodyZone } from '@/components/cockpit/middle/BodyZone';
import { EndedConsultBody } from '@/components/cockpit/middle/EndedConsultBody';

// Prop-type bridges (mirror templates.tsx; the duplication dies with cv3x-03).
type PaneAppointment = React.ComponentProps<typeof BodyZone>['appointment'];
type PaneLauncherRef = React.ComponentProps<typeof BodyZone>['launcherRef'];
type LiveBodyVariant = 'video' | 'voice' | 'text';
type BodyVariant = LiveBodyVariant | 'review';

/** Fallback when `ctx.launcherRef` is omitted (tests / smoke fixtures). */
const FALLBACK_LAUNCHER_REF: RefObject<TelemedVideoLauncherHandle> =
  createRef<TelemedVideoLauncherHandle>();

/**
 * Stable left-to-right tab order. Palette + blank-seed read this so "what tabs
 * exist" stays a single source of truth. SOAP leaves follow clinical S→O→A→P.
 * Chart (Snapshot) + visit History live on the patient ribbon, not here.
 */
export const COCKPIT_TAB_ORDER = [
  'body',
  'subjective',
  'objective',
  'assessment',
  'plan',
  'halo-sense',
] as const;

/** Walk-in subset (no chart, DL-5): the consult body + the Rx plan, in order. */
export const WALK_IN_TAB_IDS = ['body', 'plan'] as const;

/**
 * Resolve the body leaf variant from the dispatched template id — the faithful
 * mirror of `templates.tsx`'s `dispatchedTemplate` switch (review ⇒ summary
 * strip; otherwise the modality drives the live body + icon).
 */
function bodyVariantFor(templateId: CockpitTemplate): BodyVariant {
  switch (templateId) {
    case 'review':
      return 'review';
    case 'telemed-voice':
      return 'voice';
    case 'telemed-text':
      return 'text';
    case 'telemed-video':
    default:
      return 'video';
  }
}

/** Body row natural height hint per live variant (matches the template budgets). */
function liveBodyHeightFor(variant: LiveBodyVariant): number {
  switch (variant) {
    case 'voice':
      return 15;
    case 'text':
      return 40;
    case 'video':
    default:
      return 42;
  }
}

/**
 * Real Consult / Visit-summary surface for `<ConsultSurfaceHost>`.
 * Kept here so page + tab registry share one BodyZone / EndedConsultBody
 * construction (P5-DL-2 port-by-reference).
 */
export function renderConsultBodySurface(
  ctx: TelemedVideoContext,
  templateId: CockpitTemplate = mapStateToTemplate(
    ctx.state,
    ctx.appointment.consultation_type ?? null,
    null,
  ),
): React.ReactElement {
  const bodyVariant = bodyVariantFor(templateId);
  if (bodyVariant === 'review') {
    const session = ctx.appointment.consultation_session ?? null;
    const sessionModality: 'text' | 'voice' | 'video' | null =
      session?.modality ?? null;
    return (
      <EndedConsultBody
        state={ctx.state}
        appointmentStatus={ctx.appointment.status}
        modality={sessionModality}
        startedAt={session?.actual_started_at ?? null}
        endedAt={session?.actual_ended_at ?? null}
        durationSeconds={ctx.appointment.consultation_duration_seconds ?? null}
        appointmentId={ctx.appointment.id}
      />
    );
  }

  const appointment = ctx.appointment as PaneAppointment;
  const launcherRef = (ctx.launcherRef ??
    FALLBACK_LAUNCHER_REF) as PaneLauncherRef;
  return (
    <BodyZone
      variant={bodyVariant}
      state={ctx.state}
      appointment={appointment}
      token={ctx.token}
      launcherRef={launcherRef}
      onRxSent={ctx.onRxSent}
      onMarkNoShow={ctx.onMarkNoShow}
      hideHeader
    />
  );
}

/** Review body tab descriptor — slot only; surface lives in the host. */
function buildReviewBodyTab(): PaneDefinition {
  return {
    id: 'body',
    title: 'Visit summary',
    icon: BODY_VARIANT_ICONS.review,
    render: () => <ConsultSurfaceSlot />,
    naturalSizePct: 12,
    minSizePx: 64,
  };
}

/**
 * Build the five uniform leaf tabs for the Cockpit v3 canvas.
 *
 * @param ctx        the cockpit context the page builds (`templateContext`).
 * @param templateId the dispatched template id (`selectedTemplateId`). Omit to
 *                   derive it from `ctx` (no doctor override) — handy for tests.
 */
export function buildCockpitTabs(
  ctx: TelemedVideoContext,
  templateId: CockpitTemplate = mapStateToTemplate(
    ctx.state,
    ctx.appointment.consultation_type ?? null,
    null,
  ),
): PaneDefinition[] {
  const appointment = ctx.appointment as PaneAppointment;
  const appointmentId = ctx.appointment.id;
  const patientId = appointment.patient_id ?? null;

  const bodyVariant = bodyVariantFor(templateId);

  const body: PaneDefinition =
    bodyVariant === 'review'
      ? buildReviewBodyTab()
      : {
          id: 'body',
          title: 'Consult',
          icon: BODY_VARIANT_ICONS[bodyVariant],
          // Slot only — `<ConsultSurfaceHost>` on PatientProfilePage mounts
          // BodyZone once so pane moves never tear down the live room.
          render: () => <ConsultSurfaceSlot />,
          naturalSizePct: liveBodyHeightFor(bodyVariant),
          minSizePx: bodyVariant === 'voice' ? 60 : 280,
        };

  const assessment: PaneDefinition = {
    id: 'assessment',
    title: SOAP_PANE_DISPLAY.assessment.title,
    icon: PANE_ICONS.assessment,
    render: () => (
      <div
        className="flex h-full min-h-0 flex-col"
        data-testid="assessment-pane"
      >
        {/* Match SubjectivePane / ObjectivePane horizontal inset (px-4). */}
        <div className="min-h-0 flex-1 overflow-y-auto [overflow-anchor:none] px-4 pb-3 pt-0">
          <div className="h-3" aria-hidden />
          <AssessmentSection heading={null} />
        </div>
      </div>
    ),
    naturalSizePct: 40,
    minSizePx: 200,
  };

  // SOAP fold: ordered investigations live inside the Plan tab (`PlanSection`'s
  // `InvestigationsChipRow`), not a standalone tab. `RxPane` alone, no bundling
  // <div>. The lifted-prop set is a fixed clinical-safety contract and is
  // transplanted verbatim from the template (dropping any one double-renders
  // safety / Dx / the "Send Rx & finish" action).
  const plan: PaneDefinition = {
    id: 'plan',
    title: SOAP_PANE_DISPLAY.plan.title,
    icon: PANE_ICONS.plan,
    render: () => (
      <RxPane
        appointment={appointment}
        token={ctx.token}
        state={ctx.state}
        onRxSent={ctx.onRxSent}
        onFinishVisit={ctx.onFinishVisit}
        onMedicineCountChange={ctx.onMedicineCountChange}
        hideHeader
        actionsInFooter
        dxLifted
        safetyLifted
        subjectiveLifted
        objectiveLifted
        entryModeLifted
        photoLifted
        cockpitMode
      />
    ),
    naturalSizePct: 60,
    minSizePx: 520,
  };

  const subjective: PaneDefinition = {
    id: 'subjective',
    title: SOAP_PANE_DISPLAY.subjective.title,
    icon: PANE_ICONS.subjective,
    render: () => (
      <SubjectivePane
        hideHeader
        patientId={patientId}
        token={ctx.token}
        cockpitState={ctx.state}
      />
    ),
    naturalSizePct: 50,
    minSizePx: 220,
  };

  const objective: PaneDefinition = {
    id: 'objective',
    title: SOAP_PANE_DISPLAY.objective.title,
    icon: PANE_ICONS.objective,
    render: () => <ObjectivePane appointmentId={appointmentId} hideHeader />,
    naturalSizePct: 50,
    minSizePx: 220,
  };

  const haloSense: PaneDefinition = {
    id: 'halo-sense',
    title: 'AxoAid',
    icon: Sparkles,
    render: () => (
      <div className="flex h-full min-h-0 flex-col" data-testid="halo-sense-pane">
        <ChartSensePanel />
      </div>
    ),
    naturalSizePct: 34,
    minSizePx: 280,
  };

  return [body, subjective, objective, assessment, plan, haloSense];
}

/**
 * prescribe-pad (pad-04): the Prescribe tab — one page with the PP-3 sections.
 * Hosts the visit form the Plan tab hosts (same lifted props, PT-5), with its
 * Plan sections placed on the page. Never offered together with the four SOAP
 * tabs (PP-2); which set the screen offers is decided by mode in `pad-05`.
 */
export const PRESCRIBE_TAB_ID = 'prescribe' as const;

export function buildPrescribeTab(ctx: TelemedVideoContext): PaneDefinition {
  return {
    id: PRESCRIBE_TAB_ID,
    title: 'Rx pad',
    icon: PANE_ICONS.prescribe,
    render: () => (
      <PrescribePane
        appointment={ctx.appointment as React.ComponentProps<typeof PrescribePane>['appointment']}
        token={ctx.token}
        state={ctx.state}
        onRxSent={ctx.onRxSent}
        onFinishVisit={ctx.onFinishVisit}
        onMedicineCountChange={ctx.onMedicineCountChange}
      />
    ),
    naturalSizePct: 60,
    minSizePx: 520,
  };
}

/**
 * Walk-in 2-tab subset (no chart, DL-5): the consult body + the Rx plan, in
 * `WALK_IN_TAB_IDS` order. Built from the same registry so the bodies/props
 * stay identical to the full canvas.
 */
export function buildWalkInCockpitTabs(
  ctx: TelemedVideoContext,
  templateId?: CockpitTemplate,
): PaneDefinition[] {
  const byId = new Map(
    buildCockpitTabs(ctx, templateId).map((tab) => [tab.id, tab]),
  );
  return WALK_IN_TAB_IDS.map((id) => byId.get(id)).filter(
    (tab): tab is PaneDefinition => Boolean(tab),
  );
}

/**
 * prescribe-pad (pad-05): the tabs of Prescribe mode — Consult, Prescribe and
 * AxoAid (PP-2, PP-6). Consult and AxoAid are the SOAP set's own tabs, so the
 * Consult slot (and a live call) is the same in both modes.
 */
export function buildPrescribeModeTabs(
  ctx: TelemedVideoContext,
  templateId: CockpitTemplate = mapStateToTemplate(
    ctx.state,
    ctx.appointment.consultation_type ?? null,
    null,
  ),
): PaneDefinition[] {
  const soapTabs = buildCockpitTabs(ctx, templateId);
  const body = soapTabs.find((pane) => pane.id === 'body');
  const haloSense = soapTabs.find((pane) => pane.id === 'halo-sense');
  const tabs: PaneDefinition[] = [];
  if (body) tabs.push(body);
  tabs.push(buildPrescribeTab(ctx));
  if (haloSense) tabs.push(haloSense);
  return tabs;
}
