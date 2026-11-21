/**
 * Halo Sense records. The agreement version, and today's numbers.
 * Nothing the doctor typed is stored.
 */

import { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseAdminClient } from '../../config/database';
import { ServiceUnavailableError } from '../../utils/errors';

export interface LioraAgreement {
  agreedVersion: string;
  agreedAt: string;
  withdrawnAt: string | null;
}

export interface LioraProfileFields {
  city: string | null;
  languages: string[];
  claims: string[];
}

export interface LioraStore {
  getAgreement(doctorId: string): Promise<LioraAgreement | null>;
  saveAgreement(doctorId: string, version: string, at: string): Promise<void>;
  withdrawAgreement(doctorId: string, at: string): Promise<void>;
  getAsks(doctorId: string, day: string): Promise<number>;
  countAsk(
    doctorId: string,
    day: string,
    tokensSent: number,
    tokensReceived: number
  ): Promise<void>;
  getProfile(doctorId: string): Promise<LioraProfileFields>;
  saveProfile(doctorId: string, fields: LioraProfileFields): Promise<void>;
  clearProfile(doctorId: string): Promise<void>;
}

interface UsageRow {
  asks: number;
  tokensSent: number;
  tokensReceived: number;
}

export function createMemoryLioraStore(): LioraStore {
  const agreements = new Map<string, LioraAgreement>();
  const usage = new Map<string, UsageRow>();
  const profiles = new Map<string, LioraProfileFields>();
  let chain = Promise.resolve();

  function enqueue<T>(work: () => T): Promise<T> {
    const run = chain.then(work);
    chain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  return {
    async getAgreement(doctorId): Promise<LioraAgreement | null> {
      return agreements.get(doctorId) ?? null;
    },
    async saveAgreement(doctorId, version, at): Promise<void> {
      agreements.set(doctorId, { agreedVersion: version, agreedAt: at, withdrawnAt: null });
    },
    async withdrawAgreement(doctorId, at): Promise<void> {
      const current = agreements.get(doctorId);
      if (!current) return;
      agreements.set(doctorId, { ...current, withdrawnAt: at });
    },
    async getAsks(doctorId, day): Promise<number> {
      return usage.get(`${doctorId}:${day}`)?.asks ?? 0;
    },
    countAsk(doctorId, day, tokensSent, tokensReceived): Promise<void> {
      return enqueue(() => {
        const key = `${doctorId}:${day}`;
        const current = usage.get(key) ?? { asks: 0, tokensSent: 0, tokensReceived: 0 };
        usage.set(key, {
          asks: current.asks + 1,
          tokensSent: current.tokensSent + Math.max(0, tokensSent),
          tokensReceived: current.tokensReceived + Math.max(0, tokensReceived),
        });
      });
    },
    async getProfile(doctorId): Promise<LioraProfileFields> {
      return profiles.get(doctorId) ?? { city: null, languages: [], claims: [] };
    },
    async saveProfile(doctorId, fields): Promise<void> {
      profiles.set(doctorId, {
        city: fields.city,
        languages: [...fields.languages],
        claims: [...fields.claims],
      });
    },
    async clearProfile(doctorId): Promise<void> {
      profiles.delete(doctorId);
    },
  };
}

function admin(): SupabaseClient {
  const client = getSupabaseAdminClient();
  if (!client) {
    throw new ServiceUnavailableError('Halo Sense is not available right now.');
  }
  return client;
}

export function createSupabaseLioraStore(): LioraStore {
  return {
    async getAgreement(doctorId): Promise<LioraAgreement | null> {
      const { data, error } = await admin()
        .from('liora_agreements')
        .select('agreed_version, agreed_at, withdrawn_at')
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
      if (!data) return null;
      const row = data as { agreed_version: string; agreed_at: string; withdrawn_at: string | null };
      return {
        agreedVersion: row.agreed_version,
        agreedAt: row.agreed_at,
        withdrawnAt: row.withdrawn_at,
      };
    },
    async saveAgreement(doctorId, version, at): Promise<void> {
      const { error } = await admin().from('liora_agreements').upsert({
        doctor_id: doctorId,
        agreed_version: version,
        agreed_at: at,
        withdrawn_at: null,
      });
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
    },
    async withdrawAgreement(doctorId, at): Promise<void> {
      const { error } = await admin()
        .from('liora_agreements')
        .update({ withdrawn_at: at })
        .eq('doctor_id', doctorId);
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
    },
    async getAsks(doctorId, day): Promise<number> {
      const { data, error } = await admin()
        .from('liora_daily_usage')
        .select('asks')
        .eq('doctor_id', doctorId)
        .eq('day', day)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
      if (!data) return 0;
      return Number((data as { asks: number }).asks) || 0;
    },
    async countAsk(doctorId, day, tokensSent, tokensReceived): Promise<void> {
      const { error } = await admin().rpc('liora_count_ask', {
        p_doctor_id: doctorId,
        p_day: day,
        p_tokens_sent: tokensSent,
        p_tokens_received: tokensReceived,
      });
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
    },
    async getProfile(doctorId): Promise<LioraProfileFields> {
      const { data, error } = await admin()
        .from('liora_profiles')
        .select('city, languages, claims')
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
      if (!data) return { city: null, languages: [], claims: [] };
      const row = data as { city: string | null; languages: string[] | null; claims: string[] | null };
      return {
        city: row.city,
        languages: row.languages ?? [],
        claims: row.claims ?? [],
      };
    },
    async saveProfile(doctorId, fields): Promise<void> {
      const { error } = await admin().from('liora_profiles').upsert({
        doctor_id: doctorId,
        city: fields.city,
        languages: fields.languages,
        claims: fields.claims,
      });
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
    },
    async clearProfile(doctorId): Promise<void> {
      const { error } = await admin().from('liora_profiles').delete().eq('doctor_id', doctorId);
      if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
    },
  };
}
