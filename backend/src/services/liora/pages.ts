/**
 * The server's list of dashboard pages. The browser map is for display.
 * This list decides the page kind. An unknown key counts as one patient.
 * Keep the keys and kinds aligned with frontend/lib/liora/page-map.ts.
 */

export type LioraPageKind = 'app' | 'content' | 'counts' | 'patient-list' | 'one-patient';

export type LioraDataClass = 'app' | 'profile' | 'content' | 'counts' | 'board' | 'notes' | 'one-patient';

export type LioraReplyKind = 'text' | 'draft' | 'link' | 'titles' | 'changes';

/** The visit record. The only one-patient page a chart skill may use. */
export const CHART_RECORD_PAGE = '/dashboard/appointments/:id';

export function isChartRecordPage(pageKey: string): boolean {
  return pageKey === CHART_RECORD_PAGE;
}

export interface LioraPage {
  pageKey: string;
  name: string;
  kind: LioraPageKind;
}

export const LIORA_PAGES: readonly LioraPage[] = [
  { pageKey: '/dashboard', name: 'Today', kind: 'patient-list' },
  { pageKey: '/dashboard/getting-started', name: 'Getting started', kind: 'app' },
  { pageKey: '/dashboard/get-verified', name: 'Get verified', kind: 'app' },
  { pageKey: '/dashboard/recording-attestation', name: 'Recording attestation', kind: 'app' },
  { pageKey: '/dashboard/settings', name: 'Settings', kind: 'app' },
  { pageKey: '/dashboard/settings/account', name: 'Account', kind: 'app' },
  { pageKey: '/dashboard/settings/practice-setup', name: 'Practice setup', kind: 'app' },
  {
    pageKey: '/dashboard/settings/practice-setup/practice-info',
    name: 'Practice setup → Practice info',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/branding',
    name: 'Practice setup → Letterhead and branding',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/handouts',
    name: 'Practice setup → My handouts',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/services-catalog',
    name: 'Practice setup → Pricing',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/booking-rules',
    name: 'Practice setup → Booking rules',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/opd-mode',
    name: 'Practice setup → OPD mode',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/patient-flow',
    name: 'Practice setup → Patient flow',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/bot-messages',
    name: 'Practice setup → Appointment notes',
    kind: 'app',
  },
  {
    pageKey: '/dashboard/settings/practice-setup/availability',
    name: 'Practice setup → Availability',
    kind: 'app',
  },
  { pageKey: '/dashboard/settings/front-desk', name: 'Staff', kind: 'app' },
  { pageKey: '/dashboard/settings/integrations', name: 'Integrations', kind: 'app' },
  { pageKey: '/dashboard/settings/billing', name: 'Billing', kind: 'app' },
  { pageKey: '/dashboard/settings/payments', name: 'Payments', kind: 'app' },
  { pageKey: '/dashboard/social', name: 'Social board', kind: 'content' },
  { pageKey: '/dashboard/social/idea', name: 'Idea', kind: 'content' },
  { pageKey: '/dashboard/social/making', name: 'Making card', kind: 'content' },
  { pageKey: '/dashboard/insights', name: 'Insights', kind: 'counts' },
  { pageKey: '/dashboard/opd-today', name: 'OPD', kind: 'patient-list' },
  { pageKey: '/dashboard/appointments', name: 'Appointments', kind: 'patient-list' },
  { pageKey: '/dashboard/patients-v2', name: 'Patients', kind: 'patient-list' },
  { pageKey: '/dashboard/booking-review', name: 'Booking review', kind: 'patient-list' },
  { pageKey: '/dashboard/alerts', name: 'Alerts', kind: 'patient-list' },
  {
    pageKey: '/dashboard/appointments/:id/chat-history',
    name: 'Visit chat',
    kind: 'one-patient',
  },
  { pageKey: '/dashboard/appointments/:id', name: 'Visit', kind: 'one-patient' },
  { pageKey: '/dashboard/patients-v2/:id', name: 'Patient', kind: 'one-patient' },
  { pageKey: '/dashboard/consult/:sessionId', name: 'Consult', kind: 'one-patient' },
  { pageKey: '/dashboard/inbox', name: 'Inbox', kind: 'one-patient' },
];

const UNKNOWN = {
  name: 'This page',
  kind: 'one-patient' as const,
  known: false as const,
};

export function resolveServerPage(pageKey: string): {
  pageKey: string;
  name: string;
  kind: LioraPageKind;
  known: boolean;
} {
  const found = LIORA_PAGES.find((page) => page.pageKey === pageKey);
  if (!found) return { pageKey, ...UNKNOWN };
  return { ...found, known: true };
}

/** A link the doctor can open. A template such as appointments/:id is not one. */
export function isOpenablePageKey(pageKey: string): boolean {
  return LIORA_PAGES.some((page) => page.pageKey === pageKey) && !pageKey.includes(':');
}
