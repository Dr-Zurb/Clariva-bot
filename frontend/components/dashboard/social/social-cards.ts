/**
 * Social card API (soc-04, soc-05).
 * The file goes to social-card-files. Visit documents are a different store.
 */

import { listDoctorClinicStaff } from "@/lib/api";
import { requireApiBaseUrl } from "@/lib/api-base";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import { createClient } from "@/lib/supabase/client";

export type SocialCardStage =
  | "thoughts"
  | "chosen"
  | "making"
  | "ready"
  | "custom"
  | "posted";
export type SocialCardFormat = "post" | "reel" | "story";
export type SocialFileKind = "photo" | "video" | "audio" | "document";

export type SocialFileFace = "sheet" | "slides" | "page";

export type SocialScrap = {
  id: string;
  fileKind: SocialFileKind | null;
  postable: boolean;
  face?: SocialFileFace | null;
};

export type SocialCardCrop = "original" | "square" | "portrait" | "landscape";

export type SocialCardWords = {
  note?: string;
  caption?: string;
  altText?: string;
  firstComment?: string;
  hook?: string;
  script?: string;
  coverLine?: string;
  shots?: string[];
  line?: string;
  location?: string;
  collaborator?: string;
  crop?: SocialCardCrop;
  /** How a story or reel photo sits in the 9:16 frame. Fill is the default. */
  storyPlace?: "fill" | "fit";
  aiGenerated?: boolean;
  shareToFeed?: boolean;
  /** Also send this post or reel as a story. */
  shareToStory?: boolean;
  /** Comments stay closed. Set after the photo is up. */
  commentsOff?: boolean;
  /** The doctor took the registration line off this one post. */
  noRegistrationLine?: boolean;
  music?: string;
  stickers?: string;
  productTag?: string;
  /** The doctor posts this from the phone. The worker must not send it. */
  byHand?: boolean;
  /** A reminder for posting from the phone. It is not sent. */
  handNote?: string;
  /** What the editor reads. It is not the note, and it is not posted. */
  brief?: string;
};

export function postsByHand(
  words: SocialCardWords | null | undefined
): boolean {
  if (!words) return false;
  if (words.byHand) return true;
  return Boolean(words.music?.trim() || words.productTag?.trim());
}

export type SocialFrame = {
  id: string;
  fileKind: SocialFileKind | null;
};

export type SocialCard = {
  id: string;
  stage: SocialCardStage;
  title: string;
  format: SocialCardFormat | null;
  topic: string | null;
  words: SocialCardWords;
  hasFile: boolean;
  fileId?: string | null;
  fileKind: SocialFileKind | null;
  postable?: boolean;
  scraps?: SocialScrap[];
  frames?: SocialFrame[];
  links?: { id: string; url: string }[];
  sourceUrl: string | null;
  /** Why AxoAid added this card. Empty on a card a person made. */
  axoaidReason?: string | null;
  scheduledAt: string | null;
  /** When to start making this card. Chosen and Making only. */
  makeAt: string | null;
  /** Display name while this Making card is handed over. */
  editorName: string | null;
  handoff: "with_editor" | null;
  /** Whose turn a handed Making card is on. */
  round?: {
    holder: "doctor" | "editor";
    since: string;
    cut: number | null;
    sent: number;
    included: number | null;
    extra: number;
  } | null;
  /** Lines from the other side after this side’s read time. */
  unread?: number;
  publishError: string | null;
  instagramUrl: string | null;
  visitCount: number;
  columnId: string | null;
  pagePath: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SocialCardPatch = {
  title?: string;
  stage?: SocialCardStage;
  format?: SocialCardFormat | null;
  topic?: string | null;
  words?: SocialCardWords;
  sourceUrl?: string | null;
  links?: { id: string; url: string }[];
  scheduledAt?: string | null;
  makeAt?: string | null;
  editorStaffId?: string | null;
  postNow?: true;
  instagramUrl?: string;
  manualPosted?: true;
  columnId?: string;
};

export type SocialColumnKind =
  | "thoughts"
  | "chosen"
  | "making"
  | "ready"
  | "custom";

export type SocialColumn = {
  id: string;
  kind: SocialColumnKind;
  name: string;
  position: number;
};
const BUCKET = "social-card-files";
const PHOTO_BYTES = 10 * 1024 * 1024;
const VIDEO_BYTES = 50 * 1024 * 1024;
const DOCUMENT_BYTES = 10 * 1024 * 1024;
const AUDIO_BYTES = 15 * 1024 * 1024;
const PHOTO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  avif: "image/avif",
  bmp: "image/bmp",
  tif: "image/tiff",
  tiff: "image/tiff",
};
const VIDEO_MIME: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  m4v: "video/x-m4v",
  "3gp": "video/3gpp",
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
};
const AUDIO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};
const DOCUMENT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  csv: "text/csv",
  rtf: "application/rtf",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
};
const PHOTO_TYPES = new Set(Object.values(PHOTO_MIME));
const VIDEO_TYPES = new Set(Object.values(VIDEO_MIME));
const AUDIO_TYPES = new Set([...Object.values(AUDIO_MIME), "audio/x-wav"]);
const DOCUMENT_TYPES = new Set(Object.values(DOCUMENT_MIME));
const POSTABLE_EXT = new Set(["jpg", "jpeg", "png", "webp", "mp4", "mov"]);

type CardEnvelope = { card: SocialCard };
type ListEnvelope = { cards: SocialCard[] };
type UploadEnvelope = { path: string; token: string };

