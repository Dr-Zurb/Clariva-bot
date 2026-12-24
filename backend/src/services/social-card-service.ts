/**
 * Social cards (soc-03, soc-05, soc-07, soc-10, soc-11, soc-20). Doctor-owned marketing cards.
 * Logs ids and field names only. Never a title, the words, a file key, a link code, a post URL, or a column name.
 */

import crypto, { randomUUID } from 'crypto';
import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import {
  ConflictError,
  ForbiddenError,
  InternalError,
  NotFoundError,
  ValidationError,
} from '../utils/errors';
import { editorPowersFromStored, type EditorPower } from '../auth/editor-powers';
import { EDITOR_ROLE } from '../auth/staff-roles';
import { findStaffLink } from './clinic-staff-service';
import type { ClinicStaffLink } from '../types/clinic-staff';
import { isPublicSlugShape } from '../utils/public-clinic-slug';
import { getDoctorTimezone } from './doctor-settings-service';
import { toPlayableMp4 } from './playable-video';

export const SOCIAL_CARD_STAGES = [
  'thoughts',
  'chosen',
  'making',
  'ready',
  'custom',
  'posted',
] as const;
export const SOCIAL_CARD_BOARD_STAGES = ['thoughts', 'chosen', 'making', 'ready'] as const;
export const SOCIAL_CARD_FORMATS = ['post', 'reel', 'story'] as const;
export const SOCIAL_CARD_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/bmp',
  'image/tiff',
  'video/webm',
  'video/x-m4v',
  'video/3gpp',
  'video/x-msvideo',
  'video/x-matroska',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/x-wav',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'application/rtf',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.oasis.opendocument.presentation',
] as const;

const CARD_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const CARD_CODE_LENGTH = 10;
const BUCKET = 'social-card-files';
const PHOTO_BYTES = 10 * 1024 * 1024;
/** The Supabase project's own file size limit must be at least this, or it refuses the upload. */
const VIDEO_BYTES = 50 * 1024 * 1024;
const DOCUMENT_BYTES = 10 * 1024 * 1024;
const AUDIO_BYTES = 15 * 1024 * 1024;
/** Playback links stay valid for an hour so a browser can reuse a file it already has. */
const DOWNLOAD_EXPIRY_SEC = 60 * 60;
const RESOURCE = 'social_card';

const FILE_EXT: Record<(typeof SOCIAL_CARD_FILE_TYPES)[number], string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'image/avif': '.avif',
  'image/bmp': '.bmp',
  'image/tiff': '.tif',
  'video/webm': '.webm',
  'video/x-m4v': '.m4v',
  'video/3gpp': '.3gp',
  'video/x-msvideo': '.avi',
  'video/x-matroska': '.mkv',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'application/rtf': '.rtf',
  'application/vnd.oasis.opendocument.text': '.odt',
  'application/vnd.oasis.opendocument.spreadsheet': '.ods',
  'application/vnd.oasis.opendocument.presentation': '.odp',
};

export type SocialFileKind = 'photo' | 'video' | 'audio' | 'document';

export type SocialFileFace = 'sheet' | 'slides' | 'page';

export type SocialScrap = {
  id: string;
  fileKind: SocialFileKind | null;
  postable: boolean;
  face: SocialFileFace | null;
};

export type SocialFrame = {
  id: string;
  fileKind: SocialFileKind | null;
};

export type SocialCardStage = (typeof SOCIAL_CARD_STAGES)[number];
export type SocialCardBoardStage = (typeof SOCIAL_CARD_BOARD_STAGES)[number];
export type SocialCardFormat = (typeof SOCIAL_CARD_FORMATS)[number];
export type SocialCardFileType = (typeof SOCIAL_CARD_FILE_TYPES)[number];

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
  crop?: 'original' | 'square' | 'portrait' | 'landscape';
  /** How a story or reel photo sits in the 9:16 frame. Fill is the default. */
  storyPlace?: 'fill' | 'fit';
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
  byHand?: boolean;
  /** A reminder for posting from the phone. It is not sent. */
  handNote?: string;
  /** What the editor reads. It is not the note, and it is not posted. */
  brief?: string;
};

