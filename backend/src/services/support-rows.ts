/**
 * The help request tables (migration 309), and how a row becomes what a screen gets.
 * Shared by the clinic's side, the team's side and the emails. Never log body.
 */

import { getSupabaseAdminClient } from '../config/database';
import type {
  SupportKind,
  SupportMessage,
  SupportStatus,
  SupportUrgency,
} from '../types/support';
import { InternalError } from '../utils/errors';

export const REQUESTS = 'support_requests';
export const MESSAGES = 'support_messages';
export const BUGS = 'support_bugs';
export const PHOTOS = 'support-photos';
/** Audit names. */
export const REQUEST_RESOURCE = 'support_request';
export const BUG_RESOURCE = 'support_bug';

export const REQUEST_COLUMNS =
  'id, doctor_id, sent_by, from_desk, kind, urgency, body, screen, device, app_version, has_photo, ' +
  'bug_id, asked_at, owner_told_at, seen_at, done_at, clinic_read_at, created_at';
export const REQUEST_WITH_MESSAGES = `${REQUEST_COLUMNS}, ${MESSAGES}(id, from_team, body, created_at)`;

export interface MessageRow {
  id: string;
  from_team: boolean;
  body: string;
  created_at: string;
}

export interface RequestRow {
  id: string;
  doctor_id: string | null;
  sent_by: string | null;
  from_desk: boolean;
  kind: SupportKind;
  urgency: SupportUrgency;
  body: string;
  screen: string;
  device: string;
  app_version: string;
  has_photo: boolean;
  bug_id: string | null;
  asked_at: string;
  owner_told_at: string | null;
  seen_at: string | null;
  done_at: string | null;
  clinic_read_at: string | null;
  created_at: string;
  support_messages?: MessageRow[];
}

export function supportDb(): NonNullable<ReturnType<typeof getSupabaseAdminClient>> {
  const client = getSupabaseAdminClient();
  if (!client) throw new InternalError('Service role client not available');
  return client;
}

export function statusOf(row: Pick<RequestRow, 'seen_at' | 'done_at'>): SupportStatus {
  if (row.done_at) return 'done';
  return row.seen_at ? 'seen' : 'sent';
}

export function messagesOf(row: RequestRow): SupportMessage[] {
  return [...(row.support_messages ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((message) => ({
      id: message.id,
      fromTeam: message.from_team,
      text: message.body,
      createdAt: message.created_at,
    }));
}
