/**
 * AxoAid records. The agreement, today's counts, the profile, and notes the doctor approved.
 * Chat text is not stored. A note is one short line, never a question or an answer.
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

export interface LioraNote {
  id: string;
  text: string;
  updatedAt: string;
}

/** One thumb. No question and no answer. */
export interface LioraRating {
  id: string;
  skill: string;
  rating: 'up' | 'down';
  model: string;
  pageKind: string;
  ratedAt: string;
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
  /** Every question so far, visits included. The free start has a total. */
  getAsksEver(doctorId: string): Promise<number>;
  /** Visit asks. Kept apart from the other pages. The daily limit adds the two. */
  getVisitAsks(doctorId: string, day: string): Promise<number>;
  countVisitAsk(
    doctorId: string,
    day: string,
    tokensSent: number,
    tokensReceived: number
  ): Promise<void>;
  getProfile(doctorId: string): Promise<LioraProfileFields>;
  saveProfile(doctorId: string, fields: LioraProfileFields): Promise<void>;
  clearProfile(doctorId: string): Promise<void>;
  listNotes(doctorId: string): Promise<LioraNote[]>;
  addNote(doctorId: string, note: LioraNote): Promise<void>;
  updateNote(doctorId: string, id: string, text: string, at: string): Promise<boolean>;
  deleteNote(doctorId: string, id: string): Promise<boolean>;
  clearNotes(doctorId: string): Promise<void>;
  getRating(doctorId: string, id: string): Promise<LioraRating | null>;
  /** Writes this doctor's row. Returns null when the id belongs to someone else. A change keeps the first skill, model, and page kind. */
  saveRating(doctorId: string, rating: LioraRating): Promise<LioraRating | null>;
  clearRating(doctorId: string, id: string): Promise<boolean>;
}

interface UsageRow {
  asks: number;
  tokensSent: number;
  tokensReceived: number;
}

interface NoteRow {
  id: string;
  line: string;
  updated_at: string;
}