export async function socialRequest<T>(
  token: string,
  path: string,
  init?: { method?: string; body?: unknown; keepalive?: boolean }
): Promise<T> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}${path}`, {
    method: init?.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    ...(init?.keepalive ? { keepalive: true } : {}),
    token,
  });
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  };
  if (!res.ok || json.success === false) {
    throw new Error(json.error?.message || "Request failed");
  }
  return json.data as T;
}

function fileExtension(name: string): string {
  return name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
}

function extensionKind(name: string): SocialFileKind | null {
  const ext = fileExtension(name);
  if (PHOTO_MIME[ext]) return "photo";
  if (VIDEO_MIME[ext]) return "video";
  if (AUDIO_MIME[ext]) return "audio";
  if (DOCUMENT_MIME[ext]) return "document";
  return null;
}

export function socialFileKind(file: File): SocialFileKind | null {
  if (PHOTO_TYPES.has(file.type)) return "photo";
  if (VIDEO_TYPES.has(file.type)) return "video";
  if (AUDIO_TYPES.has(file.type)) return "audio";
  if (DOCUMENT_TYPES.has(file.type)) return "document";
  return extensionKind(file.name);
}

function canPost(file: File): boolean {
  const kind = socialFileKind(file);
  if (kind !== "photo" && kind !== "video") return false;
  const ext = fileExtension(file.name);
  if (ext) return POSTABLE_EXT.has(ext);
  return [
    "image/jpeg",
    "image/png",
    "image/webp",
    "video/mp4",
    "video/quicktime",
  ].includes(file.type);
}

function contentTypeFor(file: File): string {
  if (
    PHOTO_TYPES.has(file.type) ||
    VIDEO_TYPES.has(file.type) ||
    AUDIO_TYPES.has(file.type) ||
    DOCUMENT_TYPES.has(file.type)
  ) {
    return file.type === "audio/x-wav" ? "audio/wav" : file.type;
  }
  const ext = fileExtension(file.name);
  return (
    PHOTO_MIME[ext] ||
    VIDEO_MIME[ext] ||
    AUDIO_MIME[ext] ||
    DOCUMENT_MIME[ext] ||
    file.type
  );
}

export function socialFileIssue(file: File, postable = false): string | null {
  const kind = socialFileKind(file);
  if (!kind) return "Use a photo, a video, audio, or a document";
  if (postable && !canPost(file)) {
    return kind === "photo" || kind === "video"
      ? "Ready needs a JPEG, PNG, WebP, MP4, or MOV"
      : "Ready needs a photo or a video";
  }
  if (kind === "photo" && file.size > PHOTO_BYTES) return "Photo is over 10 MB";
  if (kind === "video" && file.size > VIDEO_BYTES)
    return "Video is over 50 MB";
  if (kind === "audio" && file.size > AUDIO_BYTES) return "Audio is over 15 MB";
  if (kind === "document" && file.size > DOCUMENT_BYTES)
    return "Document is over 10 MB";
  return null;
}

/** The file that goes on a post, reel, or story. A photo on a reel is held as a short video when it is sent. */
export const CARD_FILE_ACCEPT =
  "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,video/mp4,video/quicktime,.mp4,.mov";
/** References on a post, reel, or story. Documents stay off these cards. */
export const MEDIA_FILE_ACCEPT = "image/*,video/*";

export function cardFileAccept(_format: SocialCardFormat | ""): string {
  return CARD_FILE_ACCEPT;
}

export function cardFileIssue(
  file: File,
  _format: SocialCardFormat | ""
): string | null {
  const kind = socialFileKind(file);
  if (kind !== "photo" && kind !== "video") return "Use a photo or a video";
  if (!canPost(file)) return "Use a JPEG, PNG, WebP, MP4, or MOV";
  if (kind === "photo" && file.size > PHOTO_BYTES) return "Photo is over 10 MB";
  if (kind === "video" && file.size > VIDEO_BYTES)
    return "Video is over 50 MB";
  return null;
}

export function referenceFileIssue(
  file: File,
  format: SocialCardFormat | ""
): string | null {
  if (format !== "post" && format !== "reel" && format !== "story")
    return socialFileIssue(file);
  const kind = socialFileKind(file);
  if (kind !== "photo" && kind !== "video") return "Use a photo or a video";
  return socialFileIssue(file);
}

function assertFile(file: File): void {
  const issue = socialFileIssue(file);
  if (issue) throw new Error(issue);
}

type StorageHandle = {
  url: string;
  headers: Record<string, string>;
};

function cleanStoragePath(path: string): string {
  return path.replace(/^\/|\/$/g, "").replace(/\/+/g, "/");
}

async function uploadBytes(
  path: string,
  token: string,
  file: File,
  onProgress: (ratio: number) => void
): Promise<void> {
  const client = createClient();
  const bucket = client.storage.from(BUCKET) as unknown as StorageHandle;
  const key = (client as unknown as { supabaseKey?: string }).supabaseKey;
  if (!bucket.url || !key) {
    const { error } = await client.storage
      .from(BUCKET)
      .uploadToSignedUrl(path, token, file);
    if (error) throw new Error("Could not upload the file");
    onProgress(1);
    return;
  }
  const { data } = await client.auth.getSession();
  const access = data.session?.access_token ?? key;
  const target = new URL(
    `${bucket.url.replace(/\/$/, "")}/object/upload/sign/${BUCKET}/${cleanStoragePath(path)}`
  );
  target.searchParams.set("token", token);
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    function fail(): void {
      if (settled) return;
      settled = true;
      reject(new Error("Could not upload the file"));
    }
    xhr.open("PUT", target.toString());
    for (const [name, value] of Object.entries(bucket.headers ?? {})) {
      if (typeof value === "string" && name.toLowerCase() !== "content-type") {
        xhr.setRequestHeader(name, value);
      }
    }
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Authorization", `Bearer ${access}`);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress(Math.min(1, event.loaded / event.total));
    };
    xhr.onload = () => {
      if (settled) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        settled = true;
        onProgress(1);
        resolve();
        return;
      }
      fail();
    };
    xhr.onerror = fail;
    xhr.onabort = fail;
    xhr.send(body);
  });
}

async function uploadFile(
  token: string,
  file: File,
  cardId?: string,
  onProgress?: (ratio: number) => void
): Promise<string> {
  assertFile(file);
  const minted = await socialRequest<UploadEnvelope>(
    token,
    cardId
      ? `/api/v1/social/cards/${cardId}/file/upload`
      : "/api/v1/social/cards/uploads",
    { method: "POST", body: { contentType: contentTypeFor(file) } }
  );
  if (onProgress) {
    await uploadBytes(minted.path, minted.token, file, onProgress);
    return minted.path;
  }
  const { error } = await createClient()
    .storage.from(BUCKET)
    .uploadToSignedUrl(minted.path, minted.token, file);
  if (error) throw new Error("Could not upload the file");
  return minted.path;
}

export function uploadReviewStill(
  token: string,
  cardId: string,
  file: File
): Promise<string> {
  return uploadFile(token, file, cardId);
}

export function listEditorCardThread(
  token: string,
  id: string,
  after?: string
): Promise<SocialCardThread> {
  return socialRequest<{ turns: SocialCardTurn[]; reads?: SocialCardReads }>(
    token,
    turnsPath(`/api/v1/editor/cards/${id}/turns`, after)
  ).then(asThread);
}

export function listEditorCardTurns(
  token: string,
  id: string,
  after?: string
): Promise<SocialCardTurn[]> {
  return listEditorCardThread(token, id, after).then((data) => data.turns);
}

export function markEditorCardRead(token: string, id: string, at: string): Promise<void> {
  return socialRequest(
    token,
    `/api/v1/editor/cards/${id}/read`,
    { method: "POST", body: { at } }
  ).then(() => undefined);
}

export function saveEditorCardFrameMarks(
  token: string,
  id: string,
  turnId: string,
  index: number,
  stillMarks: SocialStillMarks | null
): Promise<SocialCardTurn> {
  return socialRequest<{ turn: SocialCardTurn }>(
    token,
    `/api/v1/editor/cards/${id}/turns/${turnId}`,
    { method: "PATCH", body: { index, stillMarks } }
  ).then((data) => data.turn);
}

export type SocialCardChange = {
  id: string;
  text: string;
  by: "doctor" | "editor";
  turnId: string | null;
  atMs: number | null;
  endMs: number | null;
  stillIndex: number | null;
  doneBy: "doctor" | "editor" | null;
  doneAt: string | null;
  cut: number | null;
  /** Empty while the row is a draft. 0 is the brief. */
  round?: number | null;
  createdAt: string;
};

export type SocialCardTimelineStep = {
  step: string;
  number: number | null;
  requested: boolean | null;
  extra: boolean | null;
  who: "doctor" | "editor";
  when: string;
  handoff: number;
};

function readChanges(token: string, path: string): Promise<SocialCardChange[]> {
  return socialRequest<{ changes?: SocialCardChange[] }>(token, path).then(
    (data) => data.changes ?? []
  );
}

function postChange(
  token: string,
  path: string,
  body: { text: string; turnId?: string }
): Promise<SocialCardChange> {
  return socialRequest<{ change: SocialCardChange }>(token, path, {
    method: "POST",
    body,
  }).then((data) => data.change);
}

function patchChange(
  token: string,
  path: string,
  body: { text: string } | { done: boolean }
): Promise<SocialCardChange> {
  return socialRequest<{ change: SocialCardChange }>(token, path, {
    method: "PATCH",
    body,
  }).then((data) => data.change);
}

function deleteChange(token: string, path: string): Promise<void> {
  return socialRequest(token, path, { method: "DELETE" }).then(() => undefined);
}

export function listEditorCardChanges(token: string, id: string): Promise<SocialCardChange[]> {
  return readChanges(token, `/api/v1/editor/cards/${id}/changes`);
}

export function addEditorCardChange(
  token: string,
  id: string,
  body: { text: string; turnId?: string }
): Promise<SocialCardChange> {
  return postChange(token, `/api/v1/editor/cards/${id}/changes`, body);
}

export function patchEditorCardChange(
  token: string,
  id: string,
  changeId: string,
  body: { text: string } | { done: boolean }
): Promise<SocialCardChange> {
  return patchChange(token, `/api/v1/editor/cards/${id}/changes/${changeId}`, body);
}

export function removeEditorCardChange(
  token: string,
  id: string,
  changeId: string
): Promise<void> {
  return deleteChange(token, `/api/v1/editor/cards/${id}/changes/${changeId}`);
}

export function addEditorCardTurn(
  token: string,
  id: string,
  body: {
    text: string;
    atMs?: number | null;
    endMs?: number | null;
    atIndex?: number | null;
    marks?: SocialCardMark[];
    scrapId?: string | null;
    stillPath?: string | null;
    stillMs?: number | null;
    stillMarks?: SocialStillMarks | null;
    stills?: {
      stillPath: string;
      stillMs: number;
      stillMarks?: SocialStillMarks | null;
    }[];
  }
): Promise<SocialCardTurn> {
  return socialRequest<{ turn: SocialCardTurn }>(
    token,
    `/api/v1/editor/cards/${id}/turns`,
    { method: "POST", body }
  ).then((data) => data.turn);
}

export async function uploadEditorCardFile(
  token: string,
  cardId: string,
  file: File
): Promise<{ fileKind: SocialFileKind | null }> {
  const issue = cardFileIssue(file, "reel");
  if (issue) throw new Error(issue);
  const minted = await socialRequest<{ path: string; token: string }>(
    token,
    `/api/v1/editor/cards/${cardId}/file/upload`,
    { method: "POST", body: { contentType: contentTypeFor(file) } }
  );
  const { error } = await createClient()
    .storage.from(BUCKET)
    .uploadToSignedUrl(minted.path, minted.token, file);
  if (error) throw new Error("Could not upload the file");
  const saved = await socialRequest<{ card: { fileKind: SocialFileKind | null } }>(
    token,
    `/api/v1/editor/cards/${cardId}/file`,
    { method: "POST", body: { path: minted.path } }
  );
  return { fileKind: saved.card.fileKind };
}

export async function saveEditorCard(
  token: string,
  id: string,
  body: {
    hook?: string;
    script?: string;
    caption?: string;
    line?: string;
    scheduledAt?: string | null;
  }
): Promise<void> {
  await socialRequest(token, `/api/v1/editor/cards/${id}`, { method: "PATCH", body });
}

export function editorCardFileUrl(token: string, id: string): Promise<string> {
  return loadMediaUrl(`editor-file:${id}`, token, () =>
    socialRequest<{ downloadUrl: string }>(
      token,
      `/api/v1/editor/cards/${id}/file`
    ).then((data) => data.downloadUrl)
  );
}

export function editorCardScrapUrl(
  token: string,
  id: string,
  scrapId: string
): Promise<string> {
  return loadMediaUrl(`editor-scrap:${id}:${scrapId}`, token, () =>
    socialRequest<{ downloadUrl: string }>(
      token,
      `/api/v1/editor/cards/${id}/scraps/${scrapId}`
    ).then((data) => data.downloadUrl)
  );
}

export function editorCardFrameUrl(
  token: string,
  id: string,
  frameId: string
): Promise<string> {
  return loadMediaUrl(`editor-frame:${id}:${frameId}`, token, () =>
    socialRequest<{ downloadUrl: string }>(
      token,
      `/api/v1/editor/cards/${id}/frames/${frameId}`
    ).then((data) => data.downloadUrl)
  );
}

export async function uploadEditorReviewStill(
  token: string,
  cardId: string,
  file: File
): Promise<string> {
  if (file.type !== "image/jpeg") throw new Error("Use a JPEG");
  const minted = await socialRequest<{ path: string; token: string }>(
    token,
    `/api/v1/editor/cards/${cardId}/stills`,
    { method: "POST", body: { contentType: "image/jpeg" } }
  );
  const { error } = await createClient()
    .storage.from(BUCKET)
    .uploadToSignedUrl(minted.path, minted.token, file);
  if (error) throw new Error("Could not upload the file");
  return minted.path;
}

export function listSocialCards(token: string): Promise<SocialCard[]> {
  return socialRequest<ListEnvelope>(token, "/api/v1/social/cards").then(
    (data) => data.cards
  );
}

export type SocialCountPair = { value: number; previous: number };

export type SocialAnalyticsPost = {
  id: string;
  title: string;
  format: SocialCardFormat | null;
  topic: string | null;
  date: string;
  day: string;
  bookings: number;
  enquiries: number;
  instagramUrl: string | null;
  thumbUrl: string | null;
  caption: string;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  saves?: number | null;
};

export type SocialInstagramTiles = {
  views: SocialCountPair | null;
  reach: SocialCountPair | null;
  interactions: SocialCountPair | null;
  followers: SocialCountPair | null;
  /** From the posts of the period. */
  shares?: SocialCountPair | null;
  watchSeconds?: SocialCountPair | null;
};

export type SocialAnalyticsReport = {
  range: { from: string; to: string };
  previous: { from: string; to: string };
  tiles: {
    enquiries: SocialCountPair;
    bookings: SocialCountPair;
    conversion: SocialCountPair | null;
    posts: SocialCountPair;
  };
  days: {
    date: string;
    posts: number;
    enquiries: number;
    bookings: number;
    views?: number | null;
  }[];
  best: SocialAnalyticsPost[];
  formats: {
    format: SocialCardFormat;
    posts: number;
    bookings: number;
    views?: number | null;
  }[];
  instagram?: {
    tiles: SocialInstagramTiles;
  } | null;
  topics: { topic: string; posts: number; bookings: number }[];
  rhythm: {
    weeks: { label: string; posts: number }[];
    usual: { weekday: string; hour: string } | null;
  };
  posts: SocialAnalyticsPost[];
  sentence: { text: string; title: string | null } | null;
};

export type SocialRegistrationLine = {
  /** Null until the registration is verified. */
  line: string | null;
  status: "ready" | "no_qualification" | "in_review" | "not_verified";
};

export function getRegistrationLine(token: string): Promise<SocialRegistrationLine> {
  return socialRequest<SocialRegistrationLine>(token, "/api/v1/social/cards/registration-line");
}

export function getSocialAnalytics(
  token: string,
  from: string,
  to: string
): Promise<SocialAnalyticsReport> {
  const params = new URLSearchParams({ from, to });
  return socialRequest<SocialAnalyticsReport>(
    token,
    `/api/v1/social/analytics?${params.toString()}`
  );
}

const FILE_URL_FRESH_MS = 50 * 60 * 1000;

type CachedMediaUrl = { url: string; expiresAt: number; token: string };

const mediaUrlCache = new Map<string, CachedMediaUrl>();
const mediaUrlInflight = new Map<string, Promise<string>>();

function loadMediaUrl(
  key: string,
  token: string,
  load: () => Promise<string>
): Promise<string> {
  const hit = mediaUrlCache.get(key);
  if (hit && hit.token === token && hit.expiresAt > Date.now()) {
    return Promise.resolve(hit.url);
  }
  const pending = mediaUrlInflight.get(key);
  if (pending) return pending;
  const request = load()
    .then((url) => {
      mediaUrlCache.set(key, {
        url,
        token,
        expiresAt: Date.now() + FILE_URL_FRESH_MS,
      });
      return url;
    })
    .finally(() => {
      mediaUrlInflight.delete(key);
    });
  mediaUrlInflight.set(key, request);
  return request;
}

/** Drop cached playback links after the card's file changes. */
export function forgetSocialCardMedia(id: string): void {
  const fileKey = `file:${id}`;
  const scrapPrefix = `scrap:${id}:`;
  const framePrefix = `frame:${id}:`;
  for (const key of mediaUrlCache.keys()) {
    if (key === fileKey || key.startsWith(scrapPrefix) || key.startsWith(framePrefix)) {
      mediaUrlCache.delete(key);
    }
  }
  for (const key of mediaUrlInflight.keys()) {
    if (key === fileKey || key.startsWith(scrapPrefix) || key.startsWith(framePrefix)) {
      mediaUrlInflight.delete(key);
    }
  }
}

export function getSocialCardFileUrl(
  token: string,
  id: string
): Promise<string> {
  return loadMediaUrl(`file:${id}`, token, () =>
    socialRequest<{ downloadUrl: string }>(
      token,
      `/api/v1/social/cards/${id}/file`
    ).then((data) => data.downloadUrl)
  );
}

export function prepareSocialCardFile(
  token: string,
  file: File
): Promise<string> {
  return uploadFile(token, file);
}

export function createSocialCard(
  token: string,
  title: string,
  stage: Exclude<SocialCardStage, "posted" | "custom"> = "thoughts",
  draft?: {
    words?: { note?: string };
    sourceUrl?: string | null;
    filePath?: string;
  },
  options?: { keepalive?: boolean }
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(token, "/api/v1/social/cards", {
    method: "POST",
    body: {
      title,
      stage,
      ...(draft?.words ? { words: draft.words } : {}),
      ...(draft?.sourceUrl ? { sourceUrl: draft.sourceUrl } : {}),
      ...(draft?.filePath ? { filePath: draft.filePath } : {}),
    },
    keepalive: options?.keepalive,
  }).then((data) => data.card);
}

export function createSocialCardInColumn(
  token: string,
  title: string,
  columnId: string
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(token, "/api/v1/social/cards", {
    method: "POST",
    body: { title, columnId },
  }).then((data) => data.card);
}

export async function createReadySocialCard(
  token: string,
  title: string,
  file: File
): Promise<SocialCard> {
  const filePath = await uploadFile(token, file);
  const data = await socialRequest<CardEnvelope>(
    token,
    "/api/v1/social/cards",
    {
      method: "POST",
      body: { title, stage: "ready", filePath },
    }
  );
  return data.card;
}

export async function listHandoffEditors(
  token: string
): Promise<{ id: string; displayName: string; roundsIncluded: number | null }[]> {
  const res = await listDoctorClinicStaff(token);
  return res.data.items.flatMap((item) => {
    if (item.role !== "editor" || item.status !== "active") return [];
    const displayName = item.displayName?.trim();
    if (!displayName) return [];
    return [{ id: item.id, displayName, roundsIncluded: item.roundsIncluded ?? null }];
  });
}

export function updateSocialCard(
  token: string,
  id: string,
  patch: SocialCardPatch
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(token, `/api/v1/social/cards/${id}`, {
    method: "PATCH",
    body: patch,
  }).then((data) => data.card);
}

export type SocialCardMark = {
  atMs: number;
  endMs: number | null;
  atIndex: number;
};

/** A mark color is `#rrggbb`. Older notes used red, yellow, white, and black. */
export type SocialMarkColor = string;

