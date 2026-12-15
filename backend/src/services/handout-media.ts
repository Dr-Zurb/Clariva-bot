/** Changes the doctor's own photos and videos into a form that works everywhere. */

import { execFile } from 'child_process';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';

const run = promisify(execFile);

/** A folder for this job only. It is deleted afterwards, whatever happens. */
export async function inTempFolder<T>(job: (folder: string) => Promise<T>): Promise<T> {
  const folder = await mkdtemp(join(tmpdir(), 'handout-'));
  try {
    return await job(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/**
 * The kind of file is named, and not left to ffmpeg to find out. A playlist that
 * is uploaded as a video could otherwise make it open other files on the server.
 */
type InputFormat = 'mov' | 'jpeg_pipe' | 'png_pipe' | 'webp_pipe';
const PHOTO_FORMAT: Record<string, InputFormat> = {
  'image/jpeg': 'jpeg_pipe',
  'image/png': 'png_pipe',
  'image/webp': 'webp_pipe',
};
const input = (format: InputFormat, source: string): string[] => [
  ...['-protocol_whitelist', 'file', '-f', format, '-i', source],
];

async function ffmpeg(args: string[], timeout: number): Promise<void> {
  if (!ffmpegPath) throw new Error('ffmpeg is missing');
  await run(ffmpegPath, ['-y', '-loglevel', 'error', ...args], { timeout });
}

/**
 * Phones film in formats that some other phones cannot play, and in sizes that use
 * up a patient's data. This makes an H.264 MP4 of at most 720p that starts at once.
 *
 * One thread on purpose: it is slower, but a 4K video then needs about 290 MB and
 * leaves the server free for the clinic.
 */
export async function makePhoneVideo(source: string, target: string): Promise<void> {
  const side = (name: 'iw' | 'ih'): string => `'trunc(${name}*min(1,720/min(iw,ih))/2)*2'`;
  await ffmpeg(
    [
      ...['-threads', '1', ...input('mov', source)],
      ...['-map', '0:v:0', '-map', '0:a:0?'],
      ...['-vf', `scale=w=${side('iw')}:h=${side('ih')}`, '-fpsmax', '30'],
      ...['-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast', '-crf', '25'],
      ...['-pix_fmt', 'yuv420p', '-movflags', '+faststart'],
      ...['-c:a', 'aac', '-ac', '2', '-b:a', '96k', target],
    ],
    15 * 60_000
  );
}

/**
 * A photo the right way up and in a size for one printed page. The type of
 * `target` decides the new format: a WebP cannot be put in a PDF.
 */
export async function makePrintPhoto(
  source: string,
  fileType: string,
  target: string
): Promise<void> {
  const format = PHOTO_FORMAT[fileType];
  if (!format) throw new Error('Not a photo');
  const fit = "'min(1,2400/max(iw,ih))'";
  await ffmpeg(
    [
      ...input(format, source),
      '-frames:v',
      '1',
      '-vf',
      `scale=w=iw*${fit}:h=ih*${fit}`,
      '-q:v',
      '2',
      target,
    ],
    60_000
  );
}