export function socialCardPostsByHand(words: SocialCardWords | null | undefined): boolean {
  if (!words) return false;
  if (words.byHand) return true;
  return ['music', 'productTag'].some((key) => {
    const value = words[key as keyof SocialCardWords];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

export type SocialCard = {
  id: string;
  stage: SocialCardStage;
  title: string;
  format: SocialCardFormat | null;
  topic: string | null;
  words: SocialCardWords;
  hasFile: boolean;
  fileKind: SocialFileKind | null;
  postable: boolean;
  scraps: SocialScrap[];
  /** Stays with the card file. A reorder does not change it. */
  fileId: string | null;
  frames: SocialFrame[];
  links: { id: string; url: string }[];
  sourceUrl: string | null;
  /** Why AxoAid added this card. Null on a card a person made. */
  axoaidReason: string | null;
  scheduledAt: string | null;
  /** When to start making. Chosen or Making only. Not the publish time. */
  makeAt: string | null;
  /** Display name of the editor this Making card was handed to. Not an email. */
  editorName: string | null;
  /** with_editor while the card is handed over. */
  handoff: 'with_editor' | null;
  /**
   * Whose turn a handed Making card is on. Absent on every other card.
   * Numbers only: no words and no name.
   */
  round?: SocialCardRound | null;
  /**
   * Lines from the other side after this side’s read time.
   * 0 on a card that is not in a review. The list does not carry the words.
   */
  unread?: number;
  publishError: string | null;
  instagramUrl: string | null;
  visitCount: number;
  columnId: string | null;
  linkCode: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SocialCardRound = {
  holder: 'doctor' | 'editor';
  since: string;
  cut: number | null;
  sent: number;
  included: number | null;
  extra: number;
};

export type CreateSocialCardInput = {
  title: string;
  stage?: SocialCardBoardStage;
  format?: SocialCardFormat | null;
  topic?: string | null;
  words?: SocialCardWords;
  filePath?: string;
  sourceUrl?: string | null;
  links?: { id: string; url: string }[];
  columnId?: string;
};

export type UpdateSocialCardInput = {
  title?: string;
  stage?: SocialCardBoardStage;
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

type SocialCardRow = {
  id: string;
  doctor_id: string;
  stage: SocialCardStage;
  title: string;
  format: SocialCardFormat | null;
  topic: string | null;
  words: SocialCardWords;
  file_path: string | null;
  source_url: string | null;
  axoaid_reason?: string | null;
  resource_links?: unknown;
  scheduled_at: string | null;
  make_at?: string | null;
  editor_name?: string | null;
  editor_staff_id?: string | null;
  handoff?: string | null;
  publish_error?: string | null;
  publish_attempt_at?: string | null;
  instagram_url: string | null;
  link_code: string | null;
  visit_count: number;
  column_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

type StorageObject = {
  name: string;
  metadata?: { size?: number } | null;
};

function adminClient(): NonNullable<ReturnType<typeof getSupabaseAdminClient>> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  return admin;
}

function readLinks(row: SocialCardRow): { id: string; url: string }[] {
  if (Array.isArray(row.resource_links)) {
    return row.resource_links.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const rowItem = item as { id?: unknown; url?: unknown };
      if (typeof rowItem.id !== 'string' || typeof rowItem.url !== 'string') return [];
      return [{ id: rowItem.id, url: rowItem.url }];
    });
  }
  return row.source_url ? [{ id: row.source_url, url: row.source_url }] : [];
}

function cleanLinks(value: { id: string; url: string }[]): { id: string; url: string }[] {
  return value.map((item) => {
    const url = cleanSourceUrl(item.url);
    if (!url) throw new ValidationError('Use a link');
    return { id: item.id, url };
  });
}

function hostWithPort(value: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (!scheme || /^https?:\/\//i.test(value)) return false;
  const name = scheme[1];
  const rest = value.slice(scheme[0].length);
  return name.includes('.') || /^\d/.test(rest);
}

function missingSourceUrlColumn(error: { code?: string; message?: string }): boolean {
  return error.code === 'PGRST204' && (error.message ?? '').includes('source_url');
}

function withoutSourceUrl<T extends Record<string, unknown>>(row: T): Omit<T, 'source_url'> {
  const { source_url, ...rest } = row;
  void source_url;
  return rest;
}

function cleanSourceUrl(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/\s/.test(trimmed)) throw new ValidationError('Use a link');
  if (
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed) &&
    !/^https?:\/\//i.test(trimmed) &&
    !hostWithPort(trimmed)
  ) {
    throw new ValidationError('Use a link');
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new ValidationError('Use a link');
  }
  const host = url.hostname;
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new ValidationError('Use a link');
  if (!host || (host !== 'localhost' && !host.includes('.')))
    throw new ValidationError('Use a link');
  return url.toString();
}

const FRAME_STORE = 'frameStore';
const FILE_ID = 'fileId';
const FRAME_CAP = 10;

type StoredFrame = { id: string; path: string };

function readFileId(words: SocialCardWords | null | undefined): string | null {
  const raw = (words as Record<string, unknown> | null | undefined)?.[FILE_ID];
  return typeof raw === 'string' && raw.length > 0 && raw !== 'piece' ? raw : null;
}

function readFrameStore(words: SocialCardWords | null | undefined): StoredFrame[] {
  const raw = (words as Record<string, unknown> | null | undefined)?.[FRAME_STORE];
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is StoredFrame => {
    if (!item || typeof item !== 'object') return false;
    const row = item as { id?: unknown; path?: unknown };
    return (
      typeof row.id === 'string' &&
      row.id.length > 0 &&
      typeof row.path === 'string' &&
      row.path.length > 0 &&
      row.path.length <= 300
    );
  });
}

function publicWords(words: SocialCardWords | null | undefined): SocialCardWords {
  if (!words) return {};
  const rest = { ...(words as Record<string, unknown>) };
  delete rest[FRAME_STORE];
  delete rest[FILE_ID];
  return rest as SocialCardWords;
}

/** A copy is a new post, so the registration line is back on. */
function wordsForCopy(words: SocialCardWords | null | undefined): SocialCardWords {
  const next = publicWords(words);
  delete next.noRegistrationLine;
  return next;
}

function withPictures(
  words: SocialCardWords | null | undefined,
  frames: StoredFrame[],
  fileId: string | null
): SocialCardWords {
  const next = { ...publicWords(words) } as Record<string, unknown>;
  if (frames.length > 0) next[FRAME_STORE] = frames;
  if (fileId) next[FILE_ID] = fileId;
  return next as SocialCardWords;
}

function toCard(row: SocialCardRow): SocialCard {
  const stored = readFrameStore(row.words);
  return {
    id: row.id,
    stage: row.stage,
    title: row.title,
    format: row.format,
    topic: row.topic,
    words: publicWords(row.words),
    hasFile: Boolean(row.file_path),
    fileKind: fileKindFromPath(row.file_path),
    postable: isPostablePath(row.file_path),
    scraps: [],
    fileId: row.file_path ? readFileId(row.words) : null,
    frames: stored.map((frame) => ({
      id: frame.id,
      fileKind: fileKindFromPath(frame.path),
    })),
    links: readLinks(row),
    sourceUrl: row.source_url ?? readLinks(row)[0]?.url ?? null,
    axoaidReason: row.axoaid_reason ?? null,
    scheduledAt: row.scheduled_at ?? null,
    makeAt: row.make_at ?? null,
    editorName: row.editor_name?.trim() ? row.editor_name.trim() : null,
    handoff: row.handoff === 'with_editor' ? 'with_editor' : null,
    publishError: row.publish_error ?? null,
    instagramUrl: row.instagram_url ?? null,
    visitCount: row.visit_count ?? 0,
    columnId: row.column_id ?? null,
    linkCode: row.link_code ?? null,
    deletedAt: row.deleted_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function newSocialCardCode(): string {
  const bytes = crypto.randomBytes(CARD_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < CARD_CODE_LENGTH; i++) {
    code += CARD_CODE_ALPHABET[bytes[i]! % CARD_CODE_ALPHABET.length];
  }
  return code;
}

const INSTAGRAM_POST_PATH =
  /^\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+\/?$|^\/stories\/[A-Za-z0-9._]+\/[0-9]+\/?$/;

export function isInstagramPostUrl(value: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (host !== 'www.instagram.com' && host !== 'instagram.com') return false;
  if (parsed.username || parsed.password) return false;
  return INSTAGRAM_POST_PATH.test(parsed.pathname);
}

export function isSocialCardCode(value: string): boolean {
  return new RegExp(`^[${CARD_CODE_ALPHABET}]{${CARD_CODE_LENGTH}}$`).test(value);
}

function assertContentType(contentType: string): SocialCardFileType {
  if (!(SOCIAL_CARD_FILE_TYPES as readonly string[]).includes(contentType)) {
    throw new ValidationError('Use a photo, a video, audio, or a document');
  }
  return contentType as SocialCardFileType;
}

const EXT_KIND: Record<string, SocialFileKind> = {
  jpg: 'photo',
  jpeg: 'photo',
  png: 'photo',
  webp: 'photo',
  gif: 'photo',
  heic: 'photo',
  heif: 'photo',
  avif: 'photo',
  bmp: 'photo',
  tif: 'photo',
  tiff: 'photo',
  mp4: 'video',
  mov: 'video',
  webm: 'video',
  m4v: 'video',
  '3gp': 'video',
  avi: 'video',
  mkv: 'video',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  pdf: 'document',
  doc: 'document',
  docx: 'document',
  ppt: 'document',
  pptx: 'document',
  xls: 'document',
  xlsx: 'document',
  txt: 'document',
  csv: 'document',
  rtf: 'document',
  odt: 'document',
  ods: 'document',
  odp: 'document',
};

function extensionOf(filePath: string): string {
  return filePath.slice(filePath.lastIndexOf('.') + 1).toLowerCase();
}

function fileKindFromPath(filePath: string | null): SocialFileKind | null {
  if (!filePath) return null;
  return EXT_KIND[extensionOf(filePath)] ?? null;
}

function faceFromPath(filePath: string | null): SocialFileFace | null {
  if (!filePath) return null;
  const ext = extensionOf(filePath);
  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return 'sheet';
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'slides';
  if (EXT_KIND[ext] === 'document') return 'page';
  return null;
}

function isPostablePath(filePath: string | null): boolean {
  if (!filePath) return false;
  return ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov'].includes(extensionOf(filePath));
}

function assertReadyFile(filePath: string | null): void {
  if (!filePath) throw new ValidationError('Ready needs a file');
  if (isPostablePath(filePath)) return;
  const kind = fileKindFromPath(filePath);
  if (kind === 'photo' || kind === 'video' || kind === 'audio') {
    throw new ValidationError('Ready needs a JPEG, PNG, WebP, MP4, or MOV');
  }
  throw new ValidationError('Ready needs a photo or a video');
}

function assertCardMedia(format: SocialCardFormat | null, filePath: string | null): void {
  if (!filePath) return;
  if (format !== 'post' && format !== 'reel' && format !== 'story') return;
  if (isPostablePath(filePath)) return;
  const kind = fileKindFromPath(filePath);
  throw new ValidationError(
    kind === 'photo' || kind === 'video'
      ? 'Use a JPEG, PNG, WebP, MP4, or MOV'
      : 'Use a photo or a video'
  );
}

function assertMediaUpload(format: SocialCardFormat | null, contentType: string): void {
  if (format !== 'post' && format !== 'reel' && format !== 'story') return;
  if (contentType.startsWith('image/') || contentType.startsWith('video/')) return;
  throw new ValidationError('Use a photo or a video');
}

function assertObjectKey(filePath: string, doctorId: string, cardId: string | null): void {
  if (filePath.includes('..') || filePath.includes('\\')) {
    throw new ValidationError('File does not belong to this doctor');
  }
  const parts = filePath.split('/');
  const name = parts[parts.length - 1] ?? '';
  const owned =
    parts[0] === doctorId &&
    (cardId === null ? parts.length === 2 : parts.length === 3 && parts[1] === cardId) &&
    new RegExp(`^[0-9a-f-]{36}\\.(${Object.keys(EXT_KIND).join('|')})$`).test(name);
  if (!owned) throw new ValidationError('File does not belong to this doctor');
}

async function loadOwned(
  id: string,
  doctorId: string,
  correlationId: string
): Promise<SocialCardRow> {
  const { data, error } = await adminClient()
    .from('social_cards')
    .select('*')
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  return data as SocialCardRow;
}

async function assertObjectExists(filePath: string): Promise<void> {
  const folder = filePath.slice(0, filePath.lastIndexOf('/'));
  const name = filePath.slice(filePath.lastIndexOf('/') + 1);
  const { data, error } = await adminClient().storage.from(BUCKET).list(folder, {
    limit: 100,
    search: name,
  });
  if (error) throw new InternalError('Could not check the file');
  const found = ((data ?? []) as StorageObject[]).find((item) => item.name === name);
  if (!found) throw new ValidationError('File was not uploaded');
  const size = found.metadata?.size;
  const kind = fileKindFromPath(filePath);
  const cap =
    kind === 'video'
      ? VIDEO_BYTES
      : kind === 'audio'
        ? AUDIO_BYTES
        : kind === 'document'
          ? DOCUMENT_BYTES
          : PHOTO_BYTES;
  const tooBig =
    kind === 'video'
      ? 'Video is over 50 MB'
      : kind === 'audio'
        ? 'Audio is over 15 MB'
        : kind === 'document'
          ? 'Document is over 10 MB'
          : 'Photo is over 10 MB';
  if (typeof size === 'number' && size > cap) {
    await removeObject(filePath);
    throw new ValidationError(tooBig);
  }
}

async function removeObject(filePath: string): Promise<void> {
  const { error } = await adminClient().storage.from(BUCKET).remove([filePath]);
  if (error) throw new InternalError('Could not remove the file');
}

async function mintUpload(
  doctorId: string,
  cardId: string | null,
  contentType: string,
  correlationId: string
): Promise<{ path: string; token: string }> {
  const ext = FILE_EXT[assertContentType(contentType)];
  const path = cardId
    ? `${doctorId}/${cardId}/${randomUUID()}${ext}`
    : `${doctorId}/${randomUUID()}${ext}`;
  const { data, error } = await adminClient()
    .storage.from(BUCKET)
    .createSignedUploadUrl(path, { upsert: false });
  if (error || !data?.path || !data?.token) {
    throw new InternalError('Could not start the upload');
  }
  await logDataModification(
    correlationId,
    doctorId,
    'create',
    'social_card_file',
    cardId ?? doctorId,
    ['upload']
  );
  return { path: data.path, token: data.token };
}

type SocialColumnKind = 'thoughts' | 'chosen' | 'making' | 'ready' | 'custom';

export type SocialColumn = {
  id: string;
  kind: SocialColumnKind;
  name: string;
  position: number;
};

type SocialColumnRow = SocialColumn & { doctor_id: string };

const OPENING_COLUMNS: readonly {
  kind: Exclude<SocialColumnKind, 'custom'>;
  name: string;
  position: number;
}[] = [
  { kind: 'thoughts', name: 'Thoughts and ideas', position: 0 },
  { kind: 'chosen', name: 'Chosen', position: 1 },
  { kind: 'making', name: 'Making', position: 2 },
  { kind: 'ready', name: 'Ready', position: 3 },
];

const COLUMN_RESOURCE = 'social_column';

function toColumn(row: SocialColumnRow): SocialColumn {
  return { id: row.id, kind: row.kind, name: row.name, position: row.position };
}

async function loadSocialColumn(
  id: string,
  doctorId: string,
  correlationId: string
): Promise<SocialColumnRow> {
  const { data, error } = await adminClient()
    .from('social_columns')
    .select('id, doctor_id, kind, name, position')
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social column not found');
  return data as SocialColumnRow;
}

async function readSocialColumns(
  doctorId: string,
  correlationId: string
): Promise<SocialColumnRow[]> {
  const { data, error } = await adminClient()
    .from('social_columns')
    .select('id, doctor_id, kind, name, position')
    .eq('doctor_id', doctorId)
    .order('position', { ascending: true });
  if (error) handleSupabaseError(error, correlationId);
  return (data ?? []) as SocialColumnRow[];
}

export async function listSocialColumns(
  correlationId: string,
  doctorId: string
): Promise<SocialColumn[]> {
  const existing = await readSocialColumns(doctorId, correlationId);
  const present = new Set(existing.map((column) => column.kind));
  if (existing.length === 0) {
    const { error } = await adminClient()
      .from('social_columns')
      .insert(
        OPENING_COLUMNS.map((column) => ({
          doctor_id: doctorId,
          kind: column.kind,
          name: column.name,
          position: column.position,
        }))
      );
    if (error) handleSupabaseError(error, correlationId);
    await logDataModification(correlationId, doctorId, 'create', COLUMN_RESOURCE, doctorId, [
      'kind',
      'position',
    ]);
  } else if (OPENING_COLUMNS.some((column) => !present.has(column.kind))) {
    throw new InternalError('Could not load the columns');
  }
  const columns =
    existing.length === 0 ? await readSocialColumns(doctorId, correlationId) : existing;
  await logDataAccess(correlationId, doctorId, COLUMN_RESOURCE);
  return columns.map(toColumn);
}

export async function createSocialColumn(
  name: string,
  correlationId: string,
  doctorId: string
): Promise<SocialColumn> {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new ValidationError('Name the column');
  }
  const columns = await readSocialColumns(doctorId, correlationId);
  const ready = columns.find((column) => column.kind === 'ready');
  if (!ready) throw new NotFoundError('Social column not found');
  const shifting = columns
    .filter((column) => column.position >= ready.position)
    .sort((left, right) => right.position - left.position);
  for (const column of shifting) {
    const { error } = await adminClient()
      .from('social_columns')
      .update({ position: column.position + 1 })
      .eq('id', column.id)
      .eq('doctor_id', doctorId);
    if (error) handleSupabaseError(error, correlationId);
  }
  const { data, error } = await adminClient()
    .from('social_columns')
    .insert({
      doctor_id: doctorId,
      kind: 'custom',
      name: trimmed,
      position: ready.position,
    })
    .select('id, doctor_id, kind, name, position')
    .single();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social column not found');
  const column = toColumn(data as SocialColumnRow);
  await logDataModification(correlationId, doctorId, 'create', COLUMN_RESOURCE, column.id, [
    'kind',
    'position',
  ]);
  return column;
}

export async function renameSocialColumn(
  id: string,
  name: string,
  correlationId: string,
  doctorId: string
): Promise<SocialColumn> {
  const current = await loadSocialColumn(id, doctorId, correlationId);
  if (current.kind !== 'custom') {
    throw new ValidationError('The opening columns stay');
  }
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new ValidationError('Name the column');
  }
  const { data, error } = await adminClient()
    .from('social_columns')
    .update({ name: trimmed })
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .select('id, doctor_id, kind, name, position')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social column not found');
  await logDataModification(correlationId, doctorId, 'update', COLUMN_RESOURCE, id, ['kind']);
  return toColumn(data as SocialColumnRow);
}

export async function deleteSocialColumn(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<void> {
  const current = await loadSocialColumn(id, doctorId, correlationId);
  if (current.kind !== 'custom') {
    throw new ValidationError('The opening columns stay');
  }
  const { error: moveError } = await adminClient()
    .from('social_cards')
    .update({ stage: 'thoughts', column_id: null, scheduled_at: null, make_at: null })
    .eq('doctor_id', doctorId)
    .eq('column_id', id)
    .eq('stage', 'custom');
  if (moveError) handleSupabaseError(moveError, correlationId);
  const { data, error } = await adminClient()
    .from('social_columns')
    .delete()
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .select('id')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social column not found');
  await logDataModification(correlationId, doctorId, 'delete', COLUMN_RESOURCE, id);
}

const BIN_MS = 30 * 24 * 60 * 60 * 1000;

async function heldForDestroy(
  id: string,
  doctorId: string
): Promise<{ words?: SocialCardWords; thumbPath: string | null }> {
  const full = await adminClient()
    .from('social_cards')
    .select('words, thumb_path')
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (full.error) {
    const wordsOnly = await adminClient()
      .from('social_cards')
      .select('words')
      .eq('id', id)
      .eq('doctor_id', doctorId)
      .maybeSingle();
    return {
      words: (wordsOnly.data as { words?: SocialCardWords } | null)?.words,
      thumbPath: null,
    };
  }
  const row = full.data as { words?: SocialCardWords; thumb_path?: string | null } | null;
  return { words: row?.words, thumbPath: row?.thumb_path ?? null };
}

async function destroyCard(
  id: string,
  filePath: string | null,
  doctorId: string,
  correlationId: string
): Promise<void> {
  await removeTurnStills(id, doctorId);
  await removeScrapObjects(id);
  const held = await heldForDestroy(id, doctorId);
  await removeStoredFrames(held.words);
  if (filePath) await removeObject(filePath);
  if (held.thumbPath && held.thumbPath !== filePath) {
    try {
      await removeObject(held.thumbPath);
    } catch {
      // The row still goes. A leftover picture is not a patient file.
    }
  }
  const { error } = await adminClient()
    .from('social_cards')
    .delete()
    .eq('id', id)
    .eq('doctor_id', doctorId);
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(correlationId, doctorId, 'delete', RESOURCE, id);
}

async function purgeExpiredCards(doctorId: string, correlationId: string): Promise<void> {
  const cutoff = Date.now() - BIN_MS;
  const { data, error } = await adminClient()
    .from('social_cards')
    .select('id, file_path, deleted_at')
    .eq('doctor_id', doctorId);
  if (error || !data) return;
  for (const row of data as { id: string; file_path: string | null; deleted_at: string | null }[]) {
    if (!row.deleted_at || Date.parse(row.deleted_at) >= cutoff) continue;
    try {
      await destroyCard(row.id, row.file_path, doctorId, correlationId);
    } catch {
      // Leave the row. The next open tries again. Do not log the file path.
    }
  }
}

type TurnStamp = { writer?: string | null; created_at?: string | null };
type ReadStamp = { reader?: string | null; read_at?: string | null };

function asList<T>(value: T[] | T | null | undefined): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

/** Lines the other side wrote after this side’s read time. No row counts every one of them. */
function linesAfter(
  turns: TurnStamp[] | null | undefined,
  reads: ReadStamp[] | null | undefined,
  reader: 'doctor' | 'editor'
): number {
  const readAt = (reads ?? []).find((row) => row.reader === reader)?.read_at ?? null;
  const cutoff = readAt ? new Date(readAt).getTime() : null;
  const other = reader === 'doctor' ? 'editor' : 'doctor';
  return (turns ?? []).filter((turn) => {
    const writer = turn.writer === 'editor' ? 'editor' : 'doctor';
    if (writer !== other) return false;
    if (cutoff == null || Number.isNaN(cutoff)) return true;
    return new Date(turn.created_at ?? 0).getTime() > cutoff;
  }).length;
}

function handedUnread(row: SocialCardRow): number {
  if (row.stage !== 'making' || row.handoff !== 'with_editor' || !row.editor_staff_id) return 0;
  const extra = row as SocialCardRow & {
    social_card_turns?: TurnStamp[] | TurnStamp | null;
    social_card_reads?: ReadStamp[] | ReadStamp | null;
  };
  return linesAfter(asList(extra.social_card_turns), asList(extra.social_card_reads), 'doctor');
}

export async function listSocialCards(
  correlationId: string,
  doctorId: string
): Promise<SocialCard[]> {
  // Expired bin rows are not on the board. Cleanup stays off this response.
  void purgeExpiredCards(doctorId, correlationId).catch(() => undefined);
  const admin = adminClient();
  const [listed, extras] = await Promise.all([
    admin
      .from('social_cards')
      .select('*, social_card_turns(writer, created_at), social_card_reads(reader, read_at)')
      .eq('doctor_id', doctorId)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false }),
    scrapIndex(doctorId),
    logDataAccess(correlationId, doctorId, RESOURCE),
  ]);
  if (listed.error) handleSupabaseError(listed.error, correlationId);

  const rows = ((listed.data ?? []) as SocialCardRow[]).filter((row) => !row.deleted_at);
  const names = await liveEditorNames(rows);
  const cards = rows.map((row) => {
    const card = toCard(row);
    const live = row.editor_staff_id ? names.get(row.editor_staff_id) : undefined;
    if (live) card.editorName = live;
    card.scraps = extras.get(row.id) ?? [];
    card.unread = handedUnread(row);
    return card;
  });
  return Promise.all(cards.map((card) => withRound(card, doctorId, correlationId)));
}

export async function listBinnedSocialCards(
  correlationId: string,
  doctorId: string
): Promise<SocialCard[]> {
  await purgeExpiredCards(doctorId, correlationId);
  const { data, error } = await adminClient()
    .from('social_cards')
    .select('*')
    .eq('doctor_id', doctorId)
    .order('updated_at', { ascending: false });
  if (error) handleSupabaseError(error, correlationId);
  await logDataAccess(correlationId, doctorId, RESOURCE);
  return ((data ?? []) as SocialCardRow[]).filter((row) => Boolean(row.deleted_at)).map(toCard);
}

export async function createSocialCard(
  input: CreateSocialCardInput,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  let stage: SocialCardStage = input.stage ?? 'thoughts';
  let columnId: string | null = null;
  if (input.columnId) {
    const column = await loadSocialColumn(input.columnId, doctorId, correlationId);
    stage = column.kind === 'custom' ? 'custom' : column.kind;
    columnId = column.id;
  }
  if (input.filePath) {
    assertObjectKey(input.filePath, doctorId, null);
    await assertObjectExists(input.filePath);
  }
  try {
    if (stage === 'ready') assertReadyFile(input.filePath ?? null);
    assertCardMedia(input.format ?? null, input.filePath ?? null);
  } catch (error) {
    if (input.filePath) await removeObject(input.filePath);
    throw error;
  }

  const admin = adminClient();
  const sourceUrl = cleanSourceUrl(input.sourceUrl);
  const inserted = {
    doctor_id: doctorId,
    stage,
    title: input.title,
    format: input.format ?? null,
    topic: input.topic ?? null,
    words: input.filePath
      ? withPictures(input.words ?? {}, [], crypto.randomUUID())
      : (input.words ?? {}),
    file_path: input.filePath ?? null,
    ...(sourceUrl ? { source_url: sourceUrl } : {}),
    ...(columnId ? { column_id: columnId } : {}),
  };
  let { data, error } = await admin.from('social_cards').insert(inserted).select('*').single();
  if (error && missingSourceUrlColumn(error) && 'source_url' in inserted) {
    ({ data, error } = await admin
      .from('social_cards')
      .insert(withoutSourceUrl(inserted))
      .select('*')
      .single());
  }
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');

  const card = toCard(data as SocialCardRow);
  await logDataModification(correlationId, doctorId, 'create', RESOURCE, card.id, [
    'stage',
    'title',
    'format',
    'topic',
    'words',
    'file_path',
  ]);
  return card;
}

