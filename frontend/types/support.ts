/** Help requests. The shapes in CONTRACTS.md, Help requests. */

export type SupportKind = "problem" | "question" | "idea" | "complaint" | "person" | "account";

/** Only a problem can be anything but normal. */
export type SupportUrgency = "normal" | "stuck" | "wrong_record" | "other_clinic";

export type SupportStatus = "sent" | "seen" | "done";

export interface SupportMessage {
  id: string;
  fromTeam: boolean;
  text: string;
  createdAt: string;
}

export interface SupportRequest {
  id: string;
  kind: SupportKind;
  urgency: SupportUrgency;
  text: string;
  screen: string;
  hasPhoto: boolean;
  status: SupportStatus;
  unread: boolean;
  createdAt: string;
  messages: SupportMessage[];
}

export interface SupportRequestList {
  requests: SupportRequest[];
  urgentPhone: string | null;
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

/** Never the error's own message: it can hold a patient's details. */
export interface AppCrash {
  screen: string;
  kind: string;
  place: string | null;
  version: string;
}

/** What the Axolem team sees. */
export interface DeskRequest extends Omit<SupportRequest, "unread" | "messages"> {
  practice: string | null;
  fromDesk: boolean;
  device: string;
  version: string;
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
  source: "person" | "crash";
  screen: string | null;
  errorKind: string | null;
  place: string | null;
  version: string | null;
  times: number;
  lastSeenAt: string | null;
  openedAt: string;
  fixed: boolean;
  clinics: number;
  seenOn: { screen: string; device: string; version: string }[];
}

export interface SupportDesk {
  requests: DeskRequest[];
  bugs: DeskBug[];
}
