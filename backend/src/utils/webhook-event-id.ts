/**
 * Webhook Event ID Extraction Utilities
 *
 * Extracts unique event identifiers from webhook payloads for idempotency checking.
 * Uses platform-specific IDs when available, falls back to hash-based IDs when not.
 *
 * IMPORTANT:
 * - Event IDs are used for idempotency (prevent duplicate processing)
 * - Platform-specific IDs are preferred (more reliable)
 * - Fallback hash uses 5-minute timestamp buckets for consistency
 * - Normalization ensures same payload = same hash
 *
 * @see WEBHOOKS.md - Idempotency strategy
 */

import { createHash } from 'crypto';
import type {
  InstagramWebhookPayload,
  InstagramCommentWebhookPayload,
  FacebookWebhookPayload,
  WhatsAppWebhookPayload,
} from '../types/webhook';

// ============================================================================
// Constants
// ============================================================================

const TIMESTAMP_BUCKET_MS = 300000; // 5 minutes in milliseconds

// ============================================================================
// Platform-Specific ID Extraction
// ============================================================================

/**
 * Extract Instagram page/object ID from webhook payload (first entry only).
 *
 * For Instagram, entry[0].id is the page (object) ID that receives the message.
 * This value is stored in doctor_instagram.instagram_page_id when a doctor
 * connects their account. Used by webhook worker to resolve doctor_id.
 *
 * @see WEBHOOKS.md - Instagram idempotency uses message mid when present
 * @see docs/Work/Daily-plans/2026-02-06/e-task-2-webhook-resolution-page-id-to-doctor-id.md
 */
export function getInstagramPageId(
  payload: InstagramWebhookPayload
): string | null {
  const id = payload.entry?.[0]?.id;
  return id != null ? String(id) : null;
}

/**
 * Booleans + num_edit for a message_edit-only drop (RBH-11). No text, no mid values.
 * Used when the controller skips queueing — feeds `logWebhookMessageEditDropped`.
 */
export function inspectInstagramMessageEditDrop(payload: unknown): {
  hasText: boolean;
  hasSender: boolean;
  hasMid: boolean;
  numEdit?: number;
} | null {
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as {
    entry?: Array<{
      messaging?: Array<{
        sender?: { id?: string };
        message?: unknown;
        message_edit?: { text?: string; mid?: string; num_edit?: number };
      }>;
    }>;
  };
  const first = p.entry?.[0]?.messaging?.[0];
  if (!first || first.message != null || first.message_edit == null) return null;
  const edit = first.message_edit;
  const text = typeof edit.text === 'string' ? edit.text.trim() : '';
  const mid = typeof edit.mid === 'string' ? edit.mid : '';
  const numEdit = typeof edit.num_edit === 'number' ? edit.num_edit : undefined;
  return {
    hasText: text.length > 0,
    hasSender: typeof first.sender?.id === 'string' && first.sender.id.length > 0,
    hasMid: mid.length > 0,
    numEdit,
  };
}

/**
 * Extract payload structure for diagnostic logging (no PHI).
 * Returns only key names to identify event type (read, message, message_edit, etc.)
 * without logging any values. Safe for COMPLIANCE.md (no PII/PHI).
 *
 * @param payload - Parsed webhook body
 * @returns Structure object with object, firstMessagingKeys, entry0Keys
 */
export function getInstagramPayloadStructure(payload: unknown): {
  object?: string;
  firstMessagingKeys: string[];
  entry0Keys: string[];
} {
  const result: { object?: string; firstMessagingKeys: string[]; entry0Keys: string[] } = {
    firstMessagingKeys: [],
    entry0Keys: [],
  };
  if (!payload || typeof payload !== 'object') return result;
  const p = payload as Record<string, unknown>;
  result.object = typeof p.object === 'string' ? p.object : undefined;
  const entries = Array.isArray(p.entry) ? p.entry : [];
  const entry0 = entries[0] as Record<string, unknown> | undefined;
  if (entry0 && typeof entry0 === 'object') {
    result.entry0Keys = Object.keys(entry0);
    const messaging = entry0.messaging;
    if (Array.isArray(messaging) && messaging.length > 0 && typeof messaging[0] === 'object' && messaging[0] !== null) {
      result.firstMessagingKeys = Object.keys(messaging[0] as object);
    }
  }
  return result;
}

