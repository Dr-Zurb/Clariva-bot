import { describe, expect, it } from '@jest/globals';

import { profilePatchSchema } from '../../../../src/controllers/liora-controller';
import {
  clearHaloSenseProfile,
  formatHaloSenseProfile,
  getHaloSenseProfile,
  HALO_SENSE_PROFILE_EMPTY,
  patchHaloSenseProfile,
  profileTextForSkill,
} from '../../../../src/services/liora/profile';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { ForbiddenError } from '../../../../src/utils/errors';

function deps(specialty = 'Dermatology') {
  return {
    store: createMemoryLioraStore(),
    specialty: async () => specialty,
    enabled: true,
  };
}

describe('Halo Sense profile', () => {
  it('reads specialty from the caller and stores only city, languages, and claims', async () => {
    const kit = deps();
    const saved = await patchHaloSenseProfile(
      'doctor-a',
      { city: ' Pune ', languages: ['English', 'english', 'Hindi'], claims: ['No cure claims'] },
      kit
    );
    expect(saved).toEqual({
      specialty: 'Dermatology',
      city: 'Pune',
      languages: ['English', 'Hindi'],
      claims: ['No cure claims'],
    });
    expect(formatHaloSenseProfile(saved)).toContain('City: Pune');
    expect(formatHaloSenseProfile(saved)).toContain('Will not claim:');
    const cleared = await clearHaloSenseProfile('doctor-a', kit);
    expect(cleared.specialty).toBe('Dermatology');
    expect(cleared.city).toBeNull();
    expect(cleared.claims).toEqual([]);
    expect(await kit.store.getProfile('doctor-a')).toEqual({ city: null, languages: [], claims: [] });
  });

  it('keeps a city patch from wiping claims', async () => {
    const kit = deps();
    await patchHaloSenseProfile('doctor-a', { claims: ['No cure claims'] }, kit);
    const next = await patchHaloSenseProfile('doctor-a', { city: 'Pune' }, kit);
    expect(next.claims).toEqual(['No cure claims']);
    expect(next.city).toBe('Pune');
  });

  it('refuses the profile when Halo Sense is off, and omits it when the read fails', async () => {
    const kit = deps();
    await expect(getHaloSenseProfile('doctor-a', { ...kit, enabled: false })).rejects.toBeInstanceOf(
      ForbiddenError
    );
    const text = await profileTextForSkill('doctor-a', {
      ...kit,
      specialty: async () => {
        throw new Error('City: Pune');
      },
    });
    expect(text).toBeNull();
    const empty = await profileTextForSkill('doctor-a', deps(null as unknown as string));
    expect(empty).toBe(HALO_SENSE_PROFILE_EMPTY);
  });

  it('rejects a body that tries to write specialty or an over-long list', () => {
    expect(profilePatchSchema.safeParse({ specialty: 'Cardiology' }).success).toBe(false);
    expect(profilePatchSchema.safeParse({}).success).toBe(false);
    expect(profilePatchSchema.safeParse({ city: 'Pune' }).success).toBe(true);
    const tooMany = profilePatchSchema.safeParse({ languages: Array.from({ length: 9 }, (_, i) => `Lang ${i}`) });
    expect(tooMany.success).toBe(false);
    expect(JSON.stringify(tooMany)).not.toContain('Lang 0');
  });
});
