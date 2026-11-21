/**
 * Chrome will not play a QuickTime .mov. A copy in H.264 MP4 will.
 * The path is not logged.
 */

import { execFile } from 'child_process';
import { randomUUID } from 'crypto';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';

const execFileAsync = promisify(execFile);

export async function toPlayableMp4(input: Buffer): Promise<Buffer> {
  if (!ffmpegPath) throw new Error('container');
  const dir = await mkdtemp(join(tmpdir(), `play-${randomUUID()}-`));
  const source = join(dir, 'in.bin');
  const output = join(dir, 'out.mp4');
  try {
    await writeFile(source, input);
    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-i',
        source,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-vf',
        'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-profile:v',
        'high',
        '-preset',
        'veryfast',
        '-crf',
        '23',
        '-movflags',
        '+faststart',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        output,
      ],
      { timeout: 120000 }
    );
    return await readFile(output);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