export async function reuseSocialCard(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.stage !== 'posted') {
    throw new ValidationError('Use again is for a posted card');
  }
  return createSocialCard(
    {
      title: current.title,
      stage: 'thoughts',
      format: current.format,
      topic: current.topic,
      words: wordsForCopy(current.words),
      sourceUrl: current.source_url,
    },
    correlationId,
    doctorId
  );
}

async function updateOwnedCard(
  id: string,
  doctorId: string,
  patch: Record<string, unknown>,
  correlationId: string
): Promise<SocialCardRow | null> {
  let next = patch;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await adminClient()
      .from('social_cards')
      .update(next)
      .eq('id', id)
      .eq('doctor_id', doctorId)
      .select('*')
      .maybeSingle();
    if (!error) return (data as SocialCardRow | null) ?? null;
    if (missingSourceUrlColumn(error) && 'source_url' in next) {
      next = withoutSourceUrl(next);
      continue;
    }
    if (error.code === '23505' && typeof next.link_code === 'string') {
      next = { ...next, link_code: newSocialCardCode() };
      continue;
    }
    if (error.code === '23514' && next.stage === 'posted' && !('scheduled_at' in next)) {
      next = { ...next, scheduled_at: null };
      continue;
    }
    handleSupabaseError(error, correlationId);
  }
  throw new InternalError('Could not save the card');
}

const SENDING_MS = 10 * 60 * 1000;

/** The worker claimed this card and has not finished. A second send could post it twice. */
function socialCardSending(current: SocialCardRow, now = Date.now()): boolean {
  if (!current.publish_attempt_at || current.publish_error) return false;
  const claimed = Date.parse(current.publish_attempt_at);
  return !Number.isNaN(claimed) && now - claimed < SENDING_MS;
}

async function markSocialCardPosted(
  current: SocialCardRow,
  instagramUrl: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  if (current.stage !== 'ready' || !current.file_path) {
    throw new ValidationError('Paste the link on a Ready card');
  }
  if (!isInstagramPostUrl(instagramUrl)) {
    throw new ValidationError('Paste an Instagram post link');
  }

  const patch: Record<string, unknown> = {
    stage: 'posted',
    instagram_url: instagramUrl,
    file_path: null,
  };
  if (readFrameStore(current.words).length > 0) patch.words = publicWords(current.words);
  if (!current.link_code) patch.link_code = newSocialCardCode();

  const data = await updateOwnedCard(current.id, doctorId, patch, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  await removeStoredFrames(current.words);
  await removeObject(current.file_path);

  const card = toCard(data);
  await logDataModification(
    correlationId,
    doctorId,
    'update',
    RESOURCE,
    card.id,
    Object.keys(patch)
  );
  return card;
}

async function markSocialCardPostedByHand(
  current: SocialCardRow,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  if (current.stage !== 'ready' || !current.file_path) {
    throw new ValidationError('Mark a Ready card posted');
  }
  if (!socialCardPostsByHand(current.words)) {
    throw new ValidationError('This card is set to send itself');
  }

  const patch: Record<string, unknown> = {
    stage: 'posted',
    publish_error: null,
  };
  const data = await updateOwnedCard(current.id, doctorId, patch, correlationId);
  if (!data) throw new NotFoundError('Social card not found');

  const card = toCard(data);
  await logDataModification(
    correlationId,
    doctorId,
    'update',
    RESOURCE,
    card.id,
    Object.keys(patch)
  );
  return card;
}

type CardPingKind = 'file' | 'words' | 'handoff' | 'stage';

/** The login written on the signal. A miss writes no row and does not throw. */
async function staffLogin(staffId: string | null): Promise<string | null> {
  if (!staffId) return null;
  try {
    const { data, error } = await adminClient()
      .from('clinic_staff')
      .select('staff_user_id')
      .eq('id', staffId)
      .maybeSingle();
    if (error || !data) return null;
    const login = (data as { staff_user_id?: string | null }).staff_user_id;
    return login ?? null;
  } catch {
    return null;
  }
}

/**
 * One wake for an open sheet. The row has a kind and a time.
 * It has no words and no path. A failed write leaves the change saved.
 */
async function writeCardPing(
  cardId: string,
  doctorId: string,
  editorUserId: string | null,
  kind: CardPingKind,
  correlationId: string
): Promise<void> {
  if (!editorUserId) return;
  try {
    const inserted = await adminClient().from('social_card_pings').insert({
      card_id: cardId,
      doctor_id: doctorId,
      editor_user_id: editorUserId,
      kind,
    });
    const error = (inserted as { error?: { code?: string } | null }).error;
    if (error) {
      logger.warn({ correlationId, cardId, errorCode: error.code }, 'social card ping: write failed');
    }
  } catch {
    logger.warn({ correlationId, cardId }, 'social card ping: write failed');
  }
}

async function noteCardFile(current: SocialCardRow, correlationId: string): Promise<void> {
  const login = await staffLogin(current.editor_staff_id ?? null);
  await writeCardPing(current.id, current.doctor_id, login, 'file', correlationId);
}

async function noteHandedChanges(
  current: SocialCardRow,
  patch: Record<string, unknown>,
  correlationId: string
): Promise<void> {
  const previousStaff = current.editor_staff_id ?? null;
  const nextStaff = Object.prototype.hasOwnProperty.call(patch, 'editor_staff_id')
    ? (patch.editor_staff_id as string | null)
    : previousStaff;
  const staffId = nextStaff ?? previousStaff;
  if (!staffId) return;
  const kinds: CardPingKind[] = [];
  if (Object.prototype.hasOwnProperty.call(patch, 'words')) kinds.push('words');
  if (patch.stage !== undefined && patch.stage !== current.stage) kinds.push('stage');
  if (
    Object.prototype.hasOwnProperty.call(patch, 'handoff') &&
    patch.handoff !== (current.handoff ?? null)
  ) {
    kinds.push('handoff');
  }
  if (kinds.length === 0) return;
  const login = await staffLogin(staffId);
  for (const kind of kinds) {
    await writeCardPing(current.id, current.doctor_id, login, kind, correlationId);
  }
}

export async function updateSocialCard(
  id: string,
  input: UpdateSocialCardInput,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (input.manualPosted) {
    return markSocialCardPostedByHand(current, correlationId, doctorId);
  }
  if (input.instagramUrl !== undefined) {
    return markSocialCardPosted(current, input.instagramUrl, correlationId, doctorId);
  }
  let stageChange: SocialCardStage | undefined = input.stage;
  let nextColumnId: string | undefined;
  if (input.columnId) {
    if (current.stage === 'posted') {
      throw new ValidationError('A posted card stays off the board');
    }
    const column = await loadSocialColumn(input.columnId, doctorId, correlationId);
    stageChange = column.kind === 'custom' ? 'custom' : column.kind;
    nextColumnId = column.id;
  }
  if (stageChange === 'ready') {
    assertReadyFile(current.file_path);
    assertCardMedia(input.format !== undefined ? input.format : current.format, current.file_path);
  }

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (stageChange !== undefined) patch.stage = stageChange;
  if (nextColumnId) patch.column_id = nextColumnId;
  if (input.format !== undefined) patch.format = input.format;
  if (input.topic !== undefined) patch.topic = input.topic;
  if (input.words !== undefined) {
    patch.words = withPictures(
      input.words,
      readFrameStore(current.words),
      readFileId(current.words)
    );
  }
  if (input.sourceUrl !== undefined) patch.source_url = cleanSourceUrl(input.sourceUrl);
  if (input.links !== undefined) {
    const links = cleanLinks(input.links);
    patch.resource_links = links;
    patch.source_url = links[0]?.url ?? null;
  }
  if (input.postNow) {
    if (current.stage === 'posted') {
      throw new ValidationError('This card is already posted.');
    }
    if (socialCardPostsByHand(current.words)) {
      throw new ValidationError('Axolem will not send this. You post it from the phone.');
    }
    const nextStage = stageChange ?? current.stage;
    if (nextStage !== 'ready' || !current.file_path) {
      throw new ValidationError('A time needs a Ready card with a file');
    }
    if (socialCardSending(current)) {
      throw new ConflictError('Axolem is already sending this.');
    }
    patch.scheduled_at = new Date().toISOString();
    patch.publish_attempt_at = null;
    patch.publish_error = null;
    if (!current.link_code) patch.link_code = newSocialCardCode();
  } else if (input.scheduledAt) {
    const nextStage = stageChange ?? current.stage;
    if (nextStage !== 'ready' || !current.file_path) {
      throw new ValidationError('A time needs a Ready card with a file');
    }
    patch.scheduled_at = input.scheduledAt;
    if (!current.link_code) patch.link_code = newSocialCardCode();
  } else if (input.scheduledAt === null) {
    patch.scheduled_at = null;
  }
  if (stageChange && stageChange !== 'ready') {
    patch.scheduled_at = null;
  }
  const nextStage = stageChange ?? current.stage;
  const makingPlan = nextStage === 'chosen' || nextStage === 'making';
  if (input.makeAt) {
    if (!makingPlan) {
      throw new ValidationError('A start time is for a Chosen or Making card');
    }
    patch.make_at = input.makeAt;
  } else if (input.makeAt === null) {
    patch.make_at = null;
  }
  if (stageChange === 'making' && current.stage === 'chosen') {
    patch.make_at = null;
  }
  if (stageChange && !makingPlan) {
    patch.make_at = null;
  }
  let startingEditor: { id: string; roundsIncluded: number | null } | null = null;
  if (typeof input.editorStaffId === 'string') {
    if (nextStage !== 'making') {
      throw new ValidationError('Hand the card over from Making');
    }
    const editor = await loadEditorForHandoff(input.editorStaffId, doctorId, correlationId);
    startingEditor = editor;
    patch.editor_staff_id = editor.id;
    patch.editor_name = editor.displayName;
    patch.handoff = 'with_editor';
  } else if (
    input.editorStaffId === null ||
    (stageChange &&
      nextStage !== 'making' &&
      (current.editor_name || current.handoff || current.editor_staff_id))
  ) {
    patch.editor_staff_id = null;
    patch.editor_name = null;
    patch.handoff = null;
    await clearSocialCardTurns(id, doctorId);
  }

  const data = await updateOwnedCard(id, doctorId, patch, correlationId);
  if (!data) throw new NotFoundError('Social card not found');

  const card = toCard(data as SocialCardRow);
  await logDataModification(
    correlationId,
    doctorId,
    'update',
    RESOURCE,
    card.id,
    loggedCardFields(patch)
  );
  await noteHandedChanges(current, patch, correlationId);
  if (startingEditor && current.handoff !== 'with_editor') {
    const steps = await readRoundSteps(id, doctorId, correlationId);
    await writeRoundStep(
      doctorId,
      id,
      startingEditor.id,
      {
        handoffNo: nextHandoffNo(steps),
        step: 'handed',
        roundsIncluded: startingEditor.roundsIncluded,
        actor: 'doctor',
      },
      correlationId
    );
  }
  if (patch.handoff === null && current.handoff === 'with_editor') {
    const steps = await readRoundSteps(id, doctorId, correlationId);
    await writeRoundStep(
      doctorId,
      id,
      current.editor_staff_id ?? null,
      {
        handoffNo: currentHandoffNo(steps),
        step: nextStage === 'ready' ? 'ready' : 'taken_back',
        actor: 'doctor',
      },
      correlationId
    );
  }
  return withRound(card, doctorId, correlationId);
}

async function loadEditorForHandoff(
  staffId: string,
  doctorId: string,
  correlationId: string
): Promise<{ id: string; displayName: string; roundsIncluded: number | null }> {
  const { data, error } = await adminClient()
    .from('clinic_staff')
    .select('id, doctor_id, role, status, display_name, rounds_included')
    .eq('id', staffId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as {
    id: string;
    doctor_id: string;
    role: string;
    status: string;
    display_name: string | null;
    rounds_included?: number | null;
  } | null;
  if (!row || row.doctor_id !== doctorId || row.role !== EDITOR_ROLE) {
    throw new ValidationError('Pick an editor you created');
  }
  if (row.status !== 'active') {
    throw new ValidationError('That editor is not active');
  }
  const displayName = row.display_name?.trim() ?? '';
  if (!displayName) {
    throw new ValidationError('That editor has no name');
  }
  const rounds = row.rounds_included;
  const roundsIncluded =
    typeof rounds === 'number' && rounds >= 1 && rounds <= 10 ? rounds : null;
  return { id: row.id, displayName, roundsIncluded };
}

async function liveEditorNames(rows: SocialCardRow[]): Promise<Map<string, string>> {
  const ids = Array.from(
    new Set(rows.map((row) => row.editor_staff_id).filter((id): id is string => Boolean(id)))
  );
  if (ids.length === 0) return new Map();
  const { data, error } = await adminClient()
    .from('clinic_staff')
    .select('id, display_name, role')
    .in('id', ids);
  if (error || !Array.isArray(data)) return new Map();
  const names = new Map<string, string>();
  for (const row of data as { id: string; display_name: string | null; role: string }[]) {
    if (row.role !== EDITOR_ROLE) continue;
    const name = row.display_name?.trim();
    if (name) names.set(row.id, name);
  }
  return names;
}

function loggedCardFields(patch: Record<string, unknown>): string[] {
  const fields = Object.keys(patch).map((key) =>
    key === 'editor_name' || key === 'editor_staff_id' || key === 'handoff' ? 'handoff' : key
  );
  return Array.from(new Set(fields));
}

async function removeTurnStills(cardId: string, doctorId: string): Promise<void> {
  const listed = await adminClient()
    .from('social_card_turns')
    .select('still_path, still_marks')
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (listed.error || !listed.data) return;
  const paths = new Set<string>();
  for (const row of listed.data as { still_path: string | null; still_marks?: unknown }[]) {
    for (const frame of readStoredFrames(row.still_marks, row.still_path, null)) {
      paths.add(frame.path);
    }
  }
  for (const path of paths) {
    try {
      await removeObject(path);
    } catch {
      // The line still goes. A leftover still is removed with the card.
    }
  }
}

async function clearSocialCardTurns(cardId: string, doctorId: string): Promise<void> {
  await removeTurnStills(cardId, doctorId);
  const { error } = await adminClient()
    .from('social_card_turns')
    .delete()
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (error) throw new InternalError('Could not clear the review');
  const reads = await adminClient()
    .from('social_card_reads')
    .delete()
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (reads.error) throw new InternalError('Could not clear the review');
  const changes = await adminClient()
    .from('social_card_changes')
    .delete()
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (changes.error) throw new InternalError('Could not clear the review');
}

export type SocialCardMark = {
  atMs: number;
  endMs: number | null;
  atIndex: number;
};

export type SocialMarkColor = string;
export type SocialStillPoint = { x: number; y: number };
export type StillWeight = 'thin' | 'medium' | 'thick';

export type MarkAuthor = 'doctor' | 'editor';

export type SocialStillMark = { by?: MarkAuthor } & (
  | {
      type: 'arrow';
      color: SocialMarkColor;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      head: boolean;
      weight?: StillWeight;
    }
  | {
      type: 'circle' | 'box' | 'round' | 'triangle';
      color: SocialMarkColor;
      x: number;
      y: number;
      w: number;
      h: number;
      weight?: StillWeight;
    }
  | {
      type: 'highlight';
      color: SocialMarkColor;
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | { type: 'pen'; color: SocialMarkColor; points: SocialStillPoint[]; weight?: StillWeight }
  | {
      type: 'text';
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

export type SocialCardTurn = {
  id: string;
  text: string;
  atMs: number | null;
  endMs: number | null;
  atIndex: number | null;
  marks: SocialCardMark[];
  scrapId: string | null;
  stillUrl: string | null;
  stillMs: number | null;
  stillMarks: SocialStillMarks | null;
  stills: SocialCardStill[];
  createdAt: string;
  writer: 'doctor' | 'editor';
  cut?: number | null;
};

type TurnRow = {
  id: string;
  body: string;
  at_ms: number | null;
  end_ms: number | null;
  at_index: number | null;
  marks: unknown;
  scrap_id: string | null;
  still_path: string | null;
  still_ms?: number | null;
  still_marks?: unknown;
  created_at: string;
  writer?: string | null;
  cut?: number | null;
};

const TURN_MARK_LIMIT = 20;
const TURN_COLUMNS =
  'id, body, at_ms, end_ms, at_index, marks, scrap_id, still_path, still_ms, still_marks, created_at, writer, cut';

function storedMarks(value: unknown, textLength: number): SocialCardMark[] | null {
  if (!Array.isArray(value)) return null;
  const marks: SocialCardMark[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { atMs?: unknown; endMs?: unknown; atIndex?: unknown };
    if (typeof row.atMs !== 'number' || !Number.isInteger(row.atMs) || row.atMs < 0) continue;
    const endMs =
      typeof row.endMs === 'number' && Number.isInteger(row.endMs) && row.endMs > row.atMs
        ? row.endMs
        : null;
    const atIndex =
      typeof row.atIndex === 'number' && Number.isInteger(row.atIndex)
        ? Math.min(textLength, Math.max(0, row.atIndex))
        : 0;
    marks.push({ atMs: row.atMs, endMs, atIndex });
    if (marks.length === TURN_MARK_LIMIT) break;
  }
  return marks.length ? marks : null;
}

function marksForRow(row: TurnRow): SocialCardMark[] {
  return (
    storedMarks(row.marks, row.body.length) ??
    (row.at_ms == null ? [] : [{ atMs: row.at_ms, endMs: row.end_ms, atIndex: row.at_index ?? 0 }])
  );
}

function marksFromInput(
  text: string,
  input: {
    atMs?: number | null;
    endMs?: number | null;
    atIndex?: number | null;
    marks?: SocialCardMark[] | null;
  }
): SocialCardMark[] | null {
  const source =
    input.marks && input.marks.length > 0
      ? input.marks
      : input.atMs == null
        ? []
        : [{ atMs: input.atMs, endMs: input.endMs ?? null, atIndex: input.atIndex ?? 0 }];
  if (source.length > TURN_MARK_LIMIT) throw new ValidationError('Twenty times is the limit');
  const marks = source.map((mark) => {
    if (mark.endMs != null && mark.endMs <= mark.atMs) {
      throw new ValidationError('The end is after the start');
    }
    if (mark.atIndex > text.length) throw new ValidationError('The time sits inside the message');
    return {
      atMs: mark.atMs,
      endMs: mark.endMs ?? null,
      atIndex: Math.min(text.length, Math.max(0, mark.atIndex)),
    };
  });
  return marks.length ? marks : null;
}

const STILL_MARK_LIMIT = 30;
const FRAME_LIMIT = 6;
const NAMED_STILL_COLOR: Record<string, string> = {
  red: '#ff3b30',
  yellow: '#ffcc00',
  white: '#ffffff',
  black: '#1c1c1e',
};

function stillUnit(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) return null;
  return value;
}

function stillColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const named = NAMED_STILL_COLOR[value.toLowerCase()];
  if (named) return named;
  const match = /^#([0-9a-fA-F]{6})$/.exec(value);
  return match ? `#${match[1].toLowerCase()}` : null;
}

function stillWeight(value: unknown): StillWeight {
  return value === 'thin' || value === 'thick' ? value : 'medium';
}

function stillAngle(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const clamped = Math.min(180, Math.max(-180, value));
  return Math.round(clamped * 10) / 10;
}

function fitShape(
  x: number,
  y: number,
  w: number,
  h: number
): { x: number; y: number; w: number; h: number } | null {
  if (w <= 0 || h <= 0) return null;
  const left = Math.min(1, Math.max(0, x));
  const top = Math.min(1, Math.max(0, y));
  const width = left + w > 1 ? 1 - left : w;
  const height = top + h > 1 ? 1 - top : h;
  if (width < 0.02 || height < 0.02) return null;
  return { x: left, y: top, w: width, h: height };
}

function readArrow(value: {
  by?: unknown;
  color?: unknown;
  x1?: unknown;
  y1?: unknown;
  x2?: unknown;
  y2?: unknown;
  head?: unknown;
  weight?: unknown;
}): SocialStillMark | null {
  const color = stillColor(value.color);
  const x1 = stillUnit(value.x1);
  const y1 = stillUnit(value.y1);
  const x2 = stillUnit(value.x2);
  const y2 = stillUnit(value.y2);
  if (color == null || x1 == null || y1 == null || x2 == null || y2 == null) return null;
  if (typeof value.head !== 'boolean') return null;
  if (Math.hypot(x2 - x1, y2 - y1) < 0.02) return null;
  return stampBy(
    { type: 'arrow', color, head: value.head, weight: stillWeight(value.weight), x1, y1, x2, y2 },
    value
  );
}

function readShape(
  kind: 'circle' | 'box' | 'round' | 'triangle' | 'highlight',
  value: {
    by?: unknown;
    color?: unknown;
    x?: unknown;
    y?: unknown;
    w?: unknown;
    h?: unknown;
    weight?: unknown;
  }
): SocialStillMark | null {
  const color = stillColor(value.color);
  const x = stillUnit(value.x);
  const y = stillUnit(value.y);
  const w = stillUnit(value.w);
  const h = stillUnit(value.h);
  if (color == null || x == null || y == null || w == null || h == null) return null;
  const box = fitShape(x, y, w, h);
  if (!box) return null;
  if (kind === 'highlight') return stampBy({ type: 'highlight', color, ...box }, value);
  return stampBy({ type: kind, color, weight: stillWeight(value.weight), ...box }, value);
}

function readPen(value: {
  by?: unknown;
  color?: unknown;
  points?: unknown;
  weight?: unknown;
}): SocialStillMark | null {
  const color = stillColor(value.color);
  if (color == null || !Array.isArray(value.points) || value.points.length < 2) return null;
  const points: SocialStillPoint[] = [];
  for (const point of value.points.slice(0, 80)) {
    if (!point || typeof point !== 'object') return null;
    const row = point as { x?: unknown; y?: unknown };
    const x = stillUnit(row.x);
    const y = stillUnit(row.y);
    if (x == null || y == null) return null;
    points.push({ x, y });
  }
  const first = points[0];
  if (!first || !points.some((point) => Math.hypot(point.x - first.x, point.y - first.y) >= 0.02)) {
    return null;
  }
  return stampBy({ type: 'pen', color, weight: stillWeight(value.weight), points }, value);
}

function readText(value: {
  by?: unknown;
  color?: unknown;
  x?: unknown;
  y?: unknown;
  size?: unknown;
  text?: unknown;
  angle?: unknown;
  bold?: unknown;
  highlight?: unknown;
}): SocialStillMark | null {
  const color = stillColor(value.color);
  const x = stillUnit(value.x);
  const y = stillUnit(value.y);
  if (color == null || x == null || y == null || typeof value.size !== 'number') return null;
  if (!Number.isFinite(value.size) || typeof value.text !== 'string') return null;
  const text = value.text.replace(/\r\n/g, '\n').trim();
  if (!text || text.length > 2000 || text.split('\n').length > 20) return null;
  const size = Math.round(Math.min(0.2, Math.max(0.01, value.size)) * 10000) / 10000;
  return stampBy(
    {
      type: 'text',
      color,
      x,
      y,
      size,
      text,
      angle: stillAngle(value.angle),
      bold: value.bold === true,
      ...(value.highlight === true ? { highlight: true } : {}),
    },
    value
  );
}

function stampBy<T extends SocialStillMark>(mark: T, value: { by?: unknown }): T {
  const by = value.by === 'doctor' || value.by === 'editor' ? value.by : undefined;
  return by ? { ...mark, by } : mark;
}

function markSide(mark: SocialStillMark, fallback: MarkAuthor): MarkAuthor {
  return mark.by === 'doctor' || mark.by === 'editor' ? mark.by : fallback;
}

function sameDrawing(left: SocialStillMark, right: SocialStillMark): boolean {
  const leftCopy = { ...left };
  const rightCopy = { ...right };
  delete leftCopy.by;
  delete rightCopy.by;
  return JSON.stringify(leftCopy) === JSON.stringify(rightCopy);
}

/** Keep the other side's marks. New and changed marks belong to the caller. */
function mergeOwnedMarks(
  stored: readonly SocialStillMark[],
  incoming: readonly SocialStillMark[] | null,
  caller: MarkAuthor,
  turnWriter: MarkAuthor
): SocialStillMark[] | null {
  const other = caller === 'doctor' ? 'editor' : 'doctor';
  const storedOthers = stored.filter((mark) => markSide(mark, turnWriter) !== caller);
  if (incoming == null) {
    if (storedOthers.length > 0) throw new ValidationError('That mark is not yours');
    return null;
  }
  const result: SocialStillMark[] = [];
  let seen = 0;
  for (const mark of incoming) {
    const nextOther = storedOthers[seen];
    const claimed = mark.by === 'doctor' || mark.by === 'editor' ? mark.by : null;
    if (nextOther && sameDrawing(mark, nextOther) && claimed !== caller) {
      result.push({ ...nextOther, by: markSide(nextOther, turnWriter) });
      seen += 1;
      continue;
    }
    if (claimed === other) throw new ValidationError('That mark is not yours');
    result.push({ ...mark, by: caller });
  }
  if (seen !== storedOthers.length) throw new ValidationError('That mark is not yours');
  return result.length > 0 ? result : null;
}

function readMark(value: unknown): SocialStillMark | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as { type?: unknown };
  if (row.type === 'arrow') return readArrow(row as never);
  if (
    row.type === 'circle' ||
    row.type === 'box' ||
    row.type === 'round' ||
    row.type === 'triangle' ||
    row.type === 'highlight'
  ) {
    return readShape(row.type, row as never);
  }
  if (row.type === 'pen') return readPen(row as never);
  if (row.type === 'text') return readText(row as never);
  return null;
}

function readLegacyCircle(value: unknown): SocialStillMark | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as { x?: unknown; y?: unknown; r?: unknown };
  const x = stillUnit(row.x);
  const y = stillUnit(row.y);
  const radius = stillUnit(row.r);
  if (x == null || y == null || radius == null || radius <= 0) return null;
  const left = Math.min(1, Math.max(0, x - radius));
  const top = Math.min(1, Math.max(0, y - radius));
  const box = fitShape(left, top, Math.min(radius * 2, 1 - left), Math.min(radius * 2, 1 - top));
  if (!box) return null;
  return { type: 'circle', color: '#ffffff', weight: 'medium', ...box };
}

function readLegacyArrow(value: unknown): SocialStillMark | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as { x1?: unknown; y1?: unknown; x2?: unknown; y2?: unknown };
  return readArrow({ ...row, color: 'white', head: true });
}

