/** The copy of a video that every phone can play. The converter is not run here. */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const upload = jest.fn(async () => ({ error: null }));
jest.mock('../../../src/services/handout-storage', () => ({
  handoutBucket: () => ({ upload }),
  saveHandoutFileTo: jest.fn(async () => undefined),
  signHandoutFile: jest.fn(),
}));
jest.mock('../../../src/services/handout-media', () => ({
  inTempFolder: jest.fn(),
  makePhoneVideo: jest.fn(),
}));

import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { logger } from '../../../src/config/logger';
import { inTempFolder, makePhoneVideo } from '../../../src/services/handout-media';
import { signHandoutFile } from '../../../src/services/handout-storage';
import { signHandoutVideo, startPhoneCopy } from '../../../src/services/handout-video-service';

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(inTempFolder).mockImplementation(async (job) => {
    const folder = await mkdtemp(join(tmpdir(), 'handout-test-'));
    return job(folder).finally(() => rm(folder, { recursive: true }));
  });
  jest.mocked(makePhoneVideo).mockImplementation(async (_from, to) => writeFile(to, 'small'));
});

describe('phone copies', () => {
  it('saves one copy beside the original, however often it is asked for', async () => {
    await Promise.all([startPhoneCopy('doc/a.mov'), startPhoneCopy('doc/a.mov')]);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenCalledWith('doc/a.play.mp4', Buffer.from('small'), {
      contentType: 'video/mp4',
      upsert: true,
    });
  });

  it('makes one at a time', async () => {
    let running = 0;
    let most = 0;
    jest.mocked(makePhoneVideo).mockImplementation(async (_from, to) => {
      most = Math.max(most, (running += 1));
      await new Promise((done) => setTimeout(done, 5));
      running -= 1;
      await writeFile(to, 'small');
    });
    await Promise.all(['doc/1.mp4', 'doc/2.mp4', 'doc/3.mp4'].map(startPhoneCopy));
    expect(most).toBe(1);
    expect(upload).toHaveBeenCalledTimes(3);
  });

  it('tries a bad file once, logs no path, and goes on with the next', async () => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    jest.mocked(makePhoneVideo).mockRejectedValueOnce(new Error('failed: doc/bad.mov'));
    await startPhoneCopy('doc/bad.mov');
    await startPhoneCopy('doc/bad.mov');
    await startPhoneCopy('doc/good.mov');
    expect(makePhoneVideo).toHaveBeenCalledTimes(2);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('bad.mov');
  });

  it('opens the original until the copy is there, and makes a copy that went missing', async () => {
    jest
      .mocked(signHandoutFile)
      .mockImplementation(async (path) => (path.endsWith('.play.mp4') ? null : `signed:${path}`));
    expect(await signHandoutVideo('doc/lost.mov')).toBe('signed:doc/lost.mov');
    await startPhoneCopy('doc/lost.mov');
    expect(upload).toHaveBeenCalledTimes(1);

    jest.mocked(signHandoutFile).mockImplementation(async (path) => `signed:${path}`);
    expect(await signHandoutVideo('doc/lost.mov')).toBe('signed:doc/lost.play.mp4');
  });
});
