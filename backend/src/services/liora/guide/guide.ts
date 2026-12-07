/**
 * What AxoAid may say about the app.
 * Written from the screens and the labels in the dashboard code.
 * No prices, no table names, no patient names.
 * A change to a page, a setting, or a label updates this file in the same change.
 */

import { LIORA_PAGES } from '../pages';

export const GUIDE_SLICE_LIMIT = 6000;

export interface GuideSetting {
  label: string;
  changes: string;
}

export interface GuideEntry {
  pageKey: string;
  name: string;
  about: string;
  reach: string;
  settings: readonly GuideSetting[];
  offered: boolean;
  note?: string;
}

const GLOSSARY = [
  'Terms.',
  'OPD is today\'s clinic session.',
  'A slot is a booked time. Slot length is set on Booking rules.',
  'A queue is patients in order, without a fixed clock time.',
  'A walk-in comes without booking ahead.',
  'A follow-up is a later visit.',
  'The letterhead is the top of the prescription.',
  'The public page is where patients book.',
  'The booking link opens that page.',
  'Social cards sit in Ideas, Chosen, Making, and Ready.',
  'A visit is written in one of two ways, picked with the Rx pad | SOAP switch at the start of the visit\'s top row and saved to the account. Both hold the same fields and print the same prescription. The Layouts menu on the same row only arranges the panels.',
  'Rx pad is one page, written top to bottom, with the sections in order: Vitals, Patient background, Allergies, Chief complaints, Examination, Reports, Diagnoses, Investigations / orders, Medications, Advice & education, Follow-up. Manage sections shows, hides, moves, and resets them.',
  'SOAP splits the same fields into tabs: complaints under Subjective, vitals and examination under Objective, the diagnosis under Assessment, medicines under Plan.',
].join(' ');

const extras: Record<
  string,
  {
    about: string;
    reach: string;
    settings: readonly GuideSetting[];
    offered: boolean;
    note?: string;
  }
