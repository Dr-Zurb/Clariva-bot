/**
 * Halo Sense rating readout. On demand only. Not part of the test run.
 *
 * Prints up and down counts per skill and week. No doctor id and no words.
 * A cell with fewer than 3 doctors prints "too few".
 *
 *   npm run liora:ratings
 *   npm run liora:ratings -- --model gpt-4o-mini
 */

import 'dotenv/config';

import { env } from '../src/config/env';
import { getSupabaseAdminClient } from '../src/config/database';
import { HALO_SENSE_RATE_MODEL } from '../src/services/liora/ratings';
import { ratingReadout, type RatingReadoutSource } from '../src/services/liora/rating-readout';

function modelArg(argv: readonly string[]): string | undefined {
  const index = argv.indexOf('--model');
  if (index < 0) return undefined;
  const value = argv[index + 1] ?? '';
  if (!HALO_SENSE_RATE_MODEL.test(value)) {
    process.stderr.write('That model name is not valid.\n');
    process.exit(1);
  }
  return value;
}

async function main(): Promise<void> {
  if (!env.SUPABASE_URL) {
    process.stderr.write('Halo Sense ratings need the database settings.\n');
    process.exit(1);
  }
  const admin = getSupabaseAdminClient();
  if (!admin) {
    process.stderr.write('Halo Sense ratings need the database settings.\n');
    process.exit(1);
  }
  const model = modelArg(process.argv);
  const { data, error } = await admin.from('liora_ratings').select('skill, rating, model, doctor_id, rated_at');
  if (error) {
    process.stderr.write('Could not read ratings.\n');
    process.exit(1);
  }
  const rows = ((data ?? []) as {
    skill: string;
    rating: 'up' | 'down';
    model: string;
    doctor_id: string;
    rated_at: string;
  }[]).map(
    (row): RatingReadoutSource => ({
      skill: row.skill,
      rating: row.rating,
      model: row.model,
      doctorId: row.doctor_id,
      ratedAt: row.rated_at,
    })
  );
  const lines = ratingReadout(rows, model);
  if (model) process.stdout.write(`Model: ${model}\n`);
  process.stdout.write('skill\tweek\tup\tdown\tshare up\n');
  for (const line of lines) {
    process.stdout.write(`${line.skill}\t${line.week}\t${line.up}\t${line.down}\t${line.shareUp}\n`);
  }
  if (lines.length === 0) process.stdout.write('No ratings.\n');
}

void main();
