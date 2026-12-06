/**
 * Consult voice — the reads replay needs (browser-recording bvr-16).
 *
 * Kept apart from `store.ts` (capture, keep choice, clean-up) so replay
 * reads one small interface and its rules can be tested without a
 * database. The replay rules themselves live in
 * `recording-access-service.ts`, beside the Twilio path, so both sources
 * pass the same checks (BP-1).
 *
 * The bucket stays server-only (BC-2). A link is made here only after the
 * access service has decided and written the audit row.
 *
 * Nothing here logs a path, a link, a token, or audio.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseAdminClient } from '../../config/database';
import {
  CONSULT_VOICE_ARTIFACT_KIND,
  CONSULT_VOICE_BUCKET,
  type ConsultVoiceCaptureRow,
} from '../../types/consult-voice-capture';
import { InternalError } from '../../utils/errors';
import { VOICE_FILE_NAME } from './constants';
import { voiceFilePath } from './store';

/** The capture fields replay decides on. */
export type VoiceReplayCapture = Pick<
  ConsultVoiceCaptureRow,
  | 'state'
  | 'patient_answer'
  | 'keep'
  | 'choice_locks_at'
  | 'capture_started_at'
  | 'capture_ended_at'
  | 'duration_seconds'
  | 'has_gaps'
  | 'gap_seconds'
  | 'deleted_reason'
>;

/** One `consult_voice` entry in `recording_artifact_index`, live or deleted. */
export interface VoiceReplayArtifact {
  id: string;
  storageUri: string;
  deleted: boolean;
}

export interface VoiceReplaySource {
  capture: VoiceReplayCapture;
  artifacts: VoiceReplayArtifact[];
}

export interface VoiceReplayStore {
  /** The capture record and its index entries. Null when the consult has no capture record. */
  loadSource(sessionId: string): Promise<VoiceReplaySource | null>;
  /** Every prefix on the revocation list. Throws if the list cannot be read. */
  listRevocationPrefixes(): Promise<string[]>;
  /** True when the patient has an account deletion that was not cancelled. Throws if it cannot tell. */
  hasOpenAccountDeletion(patientId: string): Promise<boolean>;
  /** True when the object is in the bucket. Throws if it cannot tell. */
  objectExists(objectPath: string): Promise<boolean>;
  /** A link to read one object, valid for `ttlSec` seconds. */
  createSignedUrl(objectPath: string, ttlSec: number): Promise<string>;
}

/**
 * The bucket path of a session's voice file, from its index entry.
 * Null unless the entry names exactly `consult-voice/<sessionId>/voice.m4a`
 * — any other shape is refused rather than signed.
 */
export function voiceObjectPathFor(sessionId: string, storageUri: string): string | null {
  const objectPath = voiceFilePath(sessionId, VOICE_FILE_NAME);
  return storageUri.trim() === `${CONSULT_VOICE_BUCKET}/${objectPath}` ? objectPath : null;
}

/** Revocation key for every voice file of one consult. */
export function voiceSessionPrefix(sessionId: string): string {
  return `${CONSULT_VOICE_BUCKET}/${sessionId}/`;
}

function admin(): SupabaseClient {
  const client = getSupabaseAdminClient();
  if (!client) throw new InternalError('Storage is not configured');
  return client;
}

const CAPTURE_COLUMNS =
  'state, patient_answer, keep, choice_locks_at, capture_started_at, capture_ended_at, duration_seconds, has_gaps, gap_seconds, deleted_reason';

/** Same read cap as the Twilio path's revocation check. */
const REVOCATION_READ_LIMIT = 1000;

export function createSupabaseVoiceReplayStore(): VoiceReplayStore {
  return {
    async loadSource(sessionId): Promise<VoiceReplaySource | null> {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select(CAPTURE_COLUMNS)
        .eq('session_id', sessionId)
        .maybeSingle();
      if (error) throw new InternalError('Could not load the voice capture');
      if (!data) return null;

      const { data: rows, error: indexErr } = await admin()
        .from('recording_artifact_index')
        .select('id, storage_uri, hard_deleted_at')
        .eq('session_id', sessionId)
        .eq('artifact_kind', CONSULT_VOICE_ARTIFACT_KIND);
      if (indexErr) throw new InternalError('Could not load the voice file index');

      return {
        capture: data as VoiceReplayCapture,
        artifacts: ((rows ?? []) as Array<{ id: string; storage_uri: string; hard_deleted_at: string | null }>).map(
          (r) => ({ id: r.id, storageUri: r.storage_uri, deleted: r.hard_deleted_at !== null }),
        ),
      };
    },

    async listRevocationPrefixes(): Promise<string[]> {
      const { data, error } = await admin()
        .from('signed_url_revocation')
        .select('url_prefix')
        .order('revoked_at', { ascending: false })
        .limit(REVOCATION_READ_LIMIT);
      if (error) throw new InternalError('Could not read the revocation list');
      return ((data ?? []) as Array<{ url_prefix: string | null }>)
        .map((r) => (r.url_prefix ?? '').trim())
        .filter((p) => p.length > 0);
    },

    async hasOpenAccountDeletion(patientId): Promise<boolean> {
      const { data, error } = await admin()
        .from('account_deletion_audit')
        .select('id')
        .eq('patient_id', patientId)
        .is('cancelled_at', null)
        .limit(1);
      if (error) throw new InternalError('Could not read account deletions');
      return (data ?? []).length > 0;
    },

    async objectExists(objectPath): Promise<boolean> {
      const folder = objectPath.slice(0, objectPath.lastIndexOf('/'));
      const name = objectPath.slice(objectPath.lastIndexOf('/') + 1);
      const { data, error } = await admin()
        .storage.from(CONSULT_VOICE_BUCKET)
        .list(folder, { limit: 10, search: name });
      if (error) throw new InternalError('Could not check the voice file');
      return ((data ?? []) as Array<{ name: string }>).some((item) => item.name === name);
    },

    async createSignedUrl(objectPath, ttlSec): Promise<string> {
      const { data, error } = await admin().storage.from(CONSULT_VOICE_BUCKET).createSignedUrl(objectPath, ttlSec);
      if (error || !data?.signedUrl) throw new InternalError('Could not make the replay link');
      return data.signedUrl;
    },
  };
}

let storeOverride: VoiceReplayStore | null = null;

export function getVoiceReplayStore(): VoiceReplayStore {
  return storeOverride ?? createSupabaseVoiceReplayStore();
}

/** Tests only. Pass null to go back to Supabase. */
export function __setVoiceReplayStoreForTests(store: VoiceReplayStore | null): void {
  storeOverride = store;
}
