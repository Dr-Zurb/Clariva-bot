/** Handout library: a doctor's own patient guides, in folders (migrations 302 and 303). */

export type HandoutKind = 'pdf' | 'image' | 'video' | 'link';

/** What the doctor uploaded or pasted. */
export type HandoutSourceInput =
  | { type: 'file'; filePath: string; fileType: string }
  | { type: 'link'; url: string };

export interface HandoutFolder {
  id: string;
  /** Null at the top level. */
  parentId: string | null;
  name: string;
  /** When it went to the trash. Things thrown away together have the same time. */
  removedAt: string | null;
}

export interface DoctorHandout {
  id: string;
  title: string;
  /** Null at the top level. */
  folderId: string | null;
  kind: HandoutKind;
  /** Site name of a link, e.g. "youtube.com". Null for a file. */
  linkHost: string | null;
  /** Set when the link is a YouTube video, which can be played in the app. */
  youtubeId: string | null;
  version: number;
  /** When the current file or link was added. */
  versionAddedAt: string;
  useCount: number;
  lastUsedAt: string | null;
  /** When it went to the trash. It is then not offered at new visits. */
  removedAt: string | null;
  /** Also hidden from patients who already have it. */
  hiddenFromPatients: boolean;
}

export interface HandoutLibrary {
  folders: HandoutFolder[];
  handouts: DoctorHandout[];
}

/** Guides and folders picked together, to move or throw away. */
export interface HandoutSelection {
  handoutIds: string[];
  folderIds: string[];
}

/** A library guide on one visit, as the doctor sees it. */
export interface PrescriptionHandout {
  handoutId: string;
  title: string;
  kind: HandoutKind;
  linkHost: string | null;
  youtubeId: string | null;
  /** The doctor has put in a newer file since. Patients see the newer one. */
  replacedSince: boolean;
  hiddenFromPatients: boolean;
}

/** A library guide as the patient sees it: always the newest version. */
export interface PatientHandout {
  id: string;
  title: string;
  kind: HandoutKind;
  linkHost: string | null;
  youtubeId: string | null;
  updatedAt: string;
  /** The link itself. Null for a file, which is opened through the server. */
  linkUrl: string | null;
}

/** The QR page. Nothing about the patient belongs here. */
export interface SharedHandouts {
  clinicName: string | null;
  expiresAt: string;
  handouts: PatientHandout[];
}

/** What a pasted link is, before it is saved. */
export interface HandoutLinkInfo {
  linkHost: string;
  youtubeId: string | null;
  /** The video's own name. Null when the site does not give one. */
  title: string | null;
  /** Patients may not be able to open it. Null when nothing looks wrong. */
  problem: 'not_found' | 'private' | null;
}

/** A guide given at a visit that can go on paper. */
export interface PrintableHandout {
  handoutId: string;
  title: string;
  /** Null when the file cannot be printed from the app, e.g. a locked PDF. */
  pages: number | null;
}

/** What the prescription prints next to the QR code. */
export interface HandoutPrint {
  titles: string[];
  url: string;
}