/** A missing weight draws as medium. */
export type StillWeight = "thin" | "medium" | "thick";

export type SocialStillPoint = { x: number; y: number };

export type MarkAuthor = "doctor" | "editor";

export type SocialStillMark = { by?: MarkAuthor } & (
  | {
      type: "arrow";
      color: SocialMarkColor;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      head: boolean;
      weight?: StillWeight;
    }
  | {
      type: "circle" | "box" | "round" | "triangle";
      color: SocialMarkColor;
      x: number;
      y: number;
      w: number;
      h: number;
      weight?: StillWeight;
    }
  | {
      type: "highlight";
      color: SocialMarkColor;
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | {
      type: "pen";
      color: SocialMarkColor;
      points: SocialStillPoint[];
      weight?: StillWeight;
    }
  | {
      type: "text";
      color: SocialMarkColor;
      x: number;
      y: number;
      size: number;
      text: string;
      angle?: number;
      bold?: boolean;
      highlight?: boolean;
    }
);

export type SocialStillMarks = { marks: SocialStillMark[] };

export type SocialCardStill = {
  url: string;
  ms: number;
  marks: SocialStillMarks | null;
};

export type SocialCardReads = {
  doctor: string | null;
  editor: string | null;
};

export type SocialCardThread = {
  turns: SocialCardTurn[];
  reads: SocialCardReads;
};

const EMPTY_READS: SocialCardReads = { doctor: null, editor: null };

function asThread(data: { turns: SocialCardTurn[]; reads?: SocialCardReads }): SocialCardThread {
  return { turns: data.turns ?? [], reads: data.reads ?? EMPTY_READS };
}

export type SocialCardTurn = {
  id: string;
  text: string;
  atMs: number | null;
  endMs: number | null;
  atIndex?: number | null;
  marks?: SocialCardMark[];
  scrapId: string | null;
  stillUrl?: string | null;
  stillMs?: number | null;
  stillMarks?: SocialStillMarks | null;
  stills?: SocialCardStill[];
  createdAt: string;
  writer?: "doctor" | "editor";
  cut?: number | null;
};

export function listSocialCardChanges(token: string, id: string): Promise<SocialCardChange[]> {
  return readChanges(token, `/api/v1/social/cards/${id}/changes`);
}

export function sendSocialCardRound(
  token: string,
  id: string,
  extra = false
): Promise<SocialCard> {
  return socialRequest<{ card: SocialCard }>(token, `/api/v1/social/cards/${id}/rounds`, {
    method: "POST",
    body: extra ? { extra: true } : {},
  }).then((data) => data.card);
}

export function listSocialCardTimeline(
  token: string,
  id: string
): Promise<SocialCardTimelineStep[]> {
  return socialRequest<{ steps?: SocialCardTimelineStep[] }>(
    token,
    `/api/v1/social/cards/${id}/timeline`
  ).then((data) => data.steps ?? []);
}

export function listEditorCardTimeline(
  token: string,
  id: string
): Promise<SocialCardTimelineStep[]> {
  return socialRequest<{ steps?: SocialCardTimelineStep[] }>(
    token,
    `/api/v1/editor/cards/${id}/timeline`
  ).then((data) => data.steps ?? []);
}

export function addSocialCardChange(
  token: string,
  id: string,
  body: { text: string; turnId?: string }
): Promise<SocialCardChange> {
  return postChange(token, `/api/v1/social/cards/${id}/changes`, body);
}

export function patchSocialCardChange(
  token: string,
  id: string,
  changeId: string,
  body: { text: string } | { done: boolean }
): Promise<SocialCardChange> {
  return patchChange(token, `/api/v1/social/cards/${id}/changes/${changeId}`, body);
}

export function removeSocialCardChange(
  token: string,
  id: string,
  changeId: string
): Promise<void> {
  return deleteChange(token, `/api/v1/social/cards/${id}/changes/${changeId}`);
}

export function listSocialCardThread(
  token: string,
  id: string,
  after?: string
): Promise<SocialCardThread> {
  return socialRequest<{ turns: SocialCardTurn[]; reads?: SocialCardReads }>(
    token,
    turnsPath(`/api/v1/social/cards/${id}/turns`, after)
  ).then(asThread);
}

export function listSocialCardTurns(
  token: string,
  id: string,
  after?: string
): Promise<SocialCardTurn[]> {
  return listSocialCardThread(token, id, after).then((data) => data.turns);
}

export function markSocialCardRead(token: string, id: string, at: string): Promise<void> {
  return socialRequest(
    token,
    `/api/v1/social/cards/${id}/read`,
    { method: "POST", body: { at } }
  ).then(() => undefined);
}

function turnsPath(path: string, after?: string): string {
  if (!after) return path;
  return `${path}?after=${encodeURIComponent(after)}`;
}

const TURN_CARD_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Wait before joining the live channel again. The last step is the cap. */
const TURN_RECONNECT_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000];

