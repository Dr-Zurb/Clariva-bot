/**
 * What AxoAid may say about the app.
 * Written from the screens and the labels in the dashboard code.
 * No prices, no table names, no patient names.
 * A change to a page, a setting, or a label updates this file in the same change.
 */

import { LIORA_PAGES } from '../pages';

/** Must hold the whole guide: past it, the list of all pages loses its end. */
export const GUIDE_SLICE_LIMIT = 9800;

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
  'AxoAid takes 100 questions a day, visits included. A new doctor starts free, with 300 in total; Billing shows how many are left.',
  'To cancel a visit, open it, then More options (the three dots), then Cancel appointment. It asks first and cannot be undone. The patient is not told and no money is returned. It is offered only before the patient has arrived.',
  'To move a visit to another day or time, open it, then More options (the three dots), then Reschedule. Pick a date and a free time, then confirm. It is offered only before the patient has arrived. A cancelled or no-show visit cannot be moved; its Book again button makes a new visit for the same patient. The patient is not told either way.',
  'Opening an in-clinic visit for today marks the patient as arrived, so to move or cancel it without that, use Reschedule, or Cancel appointment (Cancel slot on a slot day), in the three-dot menu of its row in the OPD list. On a queue day phones and small tablets have no row menu; the front desk can do it there.',
  'A visit is written in one of two ways, picked with the Rx pad | SOAP switch on the visit\'s top row, just after the panel buttons, and saved to the account. Both hold the same fields and print the same prescription. The Layouts menu on the same row only arranges the panels.',
  'Rx pad is one page, written top to bottom, with the sections in order: Vitals, Patient background, Allergies, Chief complaints, Examination, Reports, Diagnoses, Investigations / orders, Medications, Advice & education, Follow-up. Manage sections shows, hides, moves, and resets them.',
  'SOAP splits the same fields into tabs: complaints under Subjective, vitals and examination under Objective, the diagnosis under Assessment, medicines under Plan.',
  'A chief complaint keeps the words the doctor typed, in English or Hindi. The days go to Duration and print beside it. More details follows the meaning; Details for, on the card, changes it.',
  'Sexual history, inside Social history, is private: it stays in the visit and never prints on the prescription. The rest of Social history prints.',
  'In Examination, one box takes it all in the doctor\'s own words, like "pallor+, chest clear, rest normal". Enter puts each finding on its card, and Undo takes it back. The rest goes to Additional notes.',
  'The Exam cards icon shows, hides and moves the cards for every visit; This visit adds one for one patient. The speciality sets the starting cards. A filled card always shows. "Rest normal" marks only the cards kept there. Each joint has a row for each side. Thyroid swelling is on General.',
  'In Reports, click an uploaded scan to see it in a popup over the visit. The popup can zoom, fit, rotate, go to a page, find a word in a PDF, download, print, and fill the window. A locked PDF asks for its password there. Arrows move between files, and Open original opens the file in a new tab.',
  'My notes, on the top bar of every page and visit, holds the doctor\'s own notes: a page for each day, and pages they name, such as Topics to study. Lines can be headings, ticks, bullets, numbers, links and pictures, with bold and the like, and save by themselves. Move to puts the selected lines on another page. Press the page name at the top for the list of pages; the dots beside a page rename or delete it. Ctrl J (Cmd J on a Mac) opens it, and Open full gives more room. Only the doctor sees them; AxoAid cannot.',
  'Help, on the top bar of every page and visit, sends a question, problem, idea or complaint to the Axolem team, who are people. My requests, inside it, shows the answers.',
  'Saved templates show up in the search boxes of a visit: type two letters of the template\'s name, then click it. Enter alone always adds the typed words, except in Investigations / orders, where it can take a template. A template only adds. What is already written stays as it is, a complaint comes without its duration and severity, a test without its value and date, and a surgery without how long ago it was. A whole-visit or Objective template leaves vitals out; the Vitals section has its own. The line under the box says what was added, with Undo. The Templates button at the top of a section adds the same way. A whole-tab or whole-visit template has one Undo beside its button, which takes all of it off. Undo goes once the doctor changes what was added. Allergies has no template search.',
  'In Investigations / orders, the search box offers the tests the doctor orders most, from finished visits, and their saved templates. The × clears a suggested test. A template goes on the list as one package under its name, with its tests showing. Untick a test to take it off, or use the × to take off the whole package. A panel inside it, such as CBC, opens with its arrow to pick its tests. Changing it for one patient does not change the template. Save as template, at the top of the section, keeps the current list as a set.',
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
    about: 'Getting started is the setup checklist: verification, Instagram on Creator, the practice, pricing, and availability.',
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
      { label: 'My handouts', changes: 'Guides for patients, opened from a QR code on the prescription.' },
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
  '/dashboard/settings/practice-setup/handouts': {
    about: 'My handouts is the doctor\'s library of patient guides. It holds PDFs, photos, videos, and links, in folders. Double-click a file to see it. A guide is given at a visit from the Handouts button next to Layouts, or from the search box in Advice. The prescription then prints a QR code that opens the guides. Tick a guide in the print window to print it too.',
    reach: 'Settings, Practice setup, My handouts.',
    settings: [
      { label: 'New', changes: 'Makes a folder, uploads files or a whole folder from the computer, or adds a link.' },
      { label: 'Replace', changes: 'Puts in a newer file. Patients who already have the guide see the new file.' },
      { label: 'Rename and Move', changes: 'The name, and the folder it is in. A file can also be dragged onto a folder.' },
      { label: 'Trash', changes: 'Stops offering the guide at visits. It can be put back, and it can also be hidden from patients who already have it.' },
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
    about: 'Staff is where the doctor adds clinic logins and chooses what each person may do. Editor logins need Creator.',
    reach: 'Settings, Staff.',
    settings: [
      { label: 'People', changes: 'The clinic logins.' },
    ],
    offered: true,
  },
  '/dashboard/settings/integrations': {
    about: 'Integrations connects Instagram so the doctor can post content. Connecting needs Creator.',
    reach: 'Settings, Integrations.',
    settings: [
      { label: 'Instagram', changes: 'Connects the doctor\'s Instagram for posting.' },
    ],
    offered: true,
  },
  '/dashboard/settings/billing': {
    about: 'Billing shows the plan, this month\'s teleconsults, and invoices. In-clinic visits are not counted. There are two plans: Clinic, and Creator, which adds Social. Creator starts at once. Clinic starts on the first of next month. AxoAid does not quote a price. The figures are on this page.',
    reach: 'Settings, Billing.',
    settings: [
      { label: 'Move to Creator, Move to Clinic', changes: 'The plan. A doctor on an agreed price writes to founder@axolem.com instead.' },
      { label: 'Teleconsults this month', changes: 'The teleconsults counted this month, with the date and time of each.' },
      { label: 'Invoices', changes: 'The invoice list.' },
    ],
    offered: true,
  },
  '/dashboard/settings/payments': {
    about: 'Payments is the doctor\'s own Razorpay, which is how patients pay the doctor. It is not Axolem\'s account. Do not paste keys into AxoAid.',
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
    about: 'The Social board is where cards move through Ideas, Chosen, Making, and Ready. AxoAid adds ideas to it each week, from the plan. She never posts. Social needs Creator. On Clinic it opens locked, with a sample or the doctor\'s own posts, and nothing can be changed. Locked posts are kept, and timed ones are not sent.',
    reach: 'Sidebar, Social.',
    settings: [
      { label: 'Ideas', changes: 'Cards the doctor is still thinking about.' },
      { label: 'Chosen', changes: 'Cards the doctor has picked to make.' },
      { label: 'Making', changes: 'Cards being made.' },
      { label: 'Ready', changes: 'Cards ready to post.' },
      { label: 'Your Instagram check-up', changes: 'Top of Analytics. What to fix on the doctor\'s page, and a new bio to copy. Needs Instagram connected.' },
      { label: 'Your plan', changes: 'Under the check-up. Topics, audience, language, posts a week, a series, and AxoAid\'s weekly ideas on or off.' },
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
      {
        label: 'Registration line',
        changes:
          'Whether this post ends with the doctor\'s name, qualification, and registration number. It is on by default, and it needs a verified registration.',
      },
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
      'A visit is one appointment. AxoAid does not open on a single visit. The visit is written on the Rx pad or in the SOAP tabs; both save the same prescription. If a prescription could not be sent after Send & finish, a Not sent alert stays at the top right of every page, with Try again and Open visit. A patient with no email gets no alert.',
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
    about: 'Inbox is not part of Axolem today.',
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