export function createMemoryLioraStore(): LioraStore {
  const agreements = new Map<string, LioraAgreement>();
  const usage = new Map<string, UsageRow>();
  const visitUsage = new Map<string, UsageRow>();
  const profiles = new Map<string, LioraProfileFields>();
  const notes = new Map<string, LioraNote[]>();
  const ratings = new Map<string, LioraRating & { doctorId: string }>();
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
    async getAsksEver(doctorId): Promise<number> {
      return [usage, visitUsage]
        .flatMap((days) => [...days])
        .filter(([key]) => key.startsWith(`${doctorId}:`))
        .reduce((total, [, row]) => total + row.asks, 0);
    },
    async getVisitAsks(doctorId, day): Promise<number> {
      return visitUsage.get(`${doctorId}:${day}`)?.asks ?? 0;
    },
    countVisitAsk(doctorId, day, tokensSent, tokensReceived): Promise<void> {
      return enqueue(() => {
        const key = `${doctorId}:${day}`;
        const current = visitUsage.get(key) ?? { asks: 0, tokensSent: 0, tokensReceived: 0 };
        visitUsage.set(key, {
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
    async listNotes(doctorId): Promise<LioraNote[]> {
      return (notes.get(doctorId) ?? [])
        .map((note) => ({ ...note }))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    },
    async addNote(doctorId, note): Promise<void> {
      const current = notes.get(doctorId) ?? [];
      notes.set(doctorId, [...current, { ...note }]);
    },
    async updateNote(doctorId, id, text, at): Promise<boolean> {
      const current = notes.get(doctorId) ?? [];
      const index = current.findIndex((note) => note.id === id);
      if (index < 0) return false;
      const next = current.slice();
      next[index] = { id, text, updatedAt: at };
      notes.set(doctorId, next);
      return true;
    },
    async deleteNote(doctorId, id): Promise<boolean> {
      const current = notes.get(doctorId) ?? [];
      const next = current.filter((note) => note.id !== id);
      if (next.length === current.length) return false;
      notes.set(doctorId, next);
      return true;
    },
    async clearNotes(doctorId): Promise<void> {
      notes.delete(doctorId);
    },
    async getRating(doctorId, id): Promise<LioraRating | null> {
      const row = ratings.get(id);
      if (!row || row.doctorId !== doctorId) return null;
      return {
        id: row.id,
        skill: row.skill,
        rating: row.rating,
        model: row.model,
        pageKind: row.pageKind,
        ratedAt: row.ratedAt,
      };
    },
    async saveRating(doctorId, rating): Promise<LioraRating | null> {
      const current = ratings.get(rating.id);
      if (current && current.doctorId !== doctorId) return null;
      const next: LioraRating & { doctorId: string } = current
        ? { ...current, rating: rating.rating, ratedAt: rating.ratedAt }
        : { ...rating, doctorId };
      ratings.set(rating.id, next);
      return {
        id: next.id,
        skill: next.skill,
        rating: next.rating,
        model: next.model,
        pageKind: next.pageKind,
        ratedAt: next.ratedAt,
      };
    },
    async clearRating(doctorId, id): Promise<boolean> {
      const current = ratings.get(id);
      if (!current || current.doctorId !== doctorId) return false;
      ratings.delete(id);
      return true;
    },
  };
}

function admin(): SupabaseClient {
  const client = getSupabaseAdminClient();
  if (!client) {
    throw new ServiceUnavailableError('AxoAid is not available right now.');
  }
  return client;
}

function noteFromRow(row: NoteRow): LioraNote {
  return { id: row.id, text: row.line, updatedAt: row.updated_at };
}

interface RatingRow {
  id: string;
  skill: string;
  rating: 'up' | 'down';
  model: string;
  page_kind: string;
  rated_at: string;
}

function ratingFromRow(row: RatingRow): LioraRating {
  return {
    id: row.id,
    skill: row.skill,
    rating: row.rating,
    model: row.model,
    pageKind: row.page_kind,
    ratedAt: row.rated_at,
  };
}

export function createSupabaseLioraStore(): LioraStore {
  return {
    async getAgreement(doctorId): Promise<LioraAgreement | null> {
      const { data, error } = await admin()
        .from('liora_agreements')
        .select('agreed_version, agreed_at, withdrawn_at')
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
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
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async withdrawAgreement(doctorId, at): Promise<void> {
      const { error } = await admin()
        .from('liora_agreements')
        .update({ withdrawn_at: at })
        .eq('doctor_id', doctorId);
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async getAsks(doctorId, day): Promise<number> {
      const { data, error } = await admin()
        .from('liora_daily_usage')
        .select('asks')
        .eq('doctor_id', doctorId)
        .eq('day', day)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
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
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async getAsksEver(doctorId): Promise<number> {
      const totals = await Promise.all(
        ['liora_daily_usage', 'clinical_ai_daily_usage'].map(async (table) => {
          const { data, error } = await admin().from(table).select('asks').eq('doctor_id', doctorId);
          if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
          return (data ?? []).reduce((total, row) => total + (Number(row.asks) || 0), 0);
        })
      );
      return totals.reduce((total, asks) => total + asks, 0);
    },
    async getVisitAsks(doctorId, day): Promise<number> {
      const { data, error } = await admin()
        .from('clinical_ai_daily_usage')
        .select('asks')
        .eq('doctor_id', doctorId)
        .eq('day', day)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
      if (!data) return 0;
      return Number((data as { asks: number }).asks) || 0;
    },
    async countVisitAsk(doctorId, day, tokensSent, tokensReceived): Promise<void> {
      const { error } = await admin().rpc('clinical_ai_count_ask', {
        p_doctor_id: doctorId,
        p_day: day,
        p_tokens_sent: tokensSent,
        p_tokens_received: tokensReceived,
      });
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async getProfile(doctorId): Promise<LioraProfileFields> {
      const { data, error } = await admin()
        .from('liora_profiles')
        .select('city, languages, claims')
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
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
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async clearProfile(doctorId): Promise<void> {
      const { error } = await admin().from('liora_profiles').delete().eq('doctor_id', doctorId);
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async listNotes(doctorId): Promise<LioraNote[]> {
      const { data, error } = await admin()
        .from('liora_notes')
        .select('id, line, updated_at')
        .eq('doctor_id', doctorId)
        .order('updated_at', { ascending: false });
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
      return ((data ?? []) as NoteRow[]).map(noteFromRow);
    },
    async addNote(doctorId, note): Promise<void> {
      const { error } = await admin().from('liora_notes').insert({
        id: note.id,
        doctor_id: doctorId,
        line: note.text,
        updated_at: note.updatedAt,
      });
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async updateNote(doctorId, id, text, _at): Promise<boolean> {
      const { data, error } = await admin()
        .from('liora_notes')
        .update({ line: text })
        .eq('doctor_id', doctorId)
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
      return Boolean(data);
    },
    async deleteNote(doctorId, id): Promise<boolean> {
      const { data, error } = await admin()
        .from('liora_notes')
        .delete()
        .eq('doctor_id', doctorId)
        .eq('id', id)
        .select('id');
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
      return Array.isArray(data) && data.length > 0;
    },
    async clearNotes(doctorId): Promise<void> {
      const { error } = await admin().from('liora_notes').delete().eq('doctor_id', doctorId);
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
    },
    async getRating(doctorId, id): Promise<LioraRating | null> {
      const { data, error } = await admin()
        .from('liora_ratings')
        .select('id, skill, rating, model, page_kind, rated_at')
        .eq('doctor_id', doctorId)
        .eq('id', id)
        .maybeSingle();
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
      if (!data) return null;
      return ratingFromRow(data as RatingRow);
    },
    async saveRating(doctorId, rating): Promise<LioraRating | null> {
      const { data: existing, error: readError } = await admin()
        .from('liora_ratings')
        .select('doctor_id')
        .eq('id', rating.id)
        .maybeSingle();
      if (readError) throw new ServiceUnavailableError('AxoAid is not available right now.');
      const owner = existing as { doctor_id: string } | null;
      if (owner && owner.doctor_id !== doctorId) return null;
      if (owner) {
        const { data, error } = await admin()
          .from('liora_ratings')
          .update({ rating: rating.rating })
          .eq('doctor_id', doctorId)
          .eq('id', rating.id)
          .select('id, skill, rating, model, page_kind, rated_at')
          .maybeSingle();
        if (error || !data) throw new ServiceUnavailableError('AxoAid is not available right now.');
        return ratingFromRow(data as RatingRow);
      }
      const { data, error } = await admin()
        .from('liora_ratings')
        .insert({
          id: rating.id,
          doctor_id: doctorId,
          skill: rating.skill,
          rating: rating.rating,
          model: rating.model,
          page_kind: rating.pageKind,
        })
        .select('id, skill, rating, model, page_kind, rated_at')
        .single();
      if (error || !data) throw new ServiceUnavailableError('AxoAid is not available right now.');
      return ratingFromRow(data as RatingRow);
    },
    async clearRating(doctorId, id): Promise<boolean> {
      const { data, error } = await admin()
        .from('liora_ratings')
        .delete()
        .eq('doctor_id', doctorId)
        .eq('id', id)
        .select('id');
      if (error) throw new ServiceUnavailableError('AxoAid is not available right now.');
      return Array.isArray(data) && data.length > 0;
    },
  };
}