/**
 * Check if payload is a known non-actionable Instagram event (read receipt, delivery).
 * These events do not require bot reply; returning 200 early reduces load.
 */
export function isNonActionableInstagramEvent(payload: unknown): boolean {
  const { firstMessagingKeys } = getInstagramPayloadStructure(payload);
  return firstMessagingKeys.includes('read') || firstMessagingKeys.includes('delivery');
}

/**
 * Check if payload is a message echo (our own sent message).
 * Meta sends our sent messages back as "message" webhooks; processing them causes reply loops.
 * Echo has: message.is_echo === true, or sender.id === pageId (we are the sender).
 */
export function isInstagramMessageEcho(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const p = payload as { object?: string; entry?: Array<{ id?: string; messaging?: Array<{ sender?: { id?: string }; message?: { is_echo?: boolean } }> }> };
  // Instagram Login DMs use object=instagram; Facebook Messenger uses object=page (fbm-05).
  if ((p.object !== 'instagram' && p.object !== 'page') || !p.entry?.length) return false;
  const entry0 = p.entry[0];
  if (!entry0) return false;
  const pageId = entry0.id != null ? String(entry0.id) : null;
  const messaging = entry0.messaging;
  if (!Array.isArray(messaging) || messaging.length === 0) return false;
  const m = messaging[0];
  if (!m || typeof m !== 'object') return false;
  const msg = m.message as { is_echo?: boolean } | undefined;
  if (msg?.is_echo === true) return true;
  const senderId = (m.sender as { id?: string } | undefined)?.id;
  if (senderId && pageId && senderId === pageId) return true;
  return false;
}

/** Short flow words that users often send twice (e.g. "yes" for confirm then "yes" for consent). We don't dedup these. */
const SHORT_FLOW_WORDS = new Set(['yes', 'yeah', 'yep', 'ok', 'okay', 'sure', 'no', 'nope', 'agree', 'correct', 'confirmed', 'looks good']);

/**
 * Extract (pageId, senderId, textHash, text) from Instagram message payload for content-based dedup.
 * Meta sends multiple "message" webhooks with different mids for the same user message.
 * We deduplicate by (pageId, senderId, text) within a 1-minute window.
 * Returns null if payload is not a message or missing required fields.
 * textHash is SHA-256 of text (first 16 hex chars) - no PHI in key.
 * text is normalized (trimmed, lowercased) for flow-word check.
 */
export function extractInstagramMessageForDedup(payload: unknown): {
  pageId: string;
  senderId: string;
  textHash: string;
  text: string;
} | null {
  if (!payload || typeof payload !== 'object') return null;
  if (isInstagramMessageEcho(payload)) return null;
  const p = payload as { object?: string; entry?: unknown[] };
  // Shared messaging shape for Instagram Login (object=instagram) and Messenger (object=page).
  if ((p.object !== 'instagram' && p.object !== 'page') || !p.entry?.length) return null;
  const entry0 = p.entry[0] as Record<string, unknown> | undefined;
  if (!entry0) return null;
  const pageId = entry0.id != null ? String(entry0.id) : null;
  if (!pageId) return null;
  const messaging = entry0.messaging;
  if (!Array.isArray(messaging) || messaging.length === 0) return null;
  const m = messaging[0] as Record<string, unknown> | undefined;
  if (!m || typeof m !== 'object') return null;
  const senderId =
    (m.sender as { id?: string } | undefined)?.id ??
    (typeof m.sender_id === 'string' ? m.sender_id : undefined);
  if (!senderId) return null;
  const rawText =
    (m.message as { text?: string } | undefined)?.text ??
    (m.message_edit as { text?: string } | undefined)?.text ??
    '';
  // Normalize so "Hello" and "hello" dedup correctly (Meta may send both)
  const text = (rawText ?? '').trim().toLowerCase();
  const textHash = createHash('sha256').update(text).digest('hex').slice(0, 16);
  return { pageId, senderId, textHash, text };
}

/** True if message is a short flow word (yes, no, ok) that users send multiple times in booking flow. */
export function isShortFlowWord(text: string): boolean {
  const t = (text ?? '').trim().toLowerCase();
  return t.length <= 15 && SHORT_FLOW_WORDS.has(t);
}

/**
 * Extract all Instagram entry IDs from webhook payload.
 * Meta sometimes sends different IDs per entry or per request; trying each
 * improves lookup when stored ID matches one of them.
 */