type ReviewFrame = { path: string; ms: number; marks: SocialStillMarks | null };

function readStoredFrames(
  value: unknown,
  path: string | null,
  ms: number | null
): ReviewFrame[] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const frames = (value as { frames?: unknown }).frames;
    if (Array.isArray(frames)) {
      const read: ReviewFrame[] = [];
      for (const item of frames) {
        if (!item || typeof item !== 'object') continue;
        const row = item as { path?: unknown; ms?: unknown; marks?: unknown };
        if (
          typeof row.path !== 'string' ||
          typeof row.ms !== 'number' ||
          !Number.isInteger(row.ms) ||
          row.ms < 0
        ) {
          continue;
        }
        read.push({ path: row.path, ms: row.ms, marks: storedStillMarks(row.marks) });
        if (read.length === FRAME_LIMIT) break;
      }
      if (read.length) return read;
    }
  }
  if (!path) return [];
  return [{ path, ms: ms ?? 0, marks: storedStillMarks(value) }];
}

function storedStillMarks(value: unknown): SocialStillMarks | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as { marks?: unknown; circle?: unknown; arrow?: unknown };
  const source = Array.isArray(row.marks)
    ? row.marks.map((item) => readMark(item))
    : [readLegacyCircle(row.circle), readLegacyArrow(row.arrow)];
  const marks: SocialStillMark[] = [];
  for (const mark of source) {
    if (!mark) continue;
    marks.push(mark);
    if (marks.length === STILL_MARK_LIMIT) break;
  }
  return marks.length ? { marks } : null;
}

function stillMarksFromInput(value: SocialStillMarks | null | undefined): SocialStillMarks | null {
  if (!value) return null;
  if (!Array.isArray(value.marks) || value.marks.length === 0) {
    throw new ValidationError('The marks belong on a frame');
  }
  if (value.marks.length > STILL_MARK_LIMIT) throw new ValidationError('Thirty marks is the limit');
  const marks = value.marks.map((mark) => {
    const read = readMark(mark);
    if (!read) throw new ValidationError('The marks sit on the frame');
    return read;
  });
  return { marks };
}

async function signStill(path: string | null): Promise<string | null> {
  if (!path) return null;
  const signed = await adminClient()
    .storage.from(BUCKET)
    .createSignedUrl(path, DOWNLOAD_EXPIRY_SEC);
  if (signed.error || !signed.data?.signedUrl) return null;
  return signed.data.signedUrl;
}

function storedWriter(value: string | null | undefined): 'doctor' | 'editor' {
  return value === 'editor' ? 'editor' : 'doctor';
}

async function toTurn(row: TurnRow): Promise<SocialCardTurn> {
  const marks = marksForRow(row);
  const first = marks[0] ?? null;
  const frames = readStoredFrames(row.still_marks, row.still_path, row.still_ms ?? row.at_ms);
  const signed = await Promise.all(frames.map((frame) => signStill(frame.path)));
  const stills: SocialCardStill[] = [];
  frames.forEach((frame, index) => {
    const url = signed[index];
    if (!url) return;
    stills.push({ url, ms: frame.ms, marks: frame.marks });
  });
  const lead = stills[0] ?? null;
  return {
    id: row.id,
    text: row.body,
    atMs: first?.atMs ?? row.at_ms,
    endMs: first?.endMs ?? row.end_ms,
    atIndex: first?.atIndex ?? row.at_index ?? null,
    marks,
    scrapId: row.scrap_id,
    stillUrl: lead?.url ?? null,
    stillMs: row.still_path ? (row.still_ms ?? row.at_ms ?? null) : null,
    stillMarks: lead?.marks ?? null,
    stills,
    createdAt: row.created_at,
    writer: storedWriter(row.writer),
    cut: typeof row.cut === 'number' ? row.cut : null,
  };
}

function assertStillPath(doctorId: string, cardId: string, stillPath: string): string {
  const path = stillPath.trim();
  const prefix = `${doctorId}/${cardId}/`;
  if (!path.startsWith(prefix) || path.includes('..') || !path.toLowerCase().endsWith('.jpg')) {
    throw new ValidationError('That still is not on this card');
  }
  return path;
}

