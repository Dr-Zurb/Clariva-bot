/**
 * The posting plan a doctor makes for their Instagram page. One per doctor.
 * The words are the doctor's own and are never logged.
 */

import { getSupabaseAdminClient } from '../config/database';
import type { PostingPlan, PostingPlanFields } from '../types/social-check-up';
import { InternalError } from '../utils/errors';
import { handleSupabaseError } from '../utils/db-helpers';

const TABLE = 'social_posting_plans';
const COLUMNS = 'topics, audience, language, posts_per_week, series, weekly_ideas, pace_since, updated_at';

type PlanRow = {
  topics: string[];
  audience: string;
  language: string;
  posts_per_week: number;
  series: string;
  weekly_ideas: boolean;
  pace_since: string;
  updated_at: string;
};

function fromRow(row: PlanRow): PostingPlan {
  return {
    topics: row.topics,
    audience: row.audience,
    language: row.language,
    postsPerWeek: row.posts_per_week,
    series: row.series,
    weeklyIdeas: row.weekly_ideas,
    paceSince: row.pace_since,
    updatedAt: row.updated_at,
  };
}

export async function getPostingPlan(doctorId: string, correlationId: string): Promise<PostingPlan | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const { data, error } = await admin.from(TABLE).select(COLUMNS).eq('doctor_id', doctorId).maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  return data ? fromRow(data as PlanRow) : null;
}

export async function savePostingPlan(
  doctorId: string,
  fields: PostingPlanFields & { weeklyIdeas?: boolean },
  correlationId: string,
  now: Date = new Date()
): Promise<PostingPlan> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const current = await getPostingPlan(doctorId, correlationId);
  const at = now.toISOString();
  const { data, error } = await admin
    .from(TABLE)
    .upsert(
      {
        doctor_id: doctorId,
        topics: fields.topics,
        audience: fields.audience,
        language: fields.language,
        posts_per_week: fields.postsPerWeek,
        series: fields.series,
        // On from the start, and left as it was when it is not sent.
        ...(fields.weeklyIdeas === undefined ? {} : { weekly_ideas: fields.weeklyIdeas }),
        pace_since: current?.postsPerWeek === fields.postsPerWeek ? current.paceSince : at,
        updated_at: at,
      },
      { onConflict: 'doctor_id' }
    )
    .select(COLUMNS)
    .single();
  if (error) handleSupabaseError(error, correlationId);
  return fromRow(data as PlanRow);
}
