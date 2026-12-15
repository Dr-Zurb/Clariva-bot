/** The real converter, on small files made here. */

import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { execFileSync } from 'child_process';
import { existsSync } from 'fs';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import ffmpegPath from 'ffmpeg-static';
import { PDFDocument } from 'pdf-lib';
import { inTempFolder, makePhoneVideo, makePrintPhoto } from '../../../src/services/handout-media';

let folder: string;
const at = (name: string): string => join(folder, name);
const make = (...args: string[]): void => {
  execFileSync(ffmpegPath!, ['-y', '-loglevel', 'error', '-f', 'lavfi', ...args]);
};

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'handout-media-'));
});
afterAll(() => rm(folder, { recursive: true }));

describe('handout media', () => {
  it('makes a video of a tall phone clip', async () => {
    make('-i', 'testsrc=size=1080x1920:rate=5', '-t', '1', '-c:v', 'libx264', at('in.mov'));
    await makePhoneVideo(at('in.mov'), at('out.mp4'));
    const frame = at('frame.png');
    execFileSync(ffmpegPath!, ['-loglevel', 'error', '-i', at('out.mp4'), '-frames:v', '1', frame]);
    const image = await (await PDFDocument.create()).embedPng(await readFile(frame));
    expect([image.width, image.height]).toEqual([720, 1280]);
  }, 60_000);

  it('turns a WebP into a photo for a PDF', async () => {
    make('-i', 'testsrc=size=320x240:rate=1', '-frames:v', '1', at('in.webp'));
    await makePrintPhoto(at('in.webp'), 'image/webp', at('webp.png'));
    const image = await (await PDFDocument.create()).embedPng(await readFile(at('webp.png')));
    expect([image.width, image.height]).toEqual([320, 240]);
  }, 60_000);

  it('does not follow a playlist that says it is a video', async () => {
    make('-i', 'testsrc=size=320x240:rate=5', '-t', '1', '-c:v', 'libx264', at('secret.ts'));
    const playlist = `#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\n${at('secret.ts')}\n#EXT-X-ENDLIST\n`;
    await writeFile(at('fake.mp4'), playlist);
    await expect(makePhoneVideo(at('fake.mp4'), at('stolen.mp4'))).rejects.toThrow();
    await expect(makePrintPhoto(at('fake.mp4'), 'image/png', at('stolen.png'))).rejects.toThrow();
  }, 60_000);

  it('leaves nothing behind', async () => {
    let used = '';
    await expect(
      inTempFolder(async (temporary) => {
        used = temporary;
        await writeFile(join(temporary, 'a'), 'x');
        throw new Error('failed');
      })
    ).rejects.toThrow('failed');
    expect(existsSync(used)).toBe(false);
  });
});