type ReviewTurnInput = {
  text: string;
  atMs?: number | null;
  endMs?: number | null;
  atIndex?: number | null;
  marks?: SocialCardMark[] | null;
  scrapId?: string | null;
  stillPath?: string | null;
  stillMs?: number | null;
  stillMarks?: SocialStillMarks | null;
  stills?: { stillPath: string; stillMs: number; stillMarks?: SocialStillMarks | null }[] | null;
  writer?: string | null;
};

async function readCardTurns(
  cardId: string,
  doctorId: string,
  correlationId: string,
  after?: string
): Promise<SocialCardTurn[]> {
  let query = adminClient()
    .from('social_card_turns')
    .select(TURN_COLUMNS)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (after) query = query.gte('created_at', after);
  const { data, error } = await query.order('created_at', { ascending: true });
  if (error) handleSupabaseError(error, correlationId);
  const rows = (data ?? []) as TurnRow[];
  return Promise.all(rows.map((row) => toTurn(row)));
}

const EMPTY_READS: SocialCardReads = { doctor: null, editor: null };

function earlierIso(left: string, right: string): string {
  return new Date(left).getTime() <= new Date(right).getTime() ? left : right;
}

async function readCardReads(
  cardId: string,
  doctorId: string,
  correlationId: string
): Promise<SocialCardReads> {
  const { data, error } = await adminClient()
    .from('social_card_reads')
    .select('reader, read_at')
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .order('read_at', { ascending: true });
  if (error) handleSupabaseError(error, correlationId);
  const reads: SocialCardReads = { ...EMPTY_READS };
  for (const row of (data ?? []) as { reader?: string; read_at?: string }[]) {
    if ((row.reader === 'doctor' || row.reader === 'editor') && row.read_at) {
      reads[row.reader] = row.read_at;
    }
  }
  return reads;
}

async function newestTurnAt(
  cardId: string,
  doctorId: string,
  correlationId: string
): Promise<string | null> {
  const { data, error } = await adminClient()
    .from('social_card_turns')
    .select('created_at')
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const at = (data as { created_at?: string } | null)?.created_at;
  return at ?? null;
}

async function markCardRead(
  cardId: string,
  doctorId: string,
  reader: 'doctor' | 'editor',
  at: string,
  correlationId: string
): Promise<SocialCardReads> {
  const newest = await newestTurnAt(cardId, doctorId, correlationId);
  const current = await readCardReads(cardId, doctorId, correlationId);
  if (!newest) return current;
  const clamped = earlierIso(at, newest);
  const stored = current[reader];
  if (stored && new Date(stored).getTime() >= new Date(clamped).getTime()) return current;
  const { error } = await adminClient()
    .from('social_card_reads')
    .upsert(
      [
        {
          card_id: cardId,
          doctor_id: doctorId,
          reader,
          read_at: clamped,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: 'card_id,reader', defaultToNull: false }
    );
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(
    correlationId,
    doctorId,
    stored ? 'update' : 'create',
    'social_card_read',
    cardId,
    ['read_at']
  );
  return { ...current, [reader]: clamped };
}

async function saveReviewTurn(
  doctorId: string,
  cardId: string,
  input: ReviewTurnInput,
  writer: 'doctor' | 'editor',
  correlationId: string
): Promise<SocialCardTurn> {
  const text = input.text.trim();
  const marks = marksFromInput(text, input);
  const first = marks?.[0] ?? null;
  const requested =
    input.stills && input.stills.length > 0
      ? input.stills
      : input.stillPath
        ? [
            {
              stillPath: input.stillPath,
              stillMs: input.stillMs ?? input.atMs ?? first?.atMs ?? Number.NaN,
              stillMarks: input.stillMarks,
            },
          ]
        : [];
  if (!requested.length && (input.stillMs != null || input.stillMarks != null)) {
    throw new ValidationError('The marks belong on a frame');
  }
  if (requested.length > FRAME_LIMIT) throw new ValidationError('Six frames is the limit');
  const frames: ReviewFrame[] = [];
  for (const item of requested) {
    const path = assertStillPath(doctorId, cardId, item.stillPath);
    if (!Number.isInteger(item.stillMs) || item.stillMs < 0) {
      throw new ValidationError('A still needs a moment');
    }
    frames.push({ path, ms: item.stillMs, marks: stillMarksFromInput(item.stillMarks) });
    await assertObjectExists(path);
  }
  const lead = frames[0] ?? null;
  if (input.scrapId) {
    const scrap = await adminClient()
      .from('social_card_scraps')
      .select('id')
      .eq('id', input.scrapId)
      .eq('card_id', cardId)
      .eq('doctor_id', doctorId)
      .maybeSingle();
    if (scrap.error) handleSupabaseError(scrap.error, correlationId);
    if (!scrap.data) throw new ValidationError('That file is not on this card');
  }
  const cut = await currentCutNo(cardId, doctorId, correlationId);
  const { data, error } = await adminClient()
    .from('social_card_turns')
    .insert({
      doctor_id: doctorId,
      card_id: cardId,
      body: text,
      at_ms: first?.atMs ?? null,
      end_ms: first?.endMs ?? null,
      at_index: first?.atIndex ?? null,
      marks,
      scrap_id: input.scrapId ?? null,
      still_path: lead?.path ?? null,
      still_ms: lead?.ms ?? null,
      still_marks: frames.length > 1 ? { frames } : (lead?.marks ?? null),
      writer,
      ...(cut != null ? { cut } : {}),
    })
    .select(TURN_COLUMNS)
    .single();
  if (error || !data) {
    if (error) handleSupabaseError(error, correlationId);
    throw new InternalError('Could not save the message');
  }
  const saved = data as TurnRow;
  await logDataModification(correlationId, doctorId, 'create', 'social_card_turn', cardId, ['turn']);
  return toTurn(saved);
}

export async function listSocialCardTurns(
  id: string,
  correlationId: string,
  doctorId: string,
  after?: string
): Promise<SocialCardThread> {
  await loadOwned(id, doctorId, correlationId);
  const [turns, reads] = await Promise.all([
    readCardTurns(id, doctorId, correlationId, after),
    readCardReads(id, doctorId, correlationId),
  ]);
  return { turns, reads };
}

export async function markSocialCardRead(
  id: string,
  at: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCardReads> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.stage !== 'making' || current.handoff !== 'with_editor') {
    throw new ValidationError('Hand the card over before writing');
  }
  return markCardRead(id, doctorId, 'doctor', at, correlationId);
}

export async function addSocialCardTurn(
  id: string,
  input: ReviewTurnInput,
  correlationId: string,
  doctorId: string
): Promise<SocialCardTurn> {
  if (input.writer != null && input.writer !== 'doctor') {
    throw new ValidationError('Only the doctor can write');
  }
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.stage !== 'making' || current.handoff !== 'with_editor') {
    throw new ValidationError('Hand the card over before writing');
  }
  return saveReviewTurn(doctorId, id, input, 'doctor', correlationId);
}

async function writeFrameMarks(
  doctorId: string,
  cardId: string,
  turnId: string,
  index: number,
  stillMarks: SocialStillMarks | null,
  correlationId: string,
  caller: MarkAuthor
): Promise<SocialCardTurn> {
  const { data, error } = await adminClient()
    .from('social_card_turns')
    .select(TURN_COLUMNS)
    .eq('id', turnId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  const row = data as TurnRow;
  const frames = readStoredFrames(row.still_marks, row.still_path ?? null, row.still_ms ?? null);
  if (index < 0 || index >= frames.length) {
    throw new ValidationError('That frame is not on this line');
  }
  const incoming = stillMarksFromInput(stillMarks);
  const marks = mergeOwnedMarks(
    frames[index]?.marks?.marks ?? [],
    incoming?.marks ?? null,
    caller,
    storedWriter(row.writer)
  );
  const packed = marks ? { marks } : null;
  const next = frames.map((frame, at) => (at === index ? { ...frame, marks: packed } : frame));
  const stored = next.length > 1 ? { frames: next } : (next[0]?.marks ?? null);
  const saved = await adminClient()
    .from('social_card_turns')
    .update({ still_marks: stored })
    .eq('id', turnId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .select(TURN_COLUMNS)
    .maybeSingle();
  if (saved.error) handleSupabaseError(saved.error, correlationId);
  if (!saved.data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'update', 'social_card_turn', cardId, [
    'still_marks',
  ]);
  return toTurn(saved.data as TurnRow);
}

/** Replace the drawing on one frame of a line already in the thread. */
export async function updateSocialCardFrameMarks(
  id: string,
  turnId: string,
  index: number,
  stillMarks: SocialStillMarks | null,
  correlationId: string,
  doctorId: string
): Promise<SocialCardTurn> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.stage !== 'making' || current.handoff !== 'with_editor') {
    throw new ValidationError('Hand the card over before writing');
  }
  return writeFrameMarks(doctorId, id, turnId, index, stillMarks, correlationId, 'doctor');
}

export async function deleteSocialCard(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<void> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.deleted_at) throw new NotFoundError('Social card not found');
  const { data, error } = await adminClient()
    .from('social_cards')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .select('id')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'delete', RESOURCE, id, ['deleted_at']);
}

export async function purgeBinnedSocialCard(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<void> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (!current.deleted_at) throw new NotFoundError('Social card not found');
  await destroyCard(current.id, current.file_path, doctorId, correlationId);
}

export async function emptySocialBin(correlationId: string, doctorId: string): Promise<void> {
  const { data, error } = await adminClient()
    .from('social_cards')
    .select('id, file_path, deleted_at')
    .eq('doctor_id', doctorId);
  if (error) handleSupabaseError(error, correlationId);
  const binned = (
    (data ?? []) as { id: string; file_path: string | null; deleted_at: string | null }[]
  ).filter((row) => Boolean(row.deleted_at));
  for (const row of binned) {
    await destroyCard(row.id, row.file_path, doctorId, correlationId);
  }
}

export async function restoreSocialCard(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (!current.deleted_at) throw new NotFoundError('Social card not found');
  const data = await updateOwnedCard(id, doctorId, { deleted_at: null }, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'update', RESOURCE, id, ['deleted_at']);
  return toCard(data);
}

export async function duplicateSocialCard(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.deleted_at) throw new NotFoundError('Social card not found');
  const stage: SocialCardBoardStage =
    current.stage === 'chosen' || current.stage === 'making'
      ? current.stage
      : current.stage === 'ready' || current.stage === 'posted'
        ? 'making'
        : 'thoughts';
  return createSocialCard(
    {
      title: current.title,
      stage,
      format: current.format,
      topic: current.topic,
      words: wordsForCopy(current.words),
      sourceUrl: current.source_url,
    },
    correlationId,
    doctorId
  );
}

export async function createSocialCardUpload(
  contentType: string,
  correlationId: string,
  doctorId: string
): Promise<{ path: string; token: string }> {
  return mintUpload(doctorId, null, contentType, correlationId);
}

export async function createSocialCardFileUpload(
  id: string,
  contentType: string,
  correlationId: string,
  doctorId: string
): Promise<{ path: string; token: string }> {
  const card = await loadOwned(id, doctorId, correlationId);
  assertMediaUpload(card.format, assertContentType(contentType));
  return mintUpload(doctorId, id, contentType, correlationId);
}

export async function attachSocialCardFile(
  id: string,
  filePath: string,
  correlationId: string,
  doctorId: string,
  asDoctorFile = true
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  assertObjectKey(filePath, doctorId, id);
  await assertObjectExists(filePath);
  assertCardMedia(current.format, filePath);

  const { data, error } = await adminClient()
    .from('social_cards')
    .update({
      file_path: filePath,
      words: withPictures(current.words, readFrameStore(current.words), crypto.randomUUID()),
    })
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .select('*')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');

  if (current.file_path && current.file_path !== filePath) {
    await removeObject(current.file_path);
  }
  const card = toCard(data as SocialCardRow);
  await logDataModification(correlationId, doctorId, 'update', RESOURCE, card.id, ['file_path']);
  await noteCardFile(current, correlationId);
  if (
    asDoctorFile &&
    current.stage === 'making' &&
    current.handoff === 'with_editor' &&
    current.file_path !== filePath
  ) {
    const steps = await readRoundSteps(id, doctorId, correlationId);
    await writeRoundStep(
      doctorId,
      id,
      current.editor_staff_id ?? null,
      { handoffNo: currentHandoffNo(steps), step: 'doctor_file', actor: 'doctor' },
      correlationId
    );
  }
  return withRound(card, doctorId, correlationId);
}

export async function removeSocialCardFile(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (!current.file_path) throw new ValidationError('This card has no file');
  const stored = readFrameStore(current.words);
  const next = stored[0];
  if (next) {
    const { data, error } = await adminClient()
      .from('social_cards')
      .update({
        file_path: next.path,
        words: withPictures(current.words, stored.slice(1), next.id),
      })
      .eq('id', id)
      .eq('doctor_id', doctorId)
      .select('*')
      .maybeSingle();
    if (error) handleSupabaseError(error, correlationId);
    if (!data) throw new NotFoundError('Social card not found');
    await removeObject(current.file_path);
    const card = toCard(data as SocialCardRow);
    await logDataModification(correlationId, doctorId, 'update', RESOURCE, card.id, ['file_path']);
    await noteCardFile(current, correlationId);
    return card;
  }
  const stage: SocialCardStage = current.stage === 'ready' ? 'making' : current.stage;

  const { data, error } = await adminClient()
    .from('social_cards')
    .update({
      file_path: null,
      stage,
      scheduled_at: null,
      words: withPictures(current.words, [], null),
    })
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .select('*')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');

  await removeObject(current.file_path);
  const card = toCard(data as SocialCardRow);
  await logDataModification(correlationId, doctorId, 'update', RESOURCE, card.id, [
    'file_path',
    'stage',
    'scheduled_at',
  ]);
  await noteCardFile(current, correlationId);
  if (stage !== current.stage) {
    await noteHandedChanges(current, { stage }, correlationId);
  }
  return card;
}

export async function getSocialPagePath(
  doctorId: string,
  correlationId: string
): Promise<string | null> {
  const { data, error } = await adminClient()
    .from('doctor_settings')
    .select('public_slug')
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const slug = (data as { public_slug?: string | null } | null)?.public_slug?.trim() ?? '';
  if (!slug || !isPublicSlugShape(slug)) return null;
  return `/d/${slug}`;
}

export async function ensureSocialCardLink(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.link_code) return toCard(current);
  const data = await updateOwnedCard(
    id,
    doctorId,
    { link_code: newSocialCardCode() },
    correlationId
  );
  if (!data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'update', RESOURCE, data.id, ['link_code']);
  return toCard(data);
}

export async function findSocialCardLink(
  code: string,
  correlationId: string
): Promise<{ cardId: string; doctorId: string } | null> {
  if (!isSocialCardCode(code)) return null;
  const { data, error } = await adminClient()
    .from('social_cards')
    .select('id, doctor_id, deleted_at')
    .eq('link_code', code)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as { id?: string; doctor_id?: string; deleted_at?: string | null } | null;
  if (!row?.id || !row.doctor_id || row.deleted_at) return null;
  return { cardId: row.id, doctorId: row.doctor_id };
}

