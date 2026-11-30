/**
 * One automatic WhatsApp reply per phone per 24 hours (wam-08).
 * Stores a hash of the phone, never the number.
 */

import { createHmac, randomBytes } from 'crypto';
import { env } from '../config/env';
import { getSupabaseAdminClient } from '../config/database';
import { phoneLast10 } from './whatsapp-opt-in-service';

const WINDOW_MS = 24 * 60 * 60 * 1000;
const processPepper = randomBytes(32).toString('hex');

export function hashWhatsappPhone(phone: string): string | null {
  const last10 = phoneLast10(phone);
  if (last10.length !== 10) return null;
  const pepper = env.WHATSAPP_PHONE_HASH_PEPPER?.trim() || processPepper;
  return createHmac('sha256', pepper).update(last10).digest('hex');
}

export interface ReplyWindowStore {
  recentlyReplied(phoneHash: string, nowMs: number): Promise<boolean>;
  markReplied(phoneHash: string, nowMs: number): Promise<void>;
}

export function memoryReplyWindowStore(): ReplyWindowStore {
  const seen = new Map<string, number>();
  return {
    async recentlyReplied(phoneHash, nowMs) {
      const expiry = seen.get(phoneHash);
      if (!expiry || expiry <= nowMs) {
        seen.delete(phoneHash);
        return false;
      }
      return true;
    },
    async markReplied(phoneHash, nowMs) {
      seen.set(phoneHash, nowMs + WINDOW_MS);
    },
  };
}

function supabaseReplyWindowStore(): ReplyWindowStore {
  return {
    async recentlyReplied(phoneHash, nowMs) {
      const admin = getSupabaseAdminClient();
      if (!admin) return false;
      const { data } = await admin
        .from('whatsapp_reply_windows')
        .select('expires_at')
        .eq('phone_hash', phoneHash)
        .maybeSingle();
      const expires = data?.expires_at ? Date.parse(String(data.expires_at)) : 0;
      return Number.isFinite(expires) && expires > nowMs;
    },
    async markReplied(phoneHash, nowMs) {
      const admin = getSupabaseAdminClient();
      if (!admin) return;
      const last = new Date(nowMs).toISOString();
      const expires = new Date(nowMs + WINDOW_MS).toISOString();
      await admin.from('whatsapp_reply_windows').upsert({
        phone_hash: phoneHash,
        last_reply_at: last,
        expires_at: expires,
      });
    },
  };
}

const defaultStore = supabaseReplyWindowStore();

export async function claimAutoReply(phone: string, store: ReplyWindowStore = defaultStore): Promise<boolean> {
  const hash = hashWhatsappPhone(phone);
  if (!hash) return false;
  const now = Date.now();
  if (await store.recentlyReplied(hash, now)) return false;
  await store.markReplied(hash, now);
  return true;
}
