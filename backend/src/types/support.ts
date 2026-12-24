/** Help requests (migration 309). CONTRACTS.md, Help requests. */

export const SUPPORT_KINDS = [
  'problem',
  'question',
  'idea',
  'complaint',
  'person',
  'account',
] as const;
export type SupportKind = (typeof SUPPORT_KINDS)[number];

/** Only a problem can be anything but normal. */
export const SUPPORT_URGENCIES = ['normal', 'stuck', 'wrong_record', 'other_clinic'] as const;
export type SupportUrgency = (typeof SUPPORT_URGENCIES)[number];

export type SupportStatus = 'sent' | 'seen' | 'done';

export interface SupportMessage {
  id: string;
  fromTeam: boolean;
  text: string;
  createdAt: string;
}

/** What the person who sent it sees. */
export interface SupportRequest {
  id: string;
  kind: SupportKind;
  urgency: SupportUrgency;
  text: string;
  screen: string;
  hasPhoto: boolean;
  status: SupportStatus;
  /** The team wrote something they have not opened yet. */
  unread: boolean;
  createdAt: string;
  messages: SupportMessage[];
}

export interface NewSupportRequest {
  id: string;
  kind: SupportKind;
  urgency: SupportUrgency;
  text: string;
  screen: string;
  device: string;
  version: string;
}

/** Who is asking: the clinic, and the person in it. */
export interface SupportSender {
  doctorId: string;
  userId: string;
  fromDesk: boolean;
}

/** No words from the error itself: they can hold a patient's details. */
export interface AppCrash {
  screen: string;
  /** The error's class, such as TypeError. */
  kind: string;
  /** Where in the app's own files. */
  place: string | null;
  version: string;
}

/** What the Axolem team sees in the list. */
export interface DeskRequest extends Omit<SupportRequest, 'unread' | 'messages'> {
  /** The practice's name, when the clinic has given one. */
  practice: string | null;
  fromDesk: boolean;
  device: string;
  version: string;
  /** When the clinic last wrote. */
  askedAt: string;
  bugId: string | null;
}

export interface DeskRequestDetail extends DeskRequest {
  email: string | null;
  photoUrl: string | null;
  messages: SupportMessage[];
}

export interface DeskBug {
  id: string;
  title: string;
  details: string;
  source: 'person' | 'crash';
  screen: string | null;
  errorKind: string | null;
  place: string | null;
  version: string | null;
  /** How often the app reported it by itself. */
  times: number;
  lastSeenAt: string | null;
  openedAt: string;
  fixed: boolean;
  /** How many clinics reported it. */
  clinics: number;
  /** Where it was reported from. No clinic and no words. */
  seenOn: { screen: string; device: string; version: string }[];
}