export function getInstagramPageIds(payload: InstagramWebhookPayload): string[] {
  const entries = payload.entry;
  if (!Array.isArray(entries)) return [];
  const ids: string[] = [];
  for (const e of entries) {
    const id = (e as { id?: unknown })?.id;
    if (id != null && String(id).length > 0) ids.push(String(id));
  }
  return [...new Set(ids)];
}

// ============================================================================
// Instagram Comment Payload (entry[].changes[] with field "comments")
// ============================================================================

/**
 * Facebook Page feed comment webhook (object=page, field=feed, item=comment).
 * @see https://developers.facebook.com/docs/graph-api/webhooks/reference/page/
 */
export function isFacebookPageCommentPayload(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const p = body as {
    object?: string;
    entry?: Array<{
      changes?: Array<{ field?: string; value?: { item?: string; verb?: string } }>;
    }>;
  };
  if (p.object !== 'page' || !Array.isArray(p.entry)) return false;
  for (const entry of p.entry) {
    const changes = entry?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      if (c?.field !== 'feed') continue;
      const item = c.value?.item;
      if (item === 'comment') return true;
    }
  }
  return false;
}

/**
 * Extract comment_id from Facebook Page feed comment webhook for idempotency.
 */
export function extractFacebookCommentEventId(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const p = body as {
    object?: string;
    entry?: Array<{
      changes?: Array<{
        field?: string;
        value?: { item?: string; comment_id?: string };
      }>;
    }>;
  };
  if (p.object !== 'page' || !Array.isArray(p.entry)) return null;
  for (const entry of p.entry) {
    const changes = entry?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      if (c?.field === 'feed' && c.value?.item === 'comment' && c.value.comment_id != null) {
        return String(c.value.comment_id);
      }
    }
  }
  return null;
}

/**
 * Parse Facebook Page feed comment payload.
 * Returns null if not a new (verb=add) comment.
 */
export function parseFacebookPageCommentPayload(body: unknown): {
  commentId: string;
  commenterUserId: string;
  commentText: string;
  postId: string | null;
  pageId: string | null;
  verb: string;
  /** FB often sends display name on from.name (not always a @handle). */
  commenterUsername: string | null;
} | null {
  if (!body || typeof body !== 'object') return null;
  const p = body as {
    object?: string;
    entry?: Array<{
      id?: string;
      changes?: Array<{
        field?: string;
        value?: {
          item?: string;
          verb?: string;
          comment_id?: string;
          post_id?: string;
          message?: string;
          from?: { id?: string; name?: string };
          sender_id?: string;
        };
      }>;
    }>;
  };
  if (p.object !== 'page' || !Array.isArray(p.entry)) return null;
  for (const entry of p.entry) {
    const changes = entry?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      if (c?.field !== 'feed' || !c.value || c.value.item !== 'comment') continue;
      const v = c.value;
      const verb = (v.verb ?? 'add').toLowerCase();
      const commentId = v.comment_id;
      const commenterUserId = v.from?.id ?? v.sender_id;
      if (!commentId || !commenterUserId) continue;
      const rawName = typeof v.from?.name === 'string' ? v.from.name.trim() : '';
      return {
        commentId: String(commentId),
        commenterUserId: String(commenterUserId),
        commentText: (v.message ?? '').trim(),
        postId: v.post_id != null ? String(v.post_id) : null,
        pageId: entry.id != null ? String(entry.id) : null,
        verb,
        commenterUsername: rawName.length > 0 ? rawName : null,
      };
    }
  }
  return null;
}

/**
 * Check if payload is an Instagram comment webhook (entry[].changes[] with field "comments" or "live_comments").
 * Comment events use a different structure than DM (entry[].messaging[]).
 */
export function isInstagramCommentPayload(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const p = body as { object?: string; entry?: Array<{ changes?: Array<{ field?: string }> }> };
  if (p.object !== 'instagram' || !Array.isArray(p.entry)) return false;
  for (const entry of p.entry) {
    const changes = entry?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      if (c?.field === 'comments' || c?.field === 'live_comments') return true;
    }
  }
  return false;
}

/**
 * Extract comment_id from Instagram comment webhook for idempotency.
 * Returns null if not a comment payload or comment_id missing.
 */