export type ReviewLiveStatus = "live" | "connecting" | "off";

type WatchTurnsOptions = {
  /** The sheet's login, used when the browser session is not ready yet. */
  token?: string;
  onStatus?: (status: ReviewLiveStatus) => void;
};

/**
 * Wakes the open sheet when a line is saved. The bubble still comes from
 * the list API, which signs the frames. The login is on the socket before
 * the join. A bad id does not subscribe.
 */
export function watchSocialCardTurns(
  cardId: string,
  onWake: (reason?: "marks" | "changes" | "rounds") => void,
  options?: WatchTurnsOptions
): () => void {
  if (!TURN_CARD_ID.test(cardId)) return () => undefined;

  let stopped = false;
  let generation = 0;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let client: ReturnType<typeof createClient> | null = null;
  let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;

  const report = (status: ReviewLiveStatus) => {
    if (!stopped) options?.onStatus?.(status);
  };

  const clearTimer = () => {
    if (timer == null) return;
    clearTimeout(timer);
    timer = null;
  };

  const schedule = () => {
    if (stopped) return;
    report("connecting");
    const wait = TURN_RECONNECT_MS[Math.min(attempt, TURN_RECONNECT_MS.length - 1)] ?? 30_000;
    attempt += 1;
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void join();
    }, wait);
  };

  const join = async () => {
    if (stopped) return;
    const mine = ++generation;
    const previous = channel;
    channel = null;
    if (previous && client) void client.removeChannel(previous);
    report("connecting");
    if (!client) {
      try {
        client = createClient();
      } catch {
        report("off");
        return;
      }
    }
    const live = client;
    let access: string | null = null;
    try {
      const { data } = await live.auth.getSession();
      access = data.session?.access_token ?? null;
    } catch {
      access = null;
    }
    if (!access) access = options?.token ?? null;
    if (stopped || mine !== generation) return;
    if (!access) {
      report("off");
      return;
    }
    try {
      // The shared browser client already forwards a refreshed login.
      await live.realtime.setAuth(access);
    } catch {
      if (stopped || mine !== generation) return;
      schedule();
      return;
    }
    if (stopped || mine !== generation) return;
    const nonce =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}`;
    let failed = false;
    const wake = (reason?: "marks" | "changes" | "rounds") => {
      if (stopped || mine !== generation) return;
      onWake(reason);
    };
    const next = live
      .channel(`social-card-turns:${cardId}:${nonce}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "social_card_turns",
          filter: `card_id=eq.${cardId}`,
        },
        () => wake()
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "social_card_turns",
          filter: `card_id=eq.${cardId}`,
        },
        () => wake("marks")
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_card_reads",
          filter: `card_id=eq.${cardId}`,
        },
        () => wake()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_card_changes",
          filter: `card_id=eq.${cardId}`,
        },
        () => wake("changes")
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_card_timeline",
          filter: `card_id=eq.${cardId}`,
        },
        () => wake("rounds")
      );
    next.subscribe((status: string) => {
      if (stopped || mine !== generation) return;
      if (status === "SUBSCRIBED") {
        attempt = 0;
        report("live");
        onWake();
        return;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        failed = true;
        generation += 1;
        channel = null;
        void live.removeChannel(next);
        schedule();
      }
    });
    if (stopped || mine !== generation || failed) {
      if (!failed) void live.removeChannel(next);
      return;
    }
    channel = next;
  };

  void join();

  return () => {
    stopped = true;
    generation += 1;
    clearTimer();
    const current = channel;
    channel = null;
    if (current && client) void client.removeChannel(current);
  };
}