export async function recordSocialCardVisit(
  code: string | undefined,
  doctorId: string,
  correlationId: string,
  appointmentId?: string
): Promise<void> {
  const raw = code?.trim() ?? '';
  if (!isSocialCardCode(raw)) return;
  try {
    const admin = adminClient();
    const { data, error } = await admin
      .from('social_cards')
      .select('id, visit_count')
      .eq('link_code', raw)
      .eq('doctor_id', doctorId)
      .maybeSingle();
    if (error) {
      logger.warn({ correlationId, errorCode: error.code }, 'social_card_visit_count_failed');
      return;
    }
    const found = data as { id?: string; visit_count?: number } | null;
    if (!found?.id) return;
    const { error: updateError } = await admin
      .from('social_cards')
      .update({ visit_count: (found.visit_count ?? 0) + 1 })
      .eq('id', found.id)
      .eq('doctor_id', doctorId);
    if (updateError) {
      logger.warn({ correlationId, errorCode: updateError.code }, 'social_card_visit_count_failed');
      return;
    }
    await logDataModification(correlationId, doctorId, 'update', RESOURCE, found.id, [
      'visit_count',
    ]);
    const zone = await getDoctorTimezone(doctorId);
    const bookedOn = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const row: Record<string, string> = {
      doctor_id: doctorId,
      card_id: found.id,
      booked_on: bookedOn,
    };
    if (appointmentId) row.appointment_id = appointmentId;
    const inserted = await admin.from('social_card_link_bookings').insert(row);
    if (
      inserted.error &&
      inserted.error.code !== '23505' &&
      inserted.error.code !== 'PGRST205' &&
      inserted.error.code !== '42P01'
    ) {
      logger.warn(
        { correlationId, errorCode: inserted.error.code },
        'social_card_visit_day_failed'
      );
    }
  } catch {
    logger.warn({ correlationId }, 'social_card_visit_count_failed');
  }
}

export async function rememberSentPost(
  doctorId: string,
  cardId: string,
  mediaId: string,
  jpeg: Buffer | null,
  correlationId: string
): Promise<void> {
  try {
    const admin = adminClient();
    const patch: Record<string, string> = {};
    if (mediaId) patch.instagram_media_id = mediaId;
    let thumbKey = '';
    if (jpeg && jpeg.length > 0) {
      thumbKey = `${doctorId}/${cardId}/thumb.jpg`;
      const uploaded = await admin.storage.from(BUCKET).upload(thumbKey, jpeg, {
        contentType: 'image/jpeg',
        upsert: true,
      });
      if (!uploaded.error) patch.thumb_path = thumbKey;
      else thumbKey = '';
    }
    if (Object.keys(patch).length === 0) return;
    const { error } = await admin
      .from('social_cards')
      .update(patch)
      .eq('id', cardId)
      .eq('doctor_id', doctorId);
    if (error && (error.code === 'PGRST204' || error.code === '42703')) {
      if (thumbKey) await admin.storage.from(BUCKET).remove([thumbKey]);
      return;
    }
    if (error)
      logger.warn(
        { correlationId, errorCode: error.code },
        'social card publish: post id not saved'
      );
  } catch {
    logger.warn({ correlationId }, 'social card publish: post id not saved');
  }
}

const SCRAP_CAP = 10;

type ScrapRow = { id?: string; card_id?: string; file_path?: string; position?: number };

async function scrapIndex(doctorId: string): Promise<Map<string, SocialScrap[]>> {
  const map = new Map<string, SocialScrap[]>();
  const { data, error } = await adminClient()
    .from('social_card_scraps')
    .select('id, card_id, file_path, position')
    .eq('doctor_id', doctorId);
  if (error || !Array.isArray(data)) return map;
  const rows = (data as ScrapRow[])
    .filter((row): row is Required<Pick<ScrapRow, 'id' | 'card_id' | 'file_path'>> & ScrapRow =>
      Boolean(row.card_id && row.id && row.file_path)
    )
    .sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
  for (const row of rows) {
    const list = map.get(row.card_id) ?? [];
    list.push({
      id: row.id,
      fileKind: fileKindFromPath(row.file_path),
      postable: isPostablePath(row.file_path),
      face: faceFromPath(row.file_path),
    });
    map.set(row.card_id, list);
  }
  return map;
}

async function removeScrapObjects(cardId: string): Promise<void> {
  const { data, error } = await adminClient()
    .from('social_card_scraps')
    .select('file_path, card_id')
    .eq('card_id', cardId);
  if (error || !Array.isArray(data)) return;
  for (const row of data as ScrapRow[]) {
    if (row.card_id !== cardId || !row.file_path) continue;
    try {
      await removeObject(row.file_path);
    } catch {
      // The row goes with the card. The next purge can retry the object.
    }
  }
}

function scrapMeta(id: string, filePath: string): SocialScrap {
  return {
    id,
    fileKind: fileKindFromPath(filePath),
    postable: isPostablePath(filePath),
    face: faceFromPath(filePath),
  };
}

export async function addSocialCardScrap(
  id: string,
  filePath: string,
  correlationId: string,
  doctorId: string
): Promise<SocialScrap> {
  const card = await loadOwned(id, doctorId, correlationId);
  const scrapKind = fileKindFromPath(filePath);
  if (
    (card.format === 'post' || card.format === 'reel' || card.format === 'story') &&
    scrapKind !== 'photo' &&
    scrapKind !== 'video'
  ) {
    throw new ValidationError('Use a photo or a video');
  }
  const existing = await adminClient()
    .from('social_card_scraps')
    .select('file_path')
    .eq('card_id', id)
    .eq('doctor_id', doctorId);
  const rows = Array.isArray(existing.data) ? (existing.data as ScrapRow[]) : [];
  const kind = fileKindFromPath(filePath);
  const sameKind = rows.filter((row) => fileKindFromPath(row.file_path ?? null) === kind).length;
  const piece = kind && fileKindFromPath(card.file_path) === kind ? 1 : 0;
  if (kind && sameKind + piece >= SCRAP_CAP) throw new ValidationError('The pile is full');
  assertObjectKey(filePath, doctorId, id);
  await assertObjectExists(filePath);
  const { data, error } = await adminClient()
    .from('social_card_scraps')
    .insert({
      doctor_id: doctorId,
      card_id: id,
      file_path: filePath,
      position: rows.length,
    })
    .select('id, file_path')
    .single();
  if (error || !data) throw new InternalError('Could not keep the file');
  const saved = data as { id: string; file_path: string };
  await logDataModification(correlationId, doctorId, 'create', 'social_card_scrap', saved.id, [
    'file_path',
  ]);
  return scrapMeta(saved.id, saved.file_path);
}

export async function removeSocialCardScrap(
  id: string,
  scrapId: string,
  correlationId: string,
  doctorId: string
): Promise<void> {
  await loadOwned(id, doctorId, correlationId);
  const { data, error } = await adminClient()
    .from('social_card_scraps')
    .select('id, file_path, card_id')
    .eq('id', scrapId)
    .eq('card_id', id)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as ScrapRow | null;
  if (!row?.id || !row.file_path || row.card_id !== id)
    throw new NotFoundError('Social card file not found');
  const { error: deleteError } = await adminClient()
    .from('social_card_scraps')
    .delete()
    .eq('id', scrapId)
    .eq('doctor_id', doctorId);
  if (deleteError) handleSupabaseError(deleteError, correlationId);
  await removeObject(row.file_path);
  await logDataModification(correlationId, doctorId, 'delete', 'social_card_scrap', scrapId, [
    'file_path',
  ]);
}

export async function getSocialCardScrapUrl(
  id: string,
  scrapId: string,
  correlationId: string,
  doctorId: string
): Promise<{ downloadUrl: string }> {
  await loadOwned(id, doctorId, correlationId);
  const { data, error } = await adminClient()
    .from('social_card_scraps')
    .select('id, file_path, card_id')
    .eq('id', scrapId)
    .eq('card_id', id)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as ScrapRow | null;
  if (!row?.file_path || row.card_id !== id) throw new NotFoundError('Social card file not found');
  const signed = await adminClient()
    .storage.from(BUCKET)
    .createSignedUrl(row.file_path, DOWNLOAD_EXPIRY_SEC);
  if (signed.error || !signed.data?.signedUrl) throw new InternalError('Could not open the file');
  await logDataAccess(correlationId, doctorId, 'social_card_scrap', scrapId);
  return { downloadUrl: signed.data.signedUrl };
}

const BROWSER_VIDEO = new Set(['mp4', 'webm']);

function needsBrowserCopy(filePath: string): boolean {
  return fileKindFromPath(filePath) === 'video' && !BROWSER_VIDEO.has(extensionOf(filePath));
}

async function signStoredFile(filePath: string): Promise<string> {
  const { data, error } = await adminClient()
    .storage.from(BUCKET)
    .createSignedUrl(filePath, DOWNLOAD_EXPIRY_SEC);
  if (error || !data?.signedUrl) throw new InternalError('Could not open the file');
  return data.signedUrl;
}

/** A .mov stays on the card as an MP4 so the preview can play it. */
async function playableFilePath(
  current: SocialCardRow,
  correlationId: string,
  doctorId: string
): Promise<string> {
  const filePath = current.file_path;
  if (!filePath || !needsBrowserCopy(filePath)) return filePath ?? '';
  const storage = adminClient().storage.from(BUCKET);
  try {
    const downloaded = await storage.download(filePath);
    if (downloaded.error || !downloaded.data) return filePath;
    const mp4 = await toPlayableMp4(Buffer.from(await downloaded.data.arrayBuffer()));
    const next = `${doctorId}/${current.id}/${randomUUID()}.mp4`;
    const uploaded = await storage.upload(next, mp4, {
      contentType: 'video/mp4',
      upsert: false,
    });
    if (uploaded.error) return filePath;
    const fresh = await loadOwned(current.id, doctorId, correlationId);
    if (fresh.file_path !== filePath) {
      await removeObject(next);
      return fresh.file_path ?? filePath;
    }
    const updated = await adminClient()
      .from('social_cards')
      .update({ file_path: next })
      .eq('id', current.id)
      .eq('doctor_id', doctorId);
    if (updated.error) {
      await removeObject(next);
      return filePath;
    }
    try {
      await removeObject(filePath);
    } catch {
      // The playable copy is already the card file.
    }
    await logDataModification(correlationId, doctorId, 'update', RESOURCE, current.id, [
      'file_path',
    ]);
    return next;
  } catch {
    logger.warn({ correlationId }, 'social_card_video_copy_failed');
    return filePath;
  }
}

export async function getSocialCardFileUrl(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<{ downloadUrl: string }> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (!current.file_path) throw new NotFoundError('Social card file not found');
  const filePath = await playableFilePath(current, correlationId, doctorId);
  const downloadUrl = await signStoredFile(filePath);
  await logDataAccess(correlationId, doctorId, 'social_card_file', id);
  return { downloadUrl };
}

function isCarouselPhoto(filePath: string): boolean {
  return ['jpg', 'jpeg', 'png', 'webp'].includes(extensionOf(filePath));
}

async function removeStoredFrames(words: SocialCardWords | null | undefined): Promise<void> {
  for (const frame of readFrameStore(words)) {
    try {
      await removeObject(frame.path);
    } catch {
      // The card is going away. The next purge can retry the object.
    }
  }
}

async function saveFrames(
  current: SocialCardRow,
  filePath: string | null,
  frames: StoredFrame[],
  fileId: string | null,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const patch: Record<string, unknown> = {
    words: withPictures(current.words, frames, fileId),
  };
  if (filePath) patch.file_path = filePath;
  const { data, error } = await adminClient()
    .from('social_cards')
    .update(patch)
    .eq('id', current.id)
    .eq('doctor_id', doctorId)
    .select('*')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'update', RESOURCE, current.id, ['file_path']);
  return toCard(data as SocialCardRow);
}

export async function addSocialCardFrame(
  id: string,
  filePath: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (!current.file_path) throw new ValidationError('Add the file');
  if (!isCarouselPhoto(filePath)) throw new ValidationError('Use a JPEG, PNG, or WebP');
  const existing = readFrameStore(current.words);
  if (existing.length + 1 >= FRAME_CAP) {
    throw new ValidationError(
      current.format === 'story' ? 'A story holds ten pictures' : 'A post holds ten pictures'
    );
  }
  const fileId = readFileId(current.words) ?? crypto.randomUUID();
  assertObjectKey(filePath, doctorId, id);
  await assertObjectExists(filePath);
  return saveFrames(
    current,
    null,
    [...existing, { id: crypto.randomUUID(), path: filePath }],
    fileId,
    correlationId,
    doctorId
  );
}

export async function removeSocialCardFrame(
  id: string,
  frameId: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  const existing = readFrameStore(current.words);
  const row = existing.find((frame) => frame.id === frameId);
  if (!row) throw new NotFoundError('Social card file not found');
  const card = await saveFrames(
    current,
    null,
    existing.filter((frame) => frame.id !== frameId),
    readFileId(current.words),
    correlationId,
    doctorId
  );
  await removeObject(row.path);
  return card;
}

export async function orderSocialCardFrames(
  id: string,
  ids: string[],
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (!current.file_path) throw new ValidationError('Add the file');
  const existing = readFrameStore(current.words);
  const fileId = readFileId(current.words) ?? crypto.randomUUID();
  const pictures = [{ id: fileId, path: current.file_path }, ...existing];
  const known = new Map(pictures.map((picture) => [picture.id, picture.path]));
  const canonical = ids.map((slot) => (slot === 'piece' ? fileId : slot));
  const same =
    canonical.length === pictures.length &&
    new Set(canonical).size === canonical.length &&
    canonical.every((slot) => known.has(slot));
  if (!same) throw new ValidationError('Keep the pictures on this post');
  const ordered = canonical.map((slot) => ({ id: slot, path: known.get(slot) ?? '' }));
  if (ordered.some((picture) => !picture.path))
    throw new ValidationError('Keep the pictures on this post');
  const first = ordered[0];
  if (!first) throw new ValidationError('Keep the pictures on this post');
  return saveFrames(current, first.path, ordered.slice(1), first.id, correlationId, doctorId);
}

export async function getSocialCardFrameUrl(
  id: string,
  frameId: string,
  correlationId: string,
  doctorId: string
): Promise<{ downloadUrl: string }> {
  const current = await loadOwned(id, doctorId, correlationId);
  const row = readFrameStore(current.words).find((frame) => frame.id === frameId);
  if (!row) throw new NotFoundError('Social card file not found');
  const signed = await adminClient()
    .storage.from(BUCKET)
    .createSignedUrl(row.path, DOWNLOAD_EXPIRY_SEC);
  if (signed.error || !signed.data?.signedUrl) throw new InternalError('Could not open the file');
  await logDataAccess(correlationId, doctorId, 'social_card_frame', frameId);
  return { downloadUrl: signed.data.signedUrl };
}

export type EditorCardSummary = {
  id: string;
  title: string;
  hasFile: boolean;
  /** The doctor’s lines after this editor’s read time. */
  unread: number;
  /** Present once this card has a timeline step. */
  round?: SocialCardRound;
};

async function activeEditorLink(
  staffUserId: string,
  correlationId: string
): Promise<ClinicStaffLink> {
  const link = await findStaffLink(staffUserId, correlationId);
  if (!link || link.role !== EDITOR_ROLE) {
    throw new ForbiddenError('Staff account is not linked to a practice');
  }
  if (link.status === 'suspended') {
    throw new ForbiddenError('Staff access has been suspended');
  }
  return link;
}

type HandedRow = {
  id: string;
  doctor_id: string;
  title: string;
  stage: string;
  handoff: string | null;
  editor_staff_id: string | null;
  file_path: string | null;
  deleted_at: string | null;
};

