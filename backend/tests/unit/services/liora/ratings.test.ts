import { readFileSync } from 'fs';
import { resolve } from 'path';

import { describe, expect, it } from '@jest/globals';
import { ZodError } from 'zod';

import { ratingBodySchema } from '../../../../src/controllers/liora-controller';
import { clearHaloSenseAccountData } from '../../../../src/services/account-deletion-pii-scrub';
import {
  clearHaloSenseRating,
  HALO_SENSE_RATE_MISSING,
  HALO_SENSE_RATE_OFF,
  setHaloSenseRating,
} from '../../../../src/services/liora/ratings';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { ForbiddenError, NotFoundError } from '../../../../src/utils/errors';

const ID = '11111111-1111-4111-8111-111111111111';
const WHEN = new Date('2026-11-25T12:00:00.000Z');

function deps() {
  const store = createMemoryLioraStore();
  return {
    store,
    deps: { store, enabled: true, now: () => WHEN },
  };
}

const ticket = {
  id: ID,
  skill: 'coach',
  model: 'gpt-4o-mini',
  pageKind: 'content' as const,
};

describe('Halo Sense ratings', () => {
  it('saves, changes, and clears one rating, and a second doctor cannot touch it', async () => {
    const { store, deps: kit } = deps();
    const saved = await setHaloSenseRating({ doctorId: 'doctor-a', ...ticket, rating: 'up' }, kit);
    expect(saved.rating).toMatchObject({ rating: 'up', skill: 'coach', model: 'gpt-4o-mini', pageKind: 'content' });
    expect(JSON.stringify(saved)).not.toContain('question');

    const changed = await setHaloSenseRating(
      { doctorId: 'doctor-a', ...ticket, skill: 'writing', rating: 'down' },
      kit
    );
    expect(changed.rating.rating).toBe('down');
    expect(changed.rating.skill).toBe('coach');

    expect(await store.getRating('doctor-b', ID)).toBeNull();
    await expect(
      setHaloSenseRating({ doctorId: 'doctor-b', ...ticket, rating: 'up' }, kit)
    ).rejects.toThrow(HALO_SENSE_RATE_MISSING);
    await expect(clearHaloSenseRating({ doctorId: 'doctor-b', id: ID }, kit)).rejects.toBeInstanceOf(
      NotFoundError
    );
    expect((await store.getRating('doctor-a', ID))?.rating).toBe('down');

    await clearHaloSenseRating({ doctorId: 'doctor-a', id: ID }, kit);
    expect(await store.getRating('doctor-a', ID)).toBeNull();
  });

  it('refuses a body that carries text', () => {
    expect(() =>
      ratingBodySchema.parse({ ...ticket, rating: 'up', text: 'the reply words' })
    ).toThrow(ZodError);
  });

  it('stays off when the switch is off', async () => {
    const { deps: kit } = deps();
    await expect(
      setHaloSenseRating({ doctorId: 'doctor-a', ...ticket, rating: 'up' }, { ...kit, enabled: false })
    ).rejects.toThrow(HALO_SENSE_RATE_OFF);
    await expect(
      setHaloSenseRating({ doctorId: 'doctor-a', ...ticket, rating: 'up' }, { ...kit, enabled: false })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('account deletion clears ratings', async () => {
    const seen: string[] = [];
    await clearHaloSenseAccountData('doctor-a', {
      from(table) {
        return {
          delete: () => ({
            eq: async (_column, id) => {
              seen.push(`${table}:${id}`);
              return { error: null };
            },
          }),
        };
      },
    });
    expect(seen).toContain('liora_ratings:doctor-a');
  });

  it('the migration stores no reply text and lets a doctor read only their own rows', () => {
    const sql = readFileSync(resolve(__dirname, '../../../../migrations/290_liora_ratings.sql'), 'utf8');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('FOR SELECT');
    expect(sql).toContain('doctor_id = auth.uid()');
    expect(sql).not.toContain('FOR INSERT');
    expect(sql).not.toContain('FOR UPDATE');
    expect(sql).not.toContain('FOR DELETE');
    const table = sql.slice(sql.indexOf('CREATE TABLE'), sql.indexOf('COMMENT ON TABLE'));
    expect(table).not.toContain('question');
    expect(table).not.toContain('answer');
  });
});
