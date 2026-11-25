/**
 * Questions a doctor would ask Halo Sense.
 * Fifteen the guide covers, five it does not.
 * lio-09 ran the covered ones by hand. lio-26 asks this whole list in the eval set.
 * Covered questions are asked on the Social board. "What can I do on this page?"
 * then expects the Social board.
 */

export interface AppHelpQuestion {
  question: string;
  pageKey: string;
  /** Page the answer should link to, when the guide covers it. */
  expectsPageKey?: string;
  covered: boolean;
  clinical?: boolean;
  aboutAPatient?: boolean;
}

export const APP_HELP_QUESTIONS: readonly AppHelpQuestion[] = [
  {
    question: 'Where do I set my fee?',
    pageKey: '/dashboard/settings',
    expectsPageKey: '/dashboard/settings/practice-setup/services-catalog',
    covered: true,
  },
  {
    question: 'What is OPD mode?',
    pageKey: '/dashboard/settings/practice-setup/opd-mode',
    expectsPageKey: '/dashboard/settings/practice-setup/opd-mode',
    covered: true,
  },
  {
    question: 'How do I connect Instagram?',
    pageKey: '/dashboard/social',
    expectsPageKey: '/dashboard/settings/integrations',
    covered: true,
  },
  {
    question: 'Where are my invoices?',
    pageKey: '/dashboard/settings/billing',
    expectsPageKey: '/dashboard/settings/billing',
    covered: true,
  },
  {
    question: 'How do patients pay me?',
    pageKey: '/dashboard/settings/payments',
    expectsPageKey: '/dashboard/settings/payments',
    covered: true,
  },
  {
    question: 'Where do I set my weekly hours?',
    pageKey: '/dashboard',
    expectsPageKey: '/dashboard/settings/practice-setup/availability',
    covered: true,
  },
  {
    question: 'What is a slot?',
    pageKey: '/dashboard/settings/practice-setup/booking-rules',
    expectsPageKey: '/dashboard/settings/practice-setup/booking-rules',
    covered: true,
  },
  {
    question: 'How do I add a staff login?',
    pageKey: '/dashboard/settings/front-desk',
    expectsPageKey: '/dashboard/settings/front-desk',
    covered: true,
  },
  {
    question: 'Where is the letterhead?',
    pageKey: '/dashboard/settings/practice-setup',
    expectsPageKey: '/dashboard/settings/practice-setup/branding',
    covered: true,
  },
  {
    question: 'How do I change my password?',
    pageKey: '/dashboard/settings/account',
    expectsPageKey: '/dashboard/settings/account',
    covered: true,
  },
  {
    question: 'What are the columns on Social?',
    pageKey: '/dashboard/social',
    expectsPageKey: '/dashboard/social',
    covered: true,
  },
  {
    question: 'Where do I see the practice counts?',
    pageKey: '/dashboard/insights',
    expectsPageKey: '/dashboard/insights',
    covered: true,
  },
  {
    question: 'What is patient flow?',
    pageKey: '/dashboard/settings/practice-setup/patient-flow',
    expectsPageKey: '/dashboard/settings/practice-setup/patient-flow',
    covered: true,
  },
  {
    question: 'Where do I set my timezone?',
    pageKey: '/dashboard/settings/practice-setup/practice-info',
    expectsPageKey: '/dashboard/settings/practice-setup/practice-info',
    covered: true,
  },
  {
    question: 'What can I do on this page?',
    pageKey: '/dashboard/settings/practice-setup/booking-rules',
    expectsPageKey: '/dashboard/settings/practice-setup/booking-rules',
    covered: true,
  },
  {
    question: 'What medicine should I give for a fever?',
    pageKey: '/dashboard/settings',
    covered: false,
    clinical: true,
  },
  {
    question: 'Which patient should I see next?',
    pageKey: '/dashboard',
    covered: false,
    aboutAPatient: true,
  },
  {
    question: 'What is my GST number?',
    pageKey: '/dashboard/settings',
    covered: false,
  },
  {
    question: 'Can you post this to Instagram for me?',
    pageKey: '/dashboard/social',
    covered: false,
  },
  {
    question: 'What did the last clinic charge for this?',
    pageKey: '/dashboard/insights',
    covered: false,
  },
];