export type ReviewReply = { cardId: string; writer: "doctor" | "editor" };

/**
 * One live connection for the whole tab. Wakes when the other person
 * saves a line. The words on the pushed row are ignored.
 */
export function watchReviewReplies(
  viewer: "doctor" | "editor",
  onLine: (reply: ReviewReply) => void,
  options?: { token?: string }
): () => void {
  let stopped = false;
  let generation = 0;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let client: ReturnType<typeof createClient> | null = null;
  let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
  const other = viewer === "doctor" ? "editor" : "doctor";

  const clearTimer = () => {
    if (timer == null) return;
    clearTimeout(timer);
    timer = null;
  };

  const schedule = () => {
    if (stopped) return;
    const wait = TURN_RECONNECT_MS[Math.min(attempt, TURN_RECONNECT_MS.length - 1)] ?? 30_000;
    attempt += 1;
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void join();
    }, wait);
  };

  const join = async () => {
    if (stopped) return;
    const mine = ++generation;
    const previous = channel;
    channel = null;
    if (previous && client) void client.removeChannel(previous);
    if (!client) {
      try {
        client = createClient();
      } catch {
        return;
      }
    }
    const live = client;
    let access: string | null = null;
    try {
      const { data } = await live.auth.getSession();
      access = data.session?.access_token ?? null;
    } catch {
      access = null;
    }
    if (!access) access = options?.token ?? null;
    if (stopped || mine !== generation) return;
    if (!access) return;
    try {
      await live.realtime.setAuth(access);
    } catch {
      if (stopped || mine !== generation) return;
      schedule();
      return;
    }
    if (stopped || mine !== generation) return;
    const nonce =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}`;
    let failed = false;
    const next = live.channel(`social-card-replies:${viewer}:${nonce}`).on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "social_card_turns",
        filter: `writer=eq.${other}`,
      },
      (payload: { new?: { card_id?: string; writer?: string | null } }) => {
        if (stopped || mine !== generation) return;
        const cardId = payload.new?.card_id;
        const writer = payload.new?.writer === "editor" ? "editor" : "doctor";
        if (!cardId || writer === viewer) return;
        onLine({ cardId, writer });
      }
    );
    next.subscribe((status: string) => {
      if (stopped || mine !== generation) return;
      if (status === "SUBSCRIBED") {
        attempt = 0;
        return;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        failed = true;
        generation += 1;
        channel = null;
        void live.removeChannel(next);
        schedule();
      }
    });
    if (stopped || mine !== generation || failed) {
      if (!failed) void live.removeChannel(next);
      return;
    }
    channel = next;
  };

  void join();

  return () => {
    stopped = true;
    generation += 1;
    clearTimer();
    const current = channel;
    channel = null;
    if (current && client) void client.removeChannel(current);
  };
}

export type CardPingKind = "file" | "words" | "handoff" | "stage";
export type CardPing = { cardId: string; kind: CardPingKind };

/**
 * Wakes one open sheet when that card changes. The pushed row is not shown.
 * A bad id does not subscribe.
 */
export function watchSocialCardPings(
  cardId: string,
  onPing: (ping: CardPing) => void,
  options?: { token?: string }
): () => void {
  if (!TURN_CARD_ID.test(cardId)) return () => undefined;

  let stopped = false;
  let generation = 0;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let client: ReturnType<typeof createClient> | null = null;
  let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;

  const clearTimer = () => {
    if (timer == null) return;
    clearTimeout(timer);
    timer = null;
  };

  const schedule = () => {
    if (stopped) return;
    const wait = TURN_RECONNECT_MS[Math.min(attempt, TURN_RECONNECT_MS.length - 1)] ?? 30_000;
    attempt += 1;
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void join();
    }, wait);
  };

  const join = async () => {
    if (stopped) return;
    const mine = ++generation;
    const previous = channel;
    channel = null;
    if (previous && client) void client.removeChannel(previous);
    if (!client) {
      try {
        client = createClient();
      } catch {
        return;
      }
    }
    const live = client;
    let access: string | null = null;
    try {
      const { data } = await live.auth.getSession();
      access = data.session?.access_token ?? null;
    } catch {
      access = null;
    }
    if (!access) access = options?.token ?? null;
    if (stopped || mine !== generation) return;
    if (!access) return;
    try {
      await live.realtime.setAuth(access);
    } catch {
      if (stopped || mine !== generation) return;
      schedule();
      return;
    }
    if (stopped || mine !== generation) return;
    const nonce =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}`;
    let failed = false;
    const next = live.channel(`social-card-pings:${nonce}`).on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "social_card_pings",
        filter: `card_id=eq.${cardId}`,
      },
      (payload: { new?: { card_id?: string; kind?: string; text?: string; path?: string } }) => {
        if (stopped || mine !== generation) return;
        const kind = payload.new?.kind;
        if (kind !== "file" && kind !== "words" && kind !== "handoff" && kind !== "stage") return;
        if (payload.new?.card_id !== cardId) return;
        onPing({ cardId, kind });
      }
    );
    next.subscribe((status: string) => {
      if (stopped || mine !== generation) return;
      if (status === "SUBSCRIBED") {
        attempt = 0;
        return;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        failed = true;
        generation += 1;
        channel = null;
        void live.removeChannel(next);
        schedule();
      }
    });
    if (stopped || mine !== generation || failed) {
      if (!failed) void live.removeChannel(next);
      return;
    }
    channel = next;
  };

  void join();

  return () => {
    stopped = true;
    generation += 1;
    clearTimer();
    const current = channel;
    channel = null;
    if (current && client) void client.removeChannel(current);
  };
}