export function extractInstagramCommentEventId(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const p = body as InstagramCommentWebhookPayload;
  if (p.object !== 'instagram' || !Array.isArray(p.entry)) return null;
  for (const entry of p.entry) {
    const changes = entry?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      if ((c?.field === 'comments' || c?.field === 'live_comments') && c?.value?.id != null) {
        return String(c.value.id);
      }
    }
  }
  return null;
}

/**
 * Parse Instagram comment payload into structured fields.
 * Returns null if not a valid comment payload.
 */
export function parseInstagramCommentPayload(body: unknown): {
  commentId: string;
  commenterIgId: string;
  commentText: string;
  mediaId: string | null;
  entryId: string | null;
  /** Public IG handle when Meta includes from.username on the webhook. */
  commenterUsername: string | null;
} | null {
  if (!body || typeof body !== 'object') return null;
  const p = body as InstagramCommentWebhookPayload;
  if (p.object !== 'instagram' || !Array.isArray(p.entry)) return null;
  for (const entry of p.entry) {
    const changes = entry?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes) {
      if ((c?.field !== 'comments' && c?.field !== 'live_comments') || !c?.value) continue;
      const v = c.value;
      const commentId = v.id;
      const commenterIgId = v.from?.id;
      if (!commentId || !commenterIgId) continue;
      const rawUser =
        typeof v.from?.username === 'string' ? v.from.username.trim() : '';
      return {
        commentId: String(commentId),
        commenterIgId: String(commenterIgId),
        commentText: (v.text ?? '').trim(),
        mediaId: v.media?.id != null ? String(v.media.id) : null,
        entryId: entry.id != null ? String(entry.id) : null,
        commenterUsername: rawUser.length > 0 ? rawUser : null,
      };
    }
  }
  return null;
}

// ============================================================================
// Instagram DM Event ID (entry[].messaging[])
// ============================================================================

/**
 * Extract Instagram event ID from webhook payload (for idempotency).
 *
 * Uses message ID (`mid`) when present so each DM is a distinct event. Supports
 * message sends, reactions, postbacks, and read receipts by checking the
 * corresponding `*.mid` fields in the messaging payload. Falls back to
 * `entry[0].id` only when no message-level ID is available.
 *
 * @param payload - Instagram webhook payload
 * @returns Event ID if found, null otherwise
 */
export function extractInstagramEventId(
  payload: unknown
): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const instagramPayload = payload as InstagramWebhookPayload;

  if (instagramPayload.object !== 'instagram') {
    return null;
  }

  const entries = instagramPayload.entry;
  if (!entries?.length || !entries[0]?.id) {
    return null;
  }

  // Prefer message-level IDs so each DM is unique (idempotency per message, not per page).
  // Scan all entries and all messaging items; Meta may send multiple items per POST or put
  // the message in a different index. Supported shapes: message.mid, reaction.mid,
  // postback.mid, read.mid, message_edit.mid.
  const entry = entries[0];
  const entryAny = entry as Record<string, unknown>;
  const messagingList = Array.isArray(entryAny?.messaging) ? entryAny.messaging : [];

  for (let i = 0; i < messagingList.length; i++) {
    const m = messagingList[i] as Record<string, unknown> | undefined;
    if (!m || typeof m !== 'object') continue;
    const mid =
      (m.message as { mid?: string } | undefined)?.mid ??
      (m.reaction as { mid?: string } | undefined)?.mid ??
      (m.postback as { mid?: string } | undefined)?.mid ??
      (m.read as { mid?: string } | undefined)?.mid ??
      (m.message_edit as { mid?: string } | undefined)?.mid;
    if (mid != null && String(mid).length > 0) {
      return String(mid);
    }
  }

  // No message-level ID in first entry; try other entries (batched webhooks)
  for (let e = 1; e < entries.length; e++) {
    const ent = entries[e] as Record<string, unknown> | undefined;
    const list = Array.isArray(ent?.messaging) ? ent.messaging : [];
    for (let i = 0; i < list.length; i++) {
      const m = list[i] as Record<string, unknown> | undefined;
      if (!m || typeof m !== 'object') continue;
      const mid =
        (m.message as { mid?: string } | undefined)?.mid ??
        (m.reaction as { mid?: string } | undefined)?.mid ??
        (m.postback as { mid?: string } | undefined)?.mid ??
        (m.read as { mid?: string } | undefined)?.mid ??
        (m.message_edit as { mid?: string } | undefined)?.mid;
      if (mid != null && String(mid).length > 0) {
        return String(mid);
      }
    }
  }

  // Instagram Graph API: entry[].changes[] with field "messages" or "message_edit"
  for (let e = 0; e < entries.length; e++) {
    const ent = entries[e] as Record<string, unknown> | undefined;
    const changeList = Array.isArray(ent?.changes) ? ent.changes : [];
    for (let i = 0; i < changeList.length; i++) {
      const c = changeList[i] as {
        field?: string;
        value?: { message?: { mid?: string }; message_edit?: { mid?: string } };
      } | undefined;
      const v = c?.value;
      const mid =
        (c?.field === 'messages' && v?.message?.mid) ??
        (c?.field === 'message_edit' && v?.message_edit?.mid);
      if (mid != null && String(mid).length > 0) return String(mid);
    }
  }

  // No message-level ID available: fall back to entry id
  return String(entry.id);
}