> = {
  '/dashboard': {
    about: 'Today is the day\'s list of visits. AxoAid can explain the page. She cannot see who is on it.',
    reach: 'Sidebar, Today.',
    settings: [],
    offered: true,
  },
  '/dashboard/getting-started': {
    about: 'Getting started is the setup checklist: verification, Instagram, the practice, pricing, and availability.',
    reach: 'Sidebar, Getting started.',
    settings: [],
    offered: true,
  },
  '/dashboard/get-verified': {
    about: 'Get verified is where the doctor completes clinic verification.',
    reach: 'Getting started, or the verification prompt.',
    settings: [],
    offered: true,
  },
  '/dashboard/recording-attestation': {
    about: 'This page is the recording attestation. Recordings and notes written from a recording are not offered today.',
    reach: 'It is not in the sidebar.',
    settings: [],
    offered: false,
    note: 'Recordings and AI notes from a recording are not offered today.',
  },
  '/dashboard/settings': {
    about: 'Settings is the hub. The cards are Account, Practice setup, Staff, Integrations, Billing, and Payments.',
    reach: 'Open Settings from the dashboard.',
    settings: [
      { label: 'Account', changes: 'Password and sign-in.' },
      { label: 'Practice setup', changes: 'Practice info, pricing, booking rules, appointment notes, and availability.' },
      { label: 'Staff', changes: 'Clinic logins and what each person may do.' },
      { label: 'Integrations', changes: 'Connect Instagram to post content.' },
      { label: 'Billing', changes: 'Subscription, this month\'s consults, and invoices. Amounts are on the Billing page.' },
      { label: 'Payments', changes: 'How patients pay the doctor, through the doctor\'s own Razorpay.' },
    ],
    offered: true,
  },
  '/dashboard/settings/account': {
    about: 'Account is the doctor\'s sign-in and call notifications.',
    reach: 'Settings, Account.',
    settings: [
      { label: 'Password and sign-in', changes: 'How the doctor signs in.' },
      { label: 'Call notifications', changes: 'How the doctor is told about a call.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup': {
    about: 'Practice setup holds the cards for the practice, pricing, the letterhead, booking, the session, and the week.',
    reach: 'Settings, Practice setup.',
    settings: [
      { label: 'Practice info', changes: 'Practice name, timezone, specialty, qualifications, and address.' },
      { label: 'Pricing', changes: 'One fee, or a fee per service.' },
      { label: 'Letterhead & branding', changes: 'Clinic logo and prescription layout.' },
      { label: 'Booking rules', changes: 'Slot length, how far ahead patients can book, cancellation, and buffers.' },
      { label: 'OPD mode', changes: 'Fixed slots or a token queue.' },
      { label: 'Patient flow', changes: 'What happens after Done: countdown, instant, or manual, plus auto no-show.' },
      { label: 'Appointment notes', changes: 'Default notes on new appointments. The message bot is not offered.' },
      { label: 'Availability', changes: 'Weekly slots and blocked times.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/practice-info': {
    about: 'Practice info is the practice name, timezone, specialty, qualifications, and address.',
    reach: 'Settings, Practice setup, Practice info.',
    settings: [
      { label: 'Practice name', changes: 'The name patients and the dashboard use for the clinic.' },
      { label: 'Timezone', changes: 'The practice clock. Days and limits follow this zone.' },
      { label: 'Specialty', changes: 'The doctor\'s specialty.' },
      { label: 'Qualifications', changes: 'The qualifications shown for the practice.' },
      { label: 'Address', changes: 'The practice address.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/branding': {
    about: 'The card says Letterhead & branding. It is the clinic logo and the prescription layout.',
    reach: 'Settings, Practice setup, Letterhead & branding.',
    settings: [
      { label: 'Logo', changes: 'The clinic logo on the prescription.' },
      { label: 'Paper', changes: 'The paper size of the prescription.' },
      { label: 'Layout', changes: 'How the prescription is arranged.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/services-catalog': {
    about: 'The page title is Pricing. The doctor sets one fee, or a fee for each service, including text, voice, and video when those are on.',
    reach: 'Settings, Practice setup, Pricing.',
    settings: [
      { label: 'Pricing', changes: 'The fee patients are charged. AxoAid does not quote a price. The number is on this page.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/booking-rules': {
    about: 'Booking rules set the length of a slot, how far ahead a patient can book, the cancellation policy, and the buffers around a visit.',
    reach: 'Settings, Practice setup, Booking rules.',
    settings: [
      { label: 'Slot length', changes: 'How long one booked visit is.' },
      { label: 'Advance booking limits', changes: 'How far ahead a patient can book.' },
      { label: 'Cancellation policy', changes: 'The clinic\'s cancellation rule.' },
      { label: 'Buffers', changes: 'The gap kept around a visit.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/opd-mode': {
    about: 'OPD mode chooses how patients join the session: fixed slots, or a token queue.',
    reach: 'Settings, Practice setup, OPD mode.',
    settings: [
      { label: 'Fixed slots', changes: 'Patients book a clock time.' },
      { label: 'Token queue', changes: 'Patients join an ordered queue instead of a fixed clock time.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/patient-flow': {
    about: 'Patient flow is what happens after the doctor taps Done: a countdown, the next patient straight away, or a manual step. It also holds auto no-show.',
    reach: 'Settings, Practice setup, Patient flow.',
    settings: [
      { label: 'Countdown', changes: 'A pause before the next patient.' },
      { label: 'Instant', changes: 'The next patient comes straight away.' },
      { label: 'Manual', changes: 'The doctor starts the next patient.' },
      { label: 'Auto no-show', changes: 'When a patient who did not arrive is marked that way.' },
    ],
    offered: true,
  },
  '/dashboard/settings/practice-setup/bot-messages': {
    about: 'The card says Appointment notes. It sets the default notes on a new appointment. The Instagram message bot is not offered today.',
    reach: 'Settings, Practice setup, Appointment notes.',
    settings: [
      { label: 'Appointment notes', changes: 'The default note placed on a new appointment.' },
    ],
    offered: false,
    note: 'The message bot is not offered today. This page only sets default appointment notes.',
  },
  '/dashboard/settings/practice-setup/availability': {
    about: 'Availability is the weekly schedule and the times the doctor is blocked.',
    reach: 'Settings, Practice setup, Availability.',
    settings: [
      { label: 'Weekly Slots', changes: 'The hours patients can book each week.' },
      { label: 'Blocked Times', changes: 'Times the doctor is unavailable.' },
    ],
    offered: true,
  },
  '/dashboard/settings/front-desk': {
    about: 'Staff is where the doctor adds clinic logins and chooses what each person may do.',
    reach: 'Settings, Staff.',
    settings: [
      { label: 'People', changes: 'The clinic logins.' },
    ],
    offered: true,
  },
  '/dashboard/settings/integrations': {
    about: 'Integrations connects Instagram so the doctor can post content.',
    reach: 'Settings, Integrations.',
    settings: [
      { label: 'Instagram', changes: 'Connects the doctor\'s Instagram for posting.' },
    ],
    offered: true,
  },
  '/dashboard/settings/billing': {
    about: 'Billing shows the subscription, this month\'s consults, and invoices. AxoAid does not quote a price. The figures are on this page.',
    reach: 'Settings, Billing.',
    settings: [
      { label: 'Not billed', changes: 'Consults that have not been billed.' },
      { label: 'Invoices', changes: 'The invoice list.' },
    ],
    offered: true,
  },
  '/dashboard/settings/payments': {
    about: 'Payments is the doctor\'s own Razorpay, which is how patients pay the doctor. It is not Halo Aid\'s account. Do not paste keys into AxoAid.',
    reach: 'Settings, Payments.',
    settings: [
      { label: 'Razorpay', changes: 'The doctor\'s payment account.' },
      { label: 'Key id', changes: 'The Razorpay key id. It stays on this page.' },
      { label: 'Key secret', changes: 'The Razorpay secret. It stays on this page.' },
      { label: 'Webhook secret', changes: 'The Razorpay webhook secret. It stays on this page.' },
      { label: 'Collection', changes: 'How payments are collected.' },
    ],
    offered: true,
  },
  '/dashboard/social': {
    about: 'The Social board is where cards move through Ideas, Chosen, Making, and Ready. AxoAid can explain the board. She does not write or post a card in this version.',
    reach: 'Sidebar, Social.',
    settings: [
      { label: 'Ideas', changes: 'Cards the doctor is still thinking about.' },
      { label: 'Chosen', changes: 'Cards the doctor has picked to make.' },
      { label: 'Making', changes: 'Cards being made.' },
      { label: 'Ready', changes: 'Cards ready to post.' },
    ],
    offered: true,
  },
  '/dashboard/social/idea': {
    about: 'Idea is one card the doctor is shaping. AxoAid can explain the page. She does not write the card in this version.',
    reach: 'Social board, open an idea.',
    settings: [],
    offered: true,
  },
  '/dashboard/social/making': {
    about: 'Making card is an open card in Making or Ready. AxoAid can draft a hook or a caption into the field the doctor is on. She does not post the card.',
    reach: 'Social board, open a card in Making or Ready.',
    settings: [
      { label: 'Hook', changes: 'The first line of a Reel.' },
      { label: 'Caption', changes: 'The words under a Post or a Reel.' },
    ],
    offered: true,
  },
  '/dashboard/insights': {
    about: 'Insights is the practice\'s counts. AxoAid can explain the page. She cannot see the numbers.',
    reach: 'Sidebar, Insights.',
    settings: [],
    offered: true,
  },
  '/dashboard/opd-today': {
    about: 'OPD is today\'s clinic session. AxoAid can explain the page. She cannot see who is in the session.',
    reach: 'Sidebar, OPD.',
    settings: [],
    offered: true,
  },
  '/dashboard/appointments': {
    about: 'Appointments is the list of visits. AxoAid can explain the page. She cannot see a visit.',
    reach: 'From Today, or the appointments list.',
    settings: [],
    offered: true,
  },
  '/dashboard/patients-v2': {
    about: 'Patients is the list of people registered with the clinic. AxoAid can explain the page. She cannot see a person.',
    reach: 'Sidebar, Patients.',
    settings: [],
    offered: true,
  },
  '/dashboard/booking-review': {
    about: 'Booking review is the list of bookings that still need a look. AxoAid can explain the page. She cannot see a booking.',
    reach: 'From the dashboard when a booking needs review.',
    settings: [],
    offered: true,
  },
  '/dashboard/alerts': {
    about: 'Alerts is the list of things waiting on the doctor. AxoAid can explain the page. She cannot see an alert\'s details.',
    reach: 'Sidebar, Alerts.',
    settings: [],
    offered: true,
  },
  '/dashboard/appointments/:id/chat-history': {
    about: 'Visit chat is one visit\'s conversation. AxoAid does not open on a single visit.',
    reach: 'Open a visit, then its chat.',
    settings: [],
    offered: true,
  },
  '/dashboard/appointments/:id': {
    about:
      'A visit is one appointment. AxoAid does not open on a single visit. The visit is written on the Rx pad or in the SOAP tabs; both save the same prescription.',
    reach: 'Open one row from Appointments or Today.',
    settings: [
      { label: 'Rx pad | SOAP', changes: 'How the visit is written: one page, or four SOAP tabs. Saved to the account, on every device.' },
      { label: 'Manage sections', changes: 'On the Rx pad: show, hide, and move sections, or reset to the default page.' },
      { label: 'Custom section', changes: 'On the Rx pad: a new section under Subjective, Objective, Assessment, or Plan. It also shows in that SOAP tab and prints with that part.' },
    ],
    offered: true,
  },
  '/dashboard/patients-v2/:id': {
    about: 'A patient page is one person. AxoAid does not open on a single patient.',
    reach: 'Open one row from Patients.',
    settings: [],
    offered: true,
  },
  '/dashboard/consult/:sessionId': {
    about: 'Consult is one live visit. AxoAid does not open during a single consult.',
    reach: 'Start a consult from today\'s session.',
    settings: [],
    offered: true,
  },
  '/dashboard/inbox': {
    about: 'Inbox is not part of Halo Aid today.',
    reach: 'It is not in the sidebar.',
    settings: [],
    offered: false,
    note: 'Inbox is not offered today.',
  },
};

function coverLine(about: string): string {
  const dot = about.indexOf('. ');
  const sentence = (dot === -1 ? about : about.slice(0, dot + 1)).trim();
  if (sentence.length <= 140) return sentence;
  return `${sentence.slice(0, 137).trimEnd()}...`;
}

function formatEntry(entry: GuideEntry): string {
  const settings = entry.settings.map((setting) => `- ${setting.label}: ${setting.changes}`).join('\n');
  const offer = entry.offered ? '' : `\nNot offered today. ${entry.note ?? ''}`.trimEnd();
  return [entry.name, entry.about, `Reach it: ${entry.reach}`, offer, settings]
    .filter((part) => part.length > 0)
    .join('\n');
}

export const GUIDE: readonly GuideEntry[] = LIORA_PAGES.map((page) => {
  const extra = extras[page.pageKey];
  if (!extra) {
    throw new Error(`guide missing ${page.pageKey}`);
  }
  return { pageKey: page.pageKey, name: page.name, ...extra };
});

export function guideSlice(pageKey: string): string {
  const entry = GUIDE.find((item) => item.pageKey === pageKey);
  const current = entry ? formatEntry(entry) : 'This page is not in the guide.';
  const index = GUIDE.map((item) => `${item.name} — ${item.pageKey} — ${coverLine(item.about)}`).join('\n');
  const head = `${GLOSSARY}\n\nCurrent page\n${current}`;
  const tail = `\n\nAll pages\n${index}`;
  if (head.length + tail.length <= GUIDE_SLICE_LIMIT) return head + tail;
  const room = GUIDE_SLICE_LIMIT - head.length;
  if (room <= 0) return head.slice(0, GUIDE_SLICE_LIMIT);
  return head + tail.slice(0, room);
}