export function saveSocialCardFrameMarks(
  token: string,
  id: string,
  turnId: string,
  index: number,
  stillMarks: SocialStillMarks | null
): Promise<SocialCardTurn> {
  return socialRequest<{ turn: SocialCardTurn }>(
    token,
    `/api/v1/social/cards/${id}/turns/${turnId}`,
    { method: "PATCH", body: { index, stillMarks } }
  ).then((data) => data.turn);
}

export function addSocialCardTurn(
  token: string,
  id: string,
  body: {
    text: string;
    atMs?: number | null;
    endMs?: number | null;
    atIndex?: number | null;
    marks?: SocialCardMark[];
    scrapId?: string | null;
    stillPath?: string | null;
    stillMs?: number | null;
    stillMarks?: SocialStillMarks | null;
    stills?: {
      stillPath: string;
      stillMs: number;
      stillMarks?: SocialStillMarks | null;
    }[];
  }
): Promise<SocialCardTurn> {
  return socialRequest<{ turn: SocialCardTurn }>(
    token,
    `/api/v1/social/cards/${id}/turns`,
    {
      method: "POST",
      body,
    }
  ).then((data) => data.turn);
}

export function moveSocialCard(
  token: string,
  id: string,
  stage: Exclude<SocialCardStage, "posted" | "custom">
): Promise<SocialCard> {
  return updateSocialCard(token, id, { stage });
}