function isHandedTo(row: HandedRow, staffId: string): boolean {
  return (
    !row.deleted_at &&
    row.editor_staff_id === staffId &&
    row.stage === 'making' &&
    row.handoff === 'with_editor'
  );
}

function assertEditorPower(link: ClinicStaffLink, power: EditorPower): void {
  if (!editorPowersFromStored(link.capabilities).includes(power)) {
    throw new ForbiddenError('That part of the card is locked');
  }
}

async function handedCard(
  staffUserId: string,
  cardId: string,
  correlationId: string,
  power?: EditorPower
): Promise<HandedRow> {
  const link = await activeEditorLink(staffUserId, correlationId);
  if (power) assertEditorPower(link, power);
  const { data, error } = await adminClient()
    .from('social_cards')
    .select('id, doctor_id, title, stage, handoff, editor_staff_id, file_path, deleted_at')
    .eq('id', cardId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as HandedRow | null;
  if (!row || !isHandedTo(row, link.id)) throw new NotFoundError('Social card not found');
  return row;
}

const CHANGE_LIMIT = 30;
const CARD_CHANGE_LIMIT = 150;
const CHANGE_COLUMNS =
  'id, body, added_by, turn_id, at_ms, end_ms, still_index, done_by, done_at, cut, round, created_at';

type ChangeAuthor = 'doctor' | 'editor';

type ChangeRow = {
  id: string;
  body: string;
  added_by: ChangeAuthor;
  turn_id: string | null;
  at_ms: number | null;
  end_ms: number | null;
  still_index: number | null;
  done_by: ChangeAuthor | null;
  done_at: string | null;
  cut: number | null;
  round?: number | null;
  created_at: string;
};

export type SocialCardChange = {
  id: string;
  text: string;
  by: ChangeAuthor;
  turnId: string | null;
  atMs: number | null;
  endMs: number | null;
  stillIndex: number | null;
  doneBy: ChangeAuthor | null;
  doneAt: string | null;
  cut: number | null;
  /** Empty while the row is a draft. 0 is the brief. */
  round: number | null;
  createdAt: string;
};

function toChange(row: ChangeRow): SocialCardChange {
  return {
    id: row.id,
    text: row.body,
    by: row.added_by === 'editor' ? 'editor' : 'doctor',
    turnId: row.turn_id,
    atMs: row.at_ms,
    endMs: row.end_ms,
    stillIndex: row.still_index,
    doneBy: row.done_by,
    doneAt: row.done_at,
    cut: row.cut,
    round: typeof row.round === 'number' ? row.round : null,
    createdAt: row.created_at,
  };
}

function sortChanges(rows: ChangeRow[]): ChangeRow[] {
  return [...rows].sort((a, b) => {
    const left = a.cut ?? -1;
    const right = b.cut ?? -1;
    if (left !== right) return left - right;
    if (a.created_at < b.created_at) return -1;
    if (a.created_at > b.created_at) return 1;
    return 0;
  });
}

async function requireDoctorChanges(
  cardId: string,
  doctorId: string,
  correlationId: string
): Promise<void> {
  const current = await loadOwned(cardId, doctorId, correlationId);
  if (current.stage !== 'making' || current.handoff !== 'with_editor') {
    throw new ValidationError('Hand the card over before writing');
  }
}

async function readChanges(
  cardId: string,
  doctorId: string,
  correlationId: string
): Promise<SocialCardChange[]> {
  const { data, error } = await adminClient()
    .from('social_card_changes')
    .select(CHANGE_COLUMNS)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (error) handleSupabaseError(error, correlationId);
  return sortChanges((data ?? []) as ChangeRow[]).map(toChange);
}

async function loadChange(
  cardId: string,
  doctorId: string,
  changeId: string,
  correlationId: string
): Promise<ChangeRow> {
  const { data, error } = await adminClient()
    .from('social_card_changes')
    .select(CHANGE_COLUMNS)
    .eq('id', changeId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  return data as ChangeRow;
}

function assertCurrent(row: ChangeRow): void {
  if (row.cut != null) throw new ValidationError('That change is already folded');
}

function assertDraft(row: ChangeRow): void {
  assertCurrent(row);
  if (row.round != null) throw new ValidationError('That change was already sent');
}

function assertAuthor(row: ChangeRow, caller: ChangeAuthor): void {
  if (row.added_by !== caller) throw new ValidationError('That change is not yours');
}

async function copiedTurn(
  cardId: string,
  doctorId: string,
  turnId: string,
  correlationId: string
): Promise<{ turn_id: string; at_ms: number | null; end_ms: number | null; still_index: number | null }> {
  const { data, error } = await adminClient()
    .from('social_card_turns')
    .select(TURN_COLUMNS)
    .eq('id', turnId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new ValidationError('That line is not on this card');
  const row = data as TurnRow;
  const frames = readStoredFrames(row.still_marks, row.still_path ?? null, row.still_ms ?? row.at_ms);
  return {
    turn_id: turnId,
    at_ms: row.at_ms,
    end_ms: row.end_ms,
    still_index: frames.length === 1 ? 0 : null,
  };
}

async function insertChange(
  cardId: string,
  doctorId: string,
  caller: ChangeAuthor,
  text: string,
  turnId: string | undefined,
  correlationId: string
): Promise<SocialCardChange> {
  const owned = await adminClient()
    .from('social_cards')
    .select('file_path')
    .eq('id', cardId)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (owned.error) handleSupabaseError(owned.error, correlationId);
  const hasFile = Boolean((owned.data as { file_path?: string | null } | null)?.file_path);
  const round = await currentRowRound(cardId, doctorId, hasFile, correlationId);
  const counted = await adminClient()
    .from('social_card_changes')
    .select('id', { count: 'exact', head: true })
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (counted.error) handleSupabaseError(counted.error, correlationId);
  if ((counted.count ?? 0) >= CARD_CHANGE_LIMIT) {
    throw new ValidationError('150 changes is the limit');
  }
  const inRoundQuery = adminClient()
    .from('social_card_changes')
    .select('id', { count: 'exact', head: true })
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  const inRound =
    round == null ? await inRoundQuery.is('round', null) : await inRoundQuery.eq('round', round);
  if (inRound.error) handleSupabaseError(inRound.error, correlationId);
  if ((inRound.count ?? 0) >= CHANGE_LIMIT) {
    throw new ValidationError('30 changes is the limit');
  }
  const anchor = turnId ? await copiedTurn(cardId, doctorId, turnId, correlationId) : null;
  const { data, error } = await adminClient()
    .from('social_card_changes')
    .insert({
      card_id: cardId,
      doctor_id: doctorId,
      body: text,
      added_by: caller,
      turn_id: anchor?.turn_id ?? null,
      at_ms: anchor?.at_ms ?? null,
      end_ms: anchor?.end_ms ?? null,
      still_index: anchor?.still_index ?? null,
      round,
    })
    .select(CHANGE_COLUMNS)
    .single();
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(correlationId, doctorId, 'create', 'social_card_change', cardId, [
    'change',
  ]);
  return toChange(data as ChangeRow);
}

export async function listSocialCardChanges(
  cardId: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCardChange[]> {
  await requireDoctorChanges(cardId, doctorId, correlationId);
  return readChanges(cardId, doctorId, correlationId);
}

export async function addSocialCardChange(
  cardId: string,
  text: string,
  turnId: string | undefined,
  correlationId: string,
  doctorId: string
): Promise<SocialCardChange> {
  await requireDoctorChanges(cardId, doctorId, correlationId);
  return insertChange(cardId, doctorId, 'doctor', text, turnId, correlationId);
}

export async function rewordSocialCardChange(
  cardId: string,
  changeId: string,
  text: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCardChange> {
  await requireDoctorChanges(cardId, doctorId, correlationId);
  const current = await loadChange(cardId, doctorId, changeId, correlationId);
  assertDraft(current);
  assertAuthor(current, 'doctor');
  return writeChangeText(cardId, doctorId, changeId, text, correlationId);
}

export async function tickSocialCardChange(
  cardId: string,
  changeId: string,
  done: boolean,
  correlationId: string,
  doctorId: string
): Promise<SocialCardChange> {
  await requireDoctorChanges(cardId, doctorId, correlationId);
  const current = await loadChange(cardId, doctorId, changeId, correlationId);
  assertCurrent(current);
  return writeChangeTick(cardId, doctorId, changeId, done, 'doctor', correlationId);
}

export async function removeSocialCardChange(
  cardId: string,
  changeId: string,
  correlationId: string,
  doctorId: string
): Promise<void> {
  await requireDoctorChanges(cardId, doctorId, correlationId);
  const current = await loadChange(cardId, doctorId, changeId, correlationId);
  assertDraft(current);
  assertAuthor(current, 'doctor');
  await deleteChange(cardId, doctorId, changeId, correlationId);
}

export async function listEditorCardChanges(
  staffUserId: string,
  cardId: string,
  correlationId: string
): Promise<SocialCardChange[]> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return readChanges(card.id, card.doctor_id, correlationId);
}

export async function addEditorCardChange(
  staffUserId: string,
  cardId: string,
  text: string,
  turnId: string | undefined,
  correlationId: string
): Promise<SocialCardChange> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return insertChange(card.id, card.doctor_id, 'editor', text, turnId, correlationId);
}

export async function rewordEditorCardChange(
  staffUserId: string,
  cardId: string,
  changeId: string,
  text: string,
  correlationId: string
): Promise<SocialCardChange> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  const current = await loadChange(card.id, card.doctor_id, changeId, correlationId);
  assertDraft(current);
  assertAuthor(current, 'editor');
  return writeChangeText(card.id, card.doctor_id, changeId, text, correlationId);
}

export async function tickEditorCardChange(
  staffUserId: string,
  cardId: string,
  changeId: string,
  done: boolean,
  correlationId: string
): Promise<SocialCardChange> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  const current = await loadChange(card.id, card.doctor_id, changeId, correlationId);
  assertCurrent(current);
  return writeChangeTick(card.id, card.doctor_id, changeId, done, 'editor', correlationId);
}

export async function removeEditorCardChange(
  staffUserId: string,
  cardId: string,
  changeId: string,
  correlationId: string
): Promise<void> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  const current = await loadChange(card.id, card.doctor_id, changeId, correlationId);
  assertDraft(current);
  assertAuthor(current, 'editor');
  await deleteChange(card.id, card.doctor_id, changeId, correlationId);
}

export async function sendSocialCardRound(
  id: string,
  extra: boolean,
  correlationId: string,
  doctorId: string
): Promise<SocialCard> {
  const current = await loadOwned(id, doctorId, correlationId);
  if (current.stage !== 'making' || current.handoff !== 'with_editor') {
    throw new ValidationError('Hand the card over before writing');
  }
  const steps = await readRoundSteps(id, doctorId, correlationId);
  if (roundHolder(steps, Boolean(current.file_path)) !== 'doctor') {
    throw new ConflictError('The card is with the editor');
  }
  const listed = await adminClient()
    .from('social_card_changes')
    .select('id, round, cut')
    .eq('card_id', id)
    .eq('doctor_id', doctorId);
  if (listed.error) handleSupabaseError(listed.error, correlationId);
  const rows = (listed.data ?? []) as { round: number | null; cut: number | null }[];
  if (!rows.some((row) => row.cut == null)) {
    throw new ValidationError('Add a change first');
  }
  const handoffNo = currentHandoffNo(steps);
  const sentNos = steps
    .filter(
      (step) =>
        step.step === 'sent' && step.handoff_no === handoffNo && typeof step.step_no === 'number'
    )
    .map((step) => step.step_no as number);
  const next = sentNos.length > 0 ? Math.max(...sentNos) + 1 : 1;
  const copied = [...steps]
    .reverse()
    .find((step) => step.step === 'handed' && step.handoff_no === handoffNo)?.rounds_included;
  const past = typeof copied === 'number' && next > copied;
  if (past && !extra) throw new ConflictError('This is past the rounds included');
  const stamped = await adminClient()
    .from('social_card_changes')
    .update({ round: next })
    .eq('card_id', id)
    .eq('doctor_id', doctorId)
    .is('round', null)
    .is('cut', null);
  if (stamped.error) handleSupabaseError(stamped.error, correlationId);
  await writeRoundStep(
    doctorId,
    id,
    current.editor_staff_id ?? null,
    { handoffNo, step: 'sent', stepNo: next, extra: past, actor: 'doctor' },
    correlationId
  );
  return withRound(toCard(current), doctorId, correlationId);
}

function toTimelineStep(row: RoundStep): SocialCardTimelineStep {
  return {
    step: row.step,
    number: typeof row.step_no === 'number' ? row.step_no : null,
    requested: typeof row.requested === 'boolean' ? row.requested : null,
    extra: typeof row.extra === 'boolean' ? row.extra : null,
    who: row.actor === 'editor' ? 'editor' : 'doctor',
    when: row.created_at,
    handoff: row.handoff_no,
  };
}

export async function listSocialCardTimeline(
  id: string,
  correlationId: string,
  doctorId: string
): Promise<SocialCardTimelineStep[]> {
  await loadOwned(id, doctorId, correlationId);
  const steps = await readRoundSteps(id, doctorId, correlationId);
  return steps.map(toTimelineStep);
}

export async function listEditorCardTimeline(
  staffUserId: string,
  cardId: string,
  correlationId: string
): Promise<SocialCardTimelineStep[]> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  const steps = await readRoundSteps(card.id, card.doctor_id, correlationId);
  const handoff = currentHandoffNo(steps);
  return steps.filter((step) => step.handoff_no === handoff).map(toTimelineStep);
}

async function writeChangeText(
  cardId: string,
  doctorId: string,
  changeId: string,
  text: string,
  correlationId: string
): Promise<SocialCardChange> {
  const { data, error } = await adminClient()
    .from('social_card_changes')
    .update({ body: text })
    .eq('id', changeId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .select(CHANGE_COLUMNS)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'update', 'social_card_change', cardId, [
    'change',
  ]);
  return toChange(data as ChangeRow);
}

async function writeChangeTick(
  cardId: string,
  doctorId: string,
  changeId: string,
  done: boolean,
  caller: ChangeAuthor,
  correlationId: string
): Promise<SocialCardChange> {
  const { data, error } = await adminClient()
    .from('social_card_changes')
    .update(
      done
        ? { done_by: caller, done_at: new Date().toISOString() }
        : { done_by: null, done_at: null }
    )
    .eq('id', changeId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .select(CHANGE_COLUMNS)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Social card not found');
  await logDataModification(correlationId, doctorId, 'update', 'social_card_change', cardId, [
    'done',
  ]);
  return toChange(data as ChangeRow);
}

async function deleteChange(
  cardId: string,
  doctorId: string,
  changeId: string,
  correlationId: string
): Promise<void> {
  const { error } = await adminClient()
    .from('social_card_changes')
    .delete()
    .eq('id', changeId)
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(correlationId, doctorId, 'delete', 'social_card_change', cardId, [
    'change',
  ]);
}

type RoundStep = {
  step: string;
  step_no: number | null;
  handoff_no: number;
  rounds_included: number | null;
  extra: boolean | null;
  requested?: boolean | null;
  actor?: string | null;
  created_at: string;
};

export type SocialCardTimelineStep = {
  step: string;
  number: number | null;
  requested: boolean | null;
  extra: boolean | null;
  who: 'doctor' | 'editor';
  when: string;
  handoff: number;
};

function asRoundSteps(value: unknown): RoundStep[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is RoundStep => {
    if (!row || typeof row !== 'object') return false;
    const step = (row as { step?: unknown }).step;
    return (
      step === 'handed' ||
      step === 'cut' ||
      step === 'sent' ||
      step === 'doctor_file' ||
      step === 'ready' ||
      step === 'taken_back'
    );
  });
}

