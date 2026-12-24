import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const guides = jest.fn<() => Promise<unknown[]>>();
const visitFiles = jest.fn<() => Promise<unknown[]>>();
const warn = jest.fn();

jest.mock('../../../src/services/prescription-handout-service', () => ({
  listHandoutsForRxLink: guides,
}));
jest.mock('../../../src/services/prescription-attachment-service', () => ({
  listAdviceHandoutsForPublicShare: visitFiles,
}));
jest.mock('../../../src/config/logger', () => ({ logger: { warn } }));

import { loadPrescriptionEmailFiles } from '../../../src/services/prescription-email-files';

const MB = 1024 * 1024;
const file = (label: string, file_type: string) => ({
  id: label,
  label,
  file_type,
  download_url: `https://files.test/${encodeURIComponent(label)}`,
});

describe('the files attached to a prescription email', () => {
  let sizes: Record<string, number>;
  let fetchMock: jest.SpiedFunction<typeof fetch>;

  beforeEach(() => {
    sizes = {};
    guides.mockResolvedValue([]);
    visitFiles.mockResolvedValue([]);
    fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
      const label = decodeURIComponent(String(url).split('/').pop()!);
      if (label === 'Broken') return new Response(null, { status: 404 });
      return new Response(Buffer.alloc(sizes[label] ?? 10));
    });
  });

  afterEach(() => {
    fetchMock.mockRestore();
    jest.clearAllMocks();
  });

  it('attaches guides and visit files under names that open', async () => {
    guides.mockResolvedValue([file('Knee care', 'application/pdf')]);
    visitFiles.mockResolvedValue([file('exercise.JPEG', 'image/jpeg'), file('a/b:c', 'image/png')]);

    const { attachments, leftOut } = await loadPrescriptionEmailFiles('rx', 'corr');

    expect(attachments.map((a) => a.filename)).toEqual(['Knee care.pdf', 'exercise.JPEG', 'a b c.png']);
    expect(leftOut).toBe(0);
  });

  it('never opens a pasted link or a video, and says something was left out', async () => {
    guides.mockResolvedValue([file('Site', 'text/uri-list'), file('Clip', 'video/mp4')]);

    expect(await loadPrescriptionEmailFiles('rx', 'corr')).toEqual({ attachments: [], leftOut: 2 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the email small enough to be delivered', async () => {
    sizes = { Big: 9 * MB, Second: 8 * MB, Small: 1 * MB };
    guides.mockResolvedValue(['Big', 'Second', 'Small'].map((label) => file(label, 'application/pdf')));

    const { attachments, leftOut } = await loadPrescriptionEmailFiles('rx', 'corr');

    expect(attachments.map((a) => a.filename)).toEqual(['Big.pdf', 'Small.pdf']);
    expect(leftOut).toBe(1);
  });

  it('goes on without a file or a list that cannot be read, and logs no name', async () => {
    guides.mockRejectedValue(new Error('Knee care'));
    visitFiles.mockResolvedValue([file('Broken', 'application/pdf'), file('Fine', 'application/pdf')]);

    const { attachments, leftOut } = await loadPrescriptionEmailFiles('rx', 'corr');

    expect(attachments.map((a) => a.filename)).toEqual(['Fine.pdf']);
    expect(leftOut).toBe(1);
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/Knee|Broken|files\.test/);
  });
});
