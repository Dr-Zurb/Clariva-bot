import { execFile } from 'child_process';
import { mkdtemp, rm, readFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';
import { toPlayableMp4 } from '../../../src/services/playable-video';

const execFileAsync = promisify(execFile);

describe('playable video', () => {
  it('writes an MP4 a browser can open', async () => {
    if (!ffmpegPath) return;
    const dir = await mkdtemp(join(tmpdir(), 'play-src-'));
    const source = join(dir, 'clip.mov');
    try {
      await execFileAsync(
        ffmpegPath,
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'color=c=blue:s=64x64:d=0.2',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          source,
        ],
        { timeout: 20000 }
      );
      const out = await toPlayableMp4(await readFile(source));
      expect(out.subarray(4, 8).toString('ascii')).toBe('ftyp');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 30000);
});
