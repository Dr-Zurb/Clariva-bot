/** Handout library: limits and wording shared by the library, the visit and the patient page. */

import type { HandoutKind } from "@/types/handout";

export const HANDOUT_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
] as const;
export const HANDOUT_MAX_MB = 10;
export const HANDOUT_VIDEO_MAX_MB = 50;
export const HANDOUT_FILES_LINE = `PDF or photo up to ${HANDOUT_MAX_MB} MB, MP4 or MOV video up to ${HANDOUT_VIDEO_MAX_MB} MB.`;
export const HANDOUT_NAME_MAX = 120;
export const PRESCRIPTION_HANDOUTS_MAX = 8;

/** Library files are seen by many patients. */
export const HANDOUT_PRIVACY_NOTE =
  "Library files can go to any patient. Do not add one with a patient's name, photo or report.";

const KIND_LABEL: Record<HandoutKind, string> = {
  pdf: "PDF",
  image: "Photo",
  video: "Video",
  link: "Link",
};

const SITE_NAME: Record<string, string> = {
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "youtube-nocookie.com": "YouTube",
  "instagram.com": "Instagram",
  "facebook.com": "Facebook",
  "fb.watch": "Facebook",
  "vimeo.com": "Vimeo",
};

/** "youtube.com" → "YouTube". A site without a known name keeps its address. */
export function siteName(linkHost: string): string {
  return SITE_NAME[linkHost.replace(/^(www|m|music|player)\./, "")] ?? linkHost;
}

/** "PDF" or "Video on YouTube". */
export function handoutKindLine(handout: { kind: HandoutKind; linkHost: string | null }): string {
  const kind = KIND_LABEL[handout.kind];
  return handout.linkHost ? `${kind} on ${siteName(handout.linkHost)}` : kind;
}

/** Only a file can go on paper, and only one that patients may see. */
export const isPrintableHandout = (handout: {
  kind: HandoutKind;
  hiddenFromPatients: boolean;
}): boolean =>
  !handout.hiddenFromPatients && (handout.kind === "pdf" || handout.kind === "image");

export const isVideoFile = (file: File): boolean => file.type.startsWith("video/");

/** Null when the file can be used. */
export function handoutFileProblem(file: File): string | null {
  if (!(HANDOUT_FILE_TYPES as readonly string[]).includes(file.type)) {
    return "Use a PDF, a photo (JPEG, PNG, WebP), or a video (MP4, MOV).";
  }
  if (isVideoFile(file) && file.size > HANDOUT_VIDEO_MAX_MB * 1024 * 1024) {
    return `The video is over ${HANDOUT_VIDEO_MAX_MB} MB. Put it on YouTube as Unlisted and add its link.`;
  }
  if (!isVideoFile(file) && file.size > HANDOUT_MAX_MB * 1024 * 1024) {
    return `The file is over ${HANDOUT_MAX_MB} MB.`;
  }
  if (file.size === 0) return "The file is empty.";
  return null;
}

/**
 * "Knee_Exercises_Hindi.pdf" → "Knee Exercises Hindi". Hyphens become spaces only
 * in a name written without spaces, so "Rest 3-5 days.pdf" stays as it is.
 */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").trim();
  return base
    .replace(/\s/.test(base) ? /_+/g : /[_-]+/g, " ")
    .trim()
    .slice(0, HANDOUT_NAME_MAX)
    .trim();
}