async function readRoundSteps(
  cardId: string,
  doctorId: string,
  correlationId: string
): Promise<RoundStep[]> {
  const result = await adminClient()
    .from('social_card_timeline')
    .select('step, step_no, handoff_no, rounds_included, extra, requested, actor, created_at')
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: true });
  const payload = result as { data?: unknown; error?: { code?: string; message?: string } | null };
  if (payload.error) handleSupabaseError(payload.error, correlationId);
  return asRoundSteps(payload.data);
}

function nextHandoffNo(steps: readonly RoundStep[]): number {
  return steps.reduce((max, step) => Math.max(max, step.handoff_no || 0), 0) + 1;
}

function currentHandoffNo(steps: readonly RoundStep[]): number {
  return Math.max(1, ...steps.map((step) => step.handoff_no || 0));
}

function roundHolder(steps: readonly RoundStep[], hasFile: boolean): 'doctor' | 'editor' {
  const marks = steps.filter(
    (step) => step.step === 'handed' || step.step === 'cut' || step.step === 'sent'
  );
  const last = marks[marks.length - 1];
  if (!last) return hasFile ? 'doctor' : 'editor';
  return last.step === 'cut' ? 'doctor' : 'editor';
}

function roundStatus(
  steps: readonly RoundStep[],
  hasFile: boolean,
  since: string
): SocialCardRound {
  const handoff = currentHandoffNo(steps);
  const here = steps.filter((step) => step.handoff_no === handoff);
  const cuts = steps.filter((step) => step.step === 'cut' && typeof step.step_no === 'number');
  const sent = here.filter((step) => step.step === 'sent' && typeof step.step_no === 'number');
  const holder = roundHolder(steps, hasFile);
  const last = [...steps].reverse().find((step) =>
    holder === 'doctor' ? step.step === 'cut' : step.step === 'handed' || step.step === 'sent'
  );
  const included = [...here].reverse().find((step) => step.step === 'handed')?.rounds_included ?? null;
  return {
    holder,
    since: last?.created_at ?? since,
    cut: cuts.length ? Math.max(...cuts.map((step) => step.step_no as number)) : hasFile ? 1 : null,
    sent: sent.length,
    included: typeof included === 'number' ? included : null,
    extra: sent.filter((step) => step.extra === true).length,
  };
}

async function withRound(
  card: SocialCard,
  doctorId: string,
  correlationId: string
): Promise<SocialCard> {
  if (card.stage !== 'making' || card.handoff !== 'with_editor') return card;
  const steps = await readRoundSteps(card.id, doctorId, correlationId);
  if (steps.length === 0) return card;
  card.round = roundStatus(steps, card.hasFile, card.updatedAt);
  return card;
}

async function writeRoundStep(
  doctorId: string,
  cardId: string,
  editorStaffId: string | null,
  step: {
    handoffNo: number;
    step: 'handed' | 'cut' | 'sent' | 'doctor_file' | 'ready' | 'taken_back';
    stepNo?: number | null;
    roundsIncluded?: number | null;
    requested?: boolean | null;
    extra?: boolean | null;
    actor: 'doctor' | 'editor';
  },
  correlationId: string
): Promise<void> {
  const result = await adminClient()
    .from('social_card_timeline')
    .insert({
      card_id: cardId,
      doctor_id: doctorId,
      editor_staff_id: editorStaffId,
      handoff_no: step.handoffNo,
      step: step.step,
      step_no: step.stepNo ?? null,
      rounds_included: step.roundsIncluded ?? null,
      requested: step.requested ?? null,
      extra: step.extra ?? null,
      actor: step.actor,
    });
  const error = (result as { error?: { code?: string; message?: string } | null }).error;
  if (error?.code === '23505' && step.step === 'sent') {
    throw new ConflictError('That round was just sent');
  }
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(correlationId, doctorId, 'create', 'social_card_round', cardId, [
    'step',
  ]);
}

function nextCutPlan(steps: readonly RoundStep[]): {
  next: number;
  ended: number | null;
  requested: boolean;
} {
  const numbers = steps
    .filter((step) => step.step === 'cut' && typeof step.step_no === 'number')
    .map((step) => step.step_no as number);
  if (numbers.length > 0) {
    const ended = Math.max(...numbers);
    return { next: ended + 1, ended, requested: roundHolder(steps, true) === 'editor' };
  }
  return { next: 1, ended: null, requested: true };
}

async function currentCutNo(
  cardId: string,
  doctorId: string,
  correlationId: string
): Promise<number | null> {
  const steps = await readRoundSteps(cardId, doctorId, correlationId);
  const numbers = steps
    .filter((step) => step.step === 'cut' && typeof step.step_no === 'number')
    .map((step) => step.step_no as number);
  return numbers.length ? Math.max(...numbers) : null;
}

async function currentRowRound(
  cardId: string,
  doctorId: string,
  hasFile: boolean,
  correlationId: string
): Promise<number | null> {
  const steps = await readRoundSteps(cardId, doctorId, correlationId);
  if (roundHolder(steps, hasFile) !== 'editor') return null;
  const sent = steps.filter(
    (step) =>
      step.step === 'sent' &&
      step.handoff_no === currentHandoffNo(steps) &&
      typeof step.step_no === 'number'
  );
  if (sent.length === 0) return 0;
  return Math.max(...sent.map((step) => step.step_no as number));
}

async function foldDoneChanges(
  doctorId: string,
  cardId: string,
  ended: number,
  correlationId: string
): Promise<void> {
  const listed = await adminClient()
    .from('social_card_changes')
    .select('id, cut, done_by')
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId);
  if (listed.error) handleSupabaseError(listed.error, correlationId);
  const rows = (listed.data ?? []) as { id: string; cut: number | null; done_by: string | null }[];
  const openDone = rows.filter((row) => row.cut == null && row.done_by).length;
  if (openDone === 0) return;
  const updated = await adminClient()
    .from('social_card_changes')
    .update({ cut: ended })
    .eq('card_id', cardId)
    .eq('doctor_id', doctorId)
    .is('cut', null)
    .not('done_by', 'is', null);
  if (updated.error) handleSupabaseError(updated.error, correlationId);
  await logDataModification(correlationId, doctorId, 'update', 'social_card_change', cardId, [
    'cut',
  ]);
}

export async function listEditorCards(
  staffUserId: string,
  correlationId: string
): Promise<EditorCardSummary[]> {
  const link = await activeEditorLink(staffUserId, correlationId);
  const { data, error } = await adminClient()
    .from('social_cards')
    .select(
      'id, title, stage, handoff, editor_staff_id, file_path, deleted_at, social_card_turns(writer, created_at), social_card_reads(reader, read_at)'
    )
    .eq('editor_staff_id', link.id)
    .eq('stage', 'making')
    .eq('handoff', 'with_editor')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });
  if (error) handleSupabaseError(error, correlationId);
  const rows = ((data ?? []) as (HandedRow & {
    social_card_turns?: TurnStamp[] | TurnStamp | null;
    social_card_reads?: ReadStamp[] | ReadStamp | null;
  })[]).filter((row) => isHandedTo(row, link.id));
  return Promise.all(
    rows.map(async (row) => {
      const summary: EditorCardSummary = {
        id: row.id,
        title: row.title,
        hasFile: Boolean(row.file_path),
        unread: linesAfter(asList(row.social_card_turns), asList(row.social_card_reads), 'editor'),
      };
      const steps = await readRoundSteps(row.id, row.doctor_id, correlationId);
      if (steps.length > 0) summary.round = roundStatus(steps, summary.hasFile, steps[0]!.created_at);
      return summary;
    })
  );
}

export async function getEditorCard(
  staffUserId: string,
  cardId: string,
  correlationId: string
): Promise<SocialCard> {
  const handed = await handedCard(staffUserId, cardId, correlationId);
  const { data: detail, error: detailError } = await adminClient()
    .from('social_cards')
    .select('*')
    .eq('id', handed.id)
    .maybeSingle();
  if (detailError) handleSupabaseError(detailError, correlationId);
  if (!detail) throw new NotFoundError('Social card not found');
  const card = toCard(detail as SocialCardRow);
  const { data, error } = await adminClient()
    .from('social_card_scraps')
    .select('id, file_path, position')
    .eq('card_id', handed.id)
    .eq('doctor_id', handed.doctor_id);
  if (error) handleSupabaseError(error, correlationId);
  card.scraps = ((data ?? []) as { id?: string; file_path?: string; position?: number }[])
    .filter((row) => row.id && row.file_path)
    .sort((left, right) => (left.position ?? 0) - (right.position ?? 0))
    .map((row) => scrapMeta(row.id as string, row.file_path ?? ''));
  return withRound(card, handed.doctor_id, correlationId);
}

export async function getEditorCardFileUrl(
  staffUserId: string,
  cardId: string,
  correlationId: string
): Promise<{ downloadUrl: string }> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  if (!card.file_path) throw new NotFoundError('Social card file not found');
  return getSocialCardFileUrl(card.id, correlationId, card.doctor_id);
}

export async function getEditorCardScrapUrl(
  staffUserId: string,
  cardId: string,
  scrapId: string,
  correlationId: string
): Promise<{ downloadUrl: string }> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return getSocialCardScrapUrl(card.id, scrapId, correlationId, card.doctor_id);
}

export async function getEditorCardFrameUrl(
  staffUserId: string,
  cardId: string,
  frameId: string,
  correlationId: string
): Promise<{ downloadUrl: string }> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return getSocialCardFrameUrl(card.id, frameId, correlationId, card.doctor_id);
}

export async function listEditorCardTurns(
  staffUserId: string,
  cardId: string,
  correlationId: string,
  after?: string
): Promise<SocialCardThread> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  const [turns, reads] = await Promise.all([
    readCardTurns(card.id, card.doctor_id, correlationId, after),
    readCardReads(card.id, card.doctor_id, correlationId),
  ]);
  return { turns, reads };
}

export async function markEditorCardRead(
  staffUserId: string,
  cardId: string,
  at: string,
  correlationId: string
): Promise<SocialCardReads> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return markCardRead(card.id, card.doctor_id, 'editor', at, correlationId);
}

export async function addEditorCardTurn(
  staffUserId: string,
  cardId: string,
  input: ReviewTurnInput,
  correlationId: string
): Promise<SocialCardTurn> {
  if (input.writer != null && input.writer !== 'editor') {
    throw new ValidationError('Only the editor can write');
  }
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return saveReviewTurn(card.doctor_id, card.id, input, 'editor', correlationId);
}

/** Replace the drawing on one frame. Same gate as writing a line. */
export async function updateEditorCardFrameMarks(
  staffUserId: string,
  cardId: string,
  turnId: string,
  index: number,
  stillMarks: SocialStillMarks | null,
  correlationId: string
): Promise<SocialCardTurn> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  return writeFrameMarks(card.doctor_id, card.id, turnId, index, stillMarks, correlationId, 'editor');
}

export async function createEditorCardStillUpload(
  staffUserId: string,
  cardId: string,
  contentType: string,
  correlationId: string
): Promise<{ path: string; token: string }> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  if (contentType !== 'image/jpeg') throw new ValidationError('Use a JPEG');
  return mintUpload(card.doctor_id, card.id, contentType, correlationId);
}

const EDITOR_CUT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
]);

export async function createEditorCardFileUpload(
  staffUserId: string,
  cardId: string,
  contentType: string,
  correlationId: string
): Promise<{ path: string; token: string }> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  if (!EDITOR_CUT_TYPES.has(contentType)) {
    throw new ValidationError('Use a JPEG, PNG, WebP, MP4, or MOV');
  }
  return mintUpload(card.doctor_id, card.id, contentType, correlationId);
}

export async function attachEditorCardFile(
  staffUserId: string,
  cardId: string,
  filePath: string,
  correlationId: string
): Promise<SocialCard> {
  const card = await handedCard(staffUserId, cardId, correlationId, 'cut');
  if (!isPostablePath(filePath)) {
    throw new ValidationError('Use a JPEG, PNG, WebP, MP4, or MOV');
  }
  const previous = card.file_path;
  await attachSocialCardFile(card.id, filePath, correlationId, card.doctor_id, false);
  if (previous !== filePath) {
    const steps = await readRoundSteps(card.id, card.doctor_id, correlationId);
    const plan = nextCutPlan(steps);
    await writeRoundStep(
      card.doctor_id,
      card.id,
      card.editor_staff_id,
      {
        handoffNo: currentHandoffNo(steps),
        step: 'cut',
        stepNo: plan.next,
        requested: plan.requested,
        actor: 'editor',
      },
      correlationId
    );
    if (plan.ended != null) {
      await foldDoneChanges(card.doctor_id, card.id, plan.ended, correlationId);
    }
  }
  return getEditorCard(staffUserId, cardId, correlationId);
}

export type EditorCardDraft = {
  hook?: string;
  script?: string;
  caption?: string;
  line?: string;
  scheduledAt?: string | null;
};

/**
 * Write changes the script. Schedule changes the phone caption and the time.
 * The card stays in Making. The note, the stage, and the handoff stay.
 */
export async function saveEditorCard(
  staffUserId: string,
  cardId: string,
  input: EditorCardDraft,
  correlationId: string
): Promise<SocialCard> {
  const link = await activeEditorLink(staffUserId, correlationId);
  const powers = editorPowersFromStored(link.capabilities);
  const writing = input.hook !== undefined || input.script !== undefined;
  const scheduling =
    input.caption !== undefined || input.line !== undefined || input.scheduledAt !== undefined;
  if (!writing && !scheduling) throw new ValidationError('Nothing to update');
  if (writing && !powers.includes('write')) {
    throw new ForbiddenError('That part of the card is locked');
  }
  if (scheduling && !powers.includes('schedule')) {
    throw new ForbiddenError('That part of the card is locked');
  }

  const handed = await handedCard(staffUserId, cardId, correlationId);
  const patch: Record<string, unknown> = {};
  if (writing || input.caption !== undefined || input.line !== undefined) {
    const { data: current, error } = await adminClient()
      .from('social_cards')
      .select('words')
      .eq('id', handed.id)
      .maybeSingle();
    if (error) handleSupabaseError(error, correlationId);
    const words = {
      ...(((current as { words?: SocialCardWords } | null)?.words ?? {}) as SocialCardWords),
    };
    const apply = (key: 'hook' | 'script' | 'caption' | 'line', value: string | undefined) => {
      if (value === undefined) return;
      const trimmed = value.trim();
      if (trimmed) words[key] = trimmed;
      else delete words[key];
    };
    apply('hook', input.hook);
    apply('script', input.script);
    apply('caption', input.caption);
    apply('line', input.line);
    patch.words = words;
  }
  if (input.scheduledAt !== undefined) patch.scheduled_at = input.scheduledAt;

  const saved = await updateOwnedCard(handed.id, handed.doctor_id, patch, correlationId);
  if (!saved) throw new NotFoundError('Social card not found');
  await logDataModification(
    correlationId,
    handed.doctor_id,
    'update',
    RESOURCE,
    handed.id,
    loggedCardFields(patch)
  );
  if (patch.words) {
    await writeCardPing(handed.id, handed.doctor_id, staffUserId, 'words', correlationId);
  }
  return getEditorCard(staffUserId, cardId, correlationId);
}