/**
 * Extract Facebook event ID from webhook payload
 *
 * Facebook uses `entry[0].messaging[0].message.mid` (message ID) as the primary identifier,
 * with `entry[0].id` (entry ID) as fallback.
 *
 * @param payload - Facebook webhook payload
 * @returns Event ID if found, null otherwise
 *
 * @example
 * ```typescript
 * const eventId = extractFacebookEventId(req.body);
 * if (!eventId) {
 *   eventId = generateFallbackEventId(req.body);
 * }
 * ```
 */
export function extractFacebookEventId(
  payload: unknown
): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const facebookPayload = payload as FacebookWebhookPayload;

  // Check if this is a Facebook payload
  if (facebookPayload.object !== 'page') {
    return null;
  }

  // Try to extract message ID (most reliable for Facebook)
  if (
    facebookPayload.entry &&
    Array.isArray(facebookPayload.entry) &&
    facebookPayload.entry.length > 0 &&
    facebookPayload.entry[0]?.messaging &&
    Array.isArray(facebookPayload.entry[0].messaging) &&
    facebookPayload.entry[0].messaging.length > 0 &&
    facebookPayload.entry[0].messaging[0]?.message?.mid
  ) {
    return String(facebookPayload.entry[0].messaging[0].message.mid);
  }

  // Fallback to entry ID
  if (
    facebookPayload.entry &&
    Array.isArray(facebookPayload.entry) &&
    facebookPayload.entry.length > 0 &&
    facebookPayload.entry[0]?.id
  ) {
    return String(facebookPayload.entry[0].id);
  }

  return null;
}

/**
 * Extract WhatsApp event ID from webhook payload
 *
 * WhatsApp uses `entry[0].changes[0].value.messages[0].id` (message ID) as the primary identifier.
 *
 * @param payload - WhatsApp webhook payload
 * @returns Event ID if found, null otherwise
 *
 * @example
 * ```typescript
 * const eventId = extractWhatsAppEventId(req.body);
 * if (!eventId) {
 *   eventId = generateFallbackEventId(req.body);
 * }
 * ```
 */
export function extractWhatsAppEventId(
  payload: unknown
): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const whatsappPayload = payload as WhatsAppWebhookPayload;

  // Check if this is a WhatsApp payload
  if (whatsappPayload.object !== 'whatsapp_business_account') {
    return null;
  }

  // Extract message ID (primary identifier for WhatsApp)
  if (
    whatsappPayload.entry &&
    Array.isArray(whatsappPayload.entry) &&
    whatsappPayload.entry.length > 0 &&
    whatsappPayload.entry[0]?.changes &&
    Array.isArray(whatsappPayload.entry[0].changes) &&
    whatsappPayload.entry[0].changes.length > 0 &&
    whatsappPayload.entry[0].changes[0]?.value?.messages &&
    Array.isArray(whatsappPayload.entry[0].changes[0].value.messages) &&
    whatsappPayload.entry[0].changes[0].value.messages.length > 0 &&
    whatsappPayload.entry[0].changes[0].value.messages[0]?.id
  ) {
    return String(whatsappPayload.entry[0].changes[0].value.messages[0].id);
  }

  return null;
}

// ============================================================================
// Fallback Hash Strategy
// ============================================================================

/**
 * Normalize payload for consistent hashing
 *
 * Removes timestamps, sorts keys, and removes whitespace to ensure
 * the same payload content produces the same hash regardless of formatting.
 *
 * @param payload - Webhook payload to normalize
 * @returns Normalized payload object
 */