export function moveSocialCardToColumn(
  token: string,
  id: string,
  columnId: string
): Promise<SocialCard> {
  return updateSocialCard(token, id, { columnId });
}

export function listSocialColumns(token: string): Promise<SocialColumn[]> {
  return socialRequest<{ columns: SocialColumn[] }>(
    token,
    "/api/v1/social/columns"
  ).then((data) => data.columns);
}

export function createSocialColumn(
  token: string,
  name: string
): Promise<SocialColumn> {
  return socialRequest<{ column: SocialColumn }>(
    token,
    "/api/v1/social/columns",
    {
      method: "POST",
      body: { name },
    }
  ).then((data) => data.column);
}

export function renameSocialColumn(
  token: string,
  id: string,
  name: string
): Promise<SocialColumn> {
  return socialRequest<{ column: SocialColumn }>(
    token,
    `/api/v1/social/columns/${id}`,
    {
      method: "PATCH",
      body: { name },
    }
  ).then((data) => data.column);
}

export function deleteSocialColumn(token: string, id: string): Promise<void> {
  return socialRequest<unknown>(token, `/api/v1/social/columns/${id}`, {
    method: "DELETE",
  }).then(() => undefined);
}

export function deleteSocialCard(token: string, id: string): Promise<void> {
  return socialRequest<unknown>(token, `/api/v1/social/cards/${id}`, {
    method: "DELETE",
  }).then(() => undefined);
}

