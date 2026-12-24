import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it, jest } from '@jest/globals';

const order = jest.fn<(column: string, options: unknown) => Promise<unknown>>();
jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ order }) }) }),
    storage: {
      from: () => ({
        createSignedUrl: async (path: string) => ({
          data: { signedUrl: `https://files.test/${path}` },
          error: null,
        }),
      }),
    },
  }),
}));

import { listAdviceHandoutsForPublicShare } from '../../../src/services/prescription-attachment-service';

describe('the visit files a patient can open', () => {
  it('are only the ones added as advice, sorted by a column the table has', async () => {
    order.mockResolvedValue({
      data: [
        { id: 'a', file_path: 'doc/rx/advice/Exercises.pdf', file_type: 'application/pdf' },
        { id: 'b', file_path: 'doc/rx/objective/wound.jpg', file_type: 'image/jpeg' },
      ],
      error: null,
    });

    expect(await listAdviceHandoutsForPublicShare('rx', 'corr')).toEqual([
      {
        id: 'a',
        file_type: 'application/pdf',
        label: 'Exercises.pdf',
        download_url: 'https://files.test/doc/rx/advice/Exercises.pdf',
      },
    ]);

    const migration = readFileSync(
      resolve(__dirname, '../../../migrations/026_prescriptions.sql'),
      'utf8'
    );
    const table = migration
      .split('CREATE TABLE IF NOT EXISTS prescription_attachments (')[1]!
      .split(');')[0]!;

    expect(table).toMatch(new RegExp(`^\\s*${order.mock.calls[0]![0]}\\s`, 'm'));
  });
});
