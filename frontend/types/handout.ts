/** Handout library: a doctor's own patient guides. Mirrors backend/src/types/handout.ts. */

export type HandoutKind = "pdf" | "image" | "video" | "link";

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
  /** Set when YouTube can play it inside this app. */
  youtubeId: string | null;
  version: number;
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

/** Guides and folders picked together. */
export interface HandoutSelection {
  handoutIds: string[];
  folderIds: string[];
}

/** A library guide on one visit. */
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

export interface SharedHandouts {
  clinicName: string | null;
  expiresAt: string;
  handouts: PatientHandout[];
}

/** What YouTube says about a pasted link. Other sites are not asked. */
export interface HandoutLinkInfo {
  linkHost: string;
  youtubeId: string | null;
  title: string | null;
  problem: "not_found" | "private" | null;
}

/** A guide of one visit that can go on paper. */
export interface PrintableHandout {
  handoutId: string;
  title: string;
  /** Null when the file cannot be read, for example a PDF with a password. */
  pages: number | null;
}

/** What the doctor chose in the form: a file from this device, or a link. */
export type HandoutSource = { type: "file"; file: File } | { type: "link"; url: string };
