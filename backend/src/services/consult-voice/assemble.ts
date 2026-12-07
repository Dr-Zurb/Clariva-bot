/**
 * Joins the pieces of one consult into one voice file (bvr-09 §4.3).
 *
 * Each stretch (one recorder run) is joined byte for byte: the browser's
 * first piece carries the header and the rest are continuation chunks, so
 * the bytes in order make one valid stream. A missing piece is skipped
 * (it becomes a gap, not a failure). Each stretch is converted to AAC in
 * MP4, then the stretches are joined into one file with the index at the
 * front so it can be scrubbed.
 *
 * Runs ffmpeg locally (ffmpeg-static). No audio leaves our servers.
 * Nothing about the audio is logged.
 */

import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import ffmpegPath from 'ffmpeg-static';

const FFMPEG_TIMEOUT_MS = 10 * 60_000;

export interface AssemblePiece {
  stretch: number;
  seq: number;
  ext: string;
  data: Buffer;
}

export interface AssembledStretch {
  stretch: number;
  /** Highest seq seen, and how many of 0..maxSeq were missing. */
  maxSeq: number;
  missing: number;
  durationMs: number;
}

export interface AssembledVoice {
  data: Buffer;
  durationMs: number;
  stretches: AssembledStretch[];
}

export type VoiceAssembler = (pieces: AssemblePiece[]) => Promise<AssembledVoice>;

function run(args: string[]): Promise<{ stderr: string }> {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) {
      reject(new Error('ffmpeg binary not available'));
      return;
    }
    execFile(
      ffmpegPath,
      args,
      { timeout: FFMPEG_TIMEOUT_MS, maxBuffer: 1 << 24 },
      (err, _stdout, stderr) => {
        if (err) {
          // Keep the tail only; ffmpeg errors name codecs, not content.
          reject(new Error(`ffmpeg failed: ${String(stderr).slice(-300)}`));
          return;
        }
        resolve({ stderr: String(stderr) });
      },
    );
  });
}

/** Reads the duration ffmpeg reports for a file. */
async function durationMs(file: string): Promise<number> {
  // `-f null -` decodes the whole file; the last `time=` is the true length.
  const { stderr } = await run(['-hide_banner', '-i', file, '-f', 'null', '-']);
  const times = [...stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const last = times[times.length - 1];
  if (!last) return 0;
  const [, h, m, s] = last;
  return Math.round((Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000);
}

export const assembleVoice: VoiceAssembler = async (pieces) => {
  if (pieces.length === 0) throw new Error('no pieces to assemble');
  const dir = await mkdtemp(join(tmpdir(), 'consult-voice-'));
  try {
    const byStretch = new Map<number, AssemblePiece[]>();
    for (const p of pieces) {
      const list = byStretch.get(p.stretch) ?? [];
      list.push(p);
      byStretch.set(p.stretch, list);
    }
    const order = [...byStretch.keys()].sort((a, b) => a - b);

    const stretches: AssembledStretch[] = [];
    const converted: string[] = [];
    for (let i = 0; i < order.length; i += 1) {
      const stretch = order[i];
      const list = byStretch.get(stretch)!.sort((a, b) => a.seq - b.seq);
      const maxSeq = list[list.length - 1].seq;
      const raw = join(dir, `s${i}.${list[0].ext}`);
      await writeFile(raw, Buffer.concat(list.map((p) => p.data)));
      const out = join(dir, `s${i}.m4a`);
      await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '48k', out]);
      stretches.push({
        stretch,
        maxSeq,
        missing: maxSeq + 1 - list.length,
        durationMs: await durationMs(out),
      });
      converted.push(out);
    }

    const final = join(dir, 'voice.m4a');
    if (converted.length === 1) {
      await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', converted[0], '-c', 'copy', '-movflags', '+faststart', final]);
    } else {
      const list = join(dir, 'list.txt');
      await writeFile(list, converted.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
      await run([
        '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'concat', '-safe', '0', '-i', list,
        '-c', 'copy', '-movflags', '+faststart', final,
      ]);
    }
    return {
      data: await readFile(final),
      durationMs: await durationMs(final),
      stretches,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