function normalizePayload(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') {
    return payload;
  }

  // Deep clone to avoid mutating original
  const cloned = JSON.parse(JSON.stringify(payload));

  // Recursively normalize object
  function normalize(obj: unknown): unknown {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(normalize);
    }

    // Remove timestamp fields (they vary but don't affect event uniqueness)
    const timestampFields = ['time', 'timestamp', 'created_at', 'updated_at', 'received_at'];
    const normalized: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(obj)) {
      // Skip timestamp fields
      if (timestampFields.includes(key)) {
        continue;
      }

      // Recursively normalize nested objects
      normalized[key] = normalize(value);
    }

    // Sort keys for consistent ordering
    const sorted: Record<string, unknown> = {};
    const sortedKeys = Object.keys(normalized).sort();
    for (const key of sortedKeys) {
      sorted[key] = normalized[key];
    }

    return sorted;
  }

  return normalize(cloned);
}

/**
 * Generate fallback event ID using hash strategy
 *
 * Creates a unique event ID by hashing the normalized payload combined with
 * a 5-minute timestamp bucket. This ensures:
 * - Same payload within 5 minutes = same hash (prevents false duplicates from retries)
 * - Different payloads = different hashes
 * - Consistent hashing regardless of payload formatting
 *
 * @param payload - Webhook payload to hash
 * @returns SHA-256 hash as event ID
 *
 * @example
 * ```typescript
 * const eventId = extractInstagramEventId(req.body) 
 *   || generateFallbackEventId(req.body);
 * ```
 *
 * @see WEBHOOKS.md - Fallback hash strategy
 */
export function generateFallbackEventId(payload: unknown): string {
  // 1. Normalize payload (remove timestamps, sort keys, remove whitespace)
  const normalized = normalizePayload(payload);

  // 2. Create timestamp bucket (5-minute window)
  // Groups similar webhooks within 5 minutes to prevent false positives from retries
  const timestampBucket = Math.floor(Date.now() / TIMESTAMP_BUCKET_MS);

  // 3. Hash normalized payload + timestamp bucket
  const hash = createHash('sha256')
    .update(JSON.stringify(normalized))
    .update(String(timestampBucket))
    .digest('hex');

  return hash;
}

/**
 * Idempotency key for one WhatsApp Cloud API change.
 *
 * Meta's message ids (wamid) contain the patient's phone number in base64.
 * The key is logged and stored, so the id is hashed first. The same event
 * always gives the same key, so repeats are still caught.
 */
export function whatsappChangeEventId(
  value: Record<string, unknown>,
  correlationId: string
): string {
  const first = (list: unknown): { id?: unknown; status?: unknown } | undefined =>
    Array.isArray(list) ? (list[0] ?? undefined) : undefined;
  const key = (id: string): string =>
    `whatsapp:${createHash('sha256').update(id).digest('hex')}`;

  const status = first(value.statuses);
  if (typeof status?.id === 'string' && status.id) {
    return `${key(status.id)}:${typeof status.status === 'string' ? status.status : 'status'}`;
  }
  const message = first(value.messages);
  if (typeof message?.id === 'string' && message.id) return key(message.id);
  return `whatsapp:${correlationId}`;
}

/**
 * Extract event ID with automatic fallback
 *
 * Attempts platform-specific extraction first, falls back to hash if not available.
 *
 * @param payload - Webhook payload
 * @param provider - Webhook provider ('instagram', 'facebook', 'whatsapp')
 * @returns Event ID (platform-specific or fallback hash)
 *
 * @example
 * ```typescript
 * const eventId = extractEventId(req.body, 'instagram');
 * ```
 */
export function extractEventId(
  payload: unknown,
  provider: 'instagram' | 'facebook' | 'whatsapp'
): string {
  let eventId: string | null = null;

  // Try platform-specific extraction
  switch (provider) {
    case 'instagram':
      eventId = extractInstagramEventId(payload);
      break;
    case 'facebook':
      eventId = extractFacebookEventId(payload);
      break;
    case 'whatsapp':
      eventId = extractWhatsAppEventId(payload);
      break;
  }

  // Fallback to hash if platform ID not available
  if (!eventId) {
    eventId = generateFallbackEventId(payload);
  }

  return eventId;
}
