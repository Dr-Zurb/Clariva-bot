import { describe, expect, it } from '@jest/globals';

import { boardTextForSkill, describeBoard, type BoardCardSnapshot } from '../../../../src/services/liora/board';

const NOW = new Date('2026-11-24T00:00:00.000Z');

function ago(days: number): string {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

describe('Halo Sense board state', () => {
  it('reads 2 making cards and a 9 day wait, and leaves the bin, posted, and custom cards out', () => {
    const text = describeBoard(
      [
        { stage: 'making', title: 'Older card', updatedAt: ago(9) },
        { stage: 'making', title: 'Newer card', updatedAt: ago(1) },
        { stage: 'thoughts', title: 'Winter skin', updatedAt: ago(2) },
        { stage: 'thoughts', title: 'Binned idea', updatedAt: ago(3), deletedAt: NOW.toISOString() },
        { stage: 'posted', title: 'Already out', updatedAt: ago(20) },
        { stage: 'custom', title: 'Extra column', updatedAt: ago(4) },
        { stage: 'chosen', title: 'Picked', updatedAt: ago(1) },
        { stage: 'ready', title: 'Done piece', updatedAt: ago(1) },
      ],
      NOW
    );
    expect(text).toContain('Making: 2');
    expect(text).toContain('Oldest Making card: 9 days');
    expect(text).toContain('Thoughts and ideas: 1');
    expect(text).toContain('Chosen: 1');
    expect(text).toContain('Ready: 1');
    expect(text).toContain('- Winter skin');
    expect(text).not.toContain('Binned idea');
    expect(text).not.toContain('Already out');
    expect(text).not.toContain('Extra column');
    expect(text).not.toContain('Older card');
    expect(text).not.toContain('Done piece');
  });

  it('gives an empty board zeros', () => {
    const text = describeBoard([], NOW);
    expect(text).toContain('Thoughts and ideas: 0');
    expect(text).toContain('Chosen: 0');
    expect(text).toContain('Making: 0');
    expect(text).toContain('Ready: 0');
    expect(text).toContain('Oldest Making card: 0 days');
    expect(text).toContain('(none)');
  });

  it('does not read a note that was attached to a card', () => {
    const card = {
      stage: 'thoughts',
      title: 'Visible title',
      updatedAt: ago(1),
      note: 'secret-note-xyz',
    } as BoardCardSnapshot;
    expect(describeBoard([card], NOW)).not.toContain('secret-note-xyz');
  });

  it('never returns another doctor’s cards, and a failed read is nothing', async () => {
    const byDoctor: Record<string, readonly BoardCardSnapshot[]> = {
      'doctor-a': [
        { stage: 'making', title: 'Wait one', updatedAt: ago(9) },
        { stage: 'making', title: 'Wait two', updatedAt: ago(2) },
        { stage: 'thoughts', title: 'secret-title-xyz', updatedAt: ago(1) },
      ],
      'doctor-b': [],
    };
    const seen: string[] = [];
    const list = async (correlationId: string, doctorId: string): Promise<readonly BoardCardSnapshot[]> => {
      seen.push(`${correlationId}:${doctorId}`);
      return byDoctor[doctorId] ?? [];
    };
    const own = await boardTextForSkill('doctor-a', 'corr-1', { list, now: () => NOW });
    const other = await boardTextForSkill('doctor-b', 'corr-1', { list, now: () => NOW });
    expect(seen).toEqual(['corr-1:doctor-a', 'corr-1:doctor-b']);
    expect(own).toContain('Making: 2');
    expect(own).toContain('Oldest Making card: 9 days');
    expect(own).toContain('secret-title-xyz');
    expect(other).toContain('Making: 0');
    expect(other).not.toContain('secret-title-xyz');

    const empty = await boardTextForSkill('doctor-b', 'corr-1', {
      list: async () => [],
      now: () => NOW,
    });
    expect(empty).toContain('Making: 0');

    const failed = await boardTextForSkill('doctor-a', 'corr-1', {
      list: async () => {
        throw new Error('db down secret-title-xyz');
      },
    });
    expect(failed).toBeNull();
  });
});