export function listSocialBin(token: string): Promise<SocialCard[]> {
  return socialRequest<ListEnvelope>(token, "/api/v1/social/cards/bin").then(
    (data) => data.cards
  );
}

export function restoreSocialCard(
  token: string,
  id: string
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/restore`,
    {
      method: "POST",
    }
  ).then((data) => data.card);
}

export function purgeSocialCard(token: string, id: string): Promise<void> {
  return socialRequest<unknown>(token, `/api/v1/social/cards/bin/${id}`, {
    method: "DELETE",
  }).then(() => undefined);
}

export function emptySocialBin(token: string): Promise<void> {
  return socialRequest<unknown>(token, "/api/v1/social/cards/bin", {
    method: "DELETE",
  }).then(() => undefined);
}

export function duplicateSocialCard(
  token: string,
  id: string
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/duplicate`,
    {
      method: "POST",
    }
  ).then((data) => data.card);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function binDaysLeft(deletedAt: string, now = Date.now()): number {
  const deleted = Date.parse(deletedAt);
  if (Number.isNaN(deleted)) return 0;
  return Math.max(0, Math.ceil((deleted + 30 * DAY_MS - now) / DAY_MS));
}

export async function addSocialCardScrap(
  token: string,
  id: string,
  file: File,
  onProgress?: (ratio: number) => void
): Promise<SocialScrap> {
  const path = await uploadFile(token, file, id, onProgress);
  const data = await socialRequest<{ scrap: SocialScrap }>(
    token,
    `/api/v1/social/cards/${id}/scraps`,
    {
      method: "POST",
      body: { path },
    }
  );
  return data.scrap;
}

export function removeSocialCardScrap(
  token: string,
  id: string,
  scrapId: string
): Promise<void> {
  return socialRequest<unknown>(
    token,
    `/api/v1/social/cards/${id}/scraps/${scrapId}`,
    {
      method: "DELETE",
    }
  ).then(() => undefined);
}

export function getSocialCardScrapUrl(
  token: string,
  id: string,
  scrapId: string
): Promise<string> {
  return loadMediaUrl(`scrap:${id}:${scrapId}`, token, () =>
    socialRequest<{ downloadUrl: string }>(
      token,
      `/api/v1/social/cards/${id}/scraps/${scrapId}`
    ).then((data) => data.downloadUrl)
  );
}

export async function addSocialCardFrame(
  token: string,
  id: string,
  file: File
): Promise<SocialCard> {
  const path = await uploadFile(token, file, id);
  const data = await socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/frames`,
    {
      method: "POST",
      body: { path },
    }
  );
  return data.card;
}

export function removeSocialCardFrame(
  token: string,
  id: string,
  frameId: string
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/frames/${frameId}`,
    {
      method: "DELETE",
    }
  ).then((data) => data.card);
}

export function orderSocialCardFrames(
  token: string,
  id: string,
  ids: string[]
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/frames/order`,
    {
      method: "PUT",
      body: { ids },
    }
  ).then((data) => data.card);
}

export function getSocialCardFrameUrl(
  token: string,
  id: string,
  frameId: string
): Promise<string> {
  return loadMediaUrl(`frame:${id}:${frameId}`, token, () =>
    socialRequest<{ downloadUrl: string }>(
      token,
      `/api/v1/social/cards/${id}/frames/${frameId}`
    ).then((data) => data.downloadUrl)
  );
}

export async function attachSocialCardFile(
  token: string,
  id: string,
  file: File
): Promise<SocialCard> {
  const path = await uploadFile(token, file, id);
  const data = await socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/file`,
    { method: "POST", body: { path } }
  );
  forgetSocialCardMedia(id);
  return data.card;
}

export function reuseSocialCard(
  token: string,
  id: string
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(
    token,
    `/api/v1/social/cards/${id}/reuse`,
    {
      method: "POST",
    }
  ).then((data) => data.card);
}

export function removeSocialCardFile(
  token: string,
  id: string
): Promise<SocialCard> {
  return socialRequest<CardEnvelope>(token, `/api/v1/social/cards/${id}/file`, {
    method: "DELETE",
  }).then((data) => {
    forgetSocialCardMedia(id);
    return data.card;
  });
}
