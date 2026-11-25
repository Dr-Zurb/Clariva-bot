/**
 * Coach stream shape. The JSON ask is unchanged.
 * Words come first. A line that is exactly `---` then one JSON object.
 * A title list, or a reply that starts as JSON, sends no words.
 */

import { parseModelReply } from './rules';

export const COACH_STREAM_MARK = '\n---\n';

export const COACH_STREAM_FORMAT = [
  'Write the words the doctor reads. Do not put JSON in those words.',
  'When the answer is a title list, write no words before the mark.',
  'Then a line that is exactly --- and then one JSON object.',
  'The object has kind. A link also has pageKey. A title list has text and titles.',
  'Add note only on a text or link reply, and only when there is a line to keep.',
  'The words before --- are the reply, except a title list, whose text is inside the JSON.',
].join(' ');

const JSON_ONLY = 'Reply as JSON only:';

/** Swaps the JSON-only sentence for the stream format. The rest of the prompt stays. */
export function coachStreamPrompt(prompt: string): string {
  const at = prompt.indexOf(JSON_ONLY);
  if (at < 0) return `${prompt}\n\n${COACH_STREAM_FORMAT}`;
  const after = prompt.indexOf('\n\n', at);
  const rest = after < 0 ? '' : prompt.slice(after);
  return `${prompt.slice(0, at)}${COACH_STREAM_FORMAT}${rest}`;
}

function parseTrailer(trailer: string): unknown {
  const trimmed = trailer
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return null;
  }
}

/**
 * The whole model output, after the call.
 * A broken trailer is null so the usual fallback line replaces what streamed.
 * A reply that starts as JSON is parsed the old way and was not streamed.
 */
export function splitCoachStream(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('```')) return parseModelReply(raw);
  if (trimmed.startsWith('---')) return parseTrailer(trimmed.replace(/^---\s*/, ''));
  const at = raw.indexOf(COACH_STREAM_MARK);
  if (at < 0) {
    const text = raw.trim();
    return text ? { kind: 'text', text } : null;
  }
  const prose = raw.slice(0, at).trim();
  const parsed = parseTrailer(raw.slice(at + COACH_STREAM_MARK.length));
  if (!parsed || typeof parsed !== 'object') return null;
  const row = parsed as Record<string, unknown>;
  if (row.kind === 'titles') return row;
  if (typeof row.text !== 'string') return { ...row, text: prose };
  return row;
}

/**
 * Holds back the mark and anything before it is known to be words.
 * The mark is a newline, three dashes, and a newline. The last four characters stay until the next chunk.
 */
export class CoachStreamHold {
  private pending = '';
  private all = '';
  private emitted = '';
  private mode: 'unknown' | 'prose' | 'whole' = 'unknown';

  push(chunk: string): string {
    if (!chunk) return '';
    this.all += chunk;
    if (this.mode === 'whole') return '';
    this.pending += chunk;
    if (this.mode === 'unknown') {
      const trimmed = this.pending.trimStart();
      if (!trimmed) return '';
      const opening = this.opening(trimmed);
      if (opening === 'wait') return '';
      if (opening === 'whole') {
        this.mode = 'whole';
        this.pending = '';
        return '';
      }
      this.mode = 'prose';
    }
    return this.remember(this.release());
  }

  /** The call finished and no mark arrived. The held tail is words. */
  end(): string {
    if (this.mode === 'whole') return '';
    if (this.mode === 'unknown') {
      const trimmed = this.pending.trimStart();
      if (trimmed.startsWith('{') || trimmed.startsWith('```') || trimmed.startsWith('---')) {
        this.pending = '';
        this.mode = 'whole';
        return '';
      }
    }
    const out = this.pending;
    this.pending = '';
    this.mode = 'whole';
    return this.remember(out);
  }

  /** The call was stopped. A half-written mark stays back. */
  abortTail(): string {
    if (this.mode === 'whole') return '';
    const out = this.safe(this.pending);
    this.pending = '';
    this.mode = 'whole';
    return this.remember(out);
  }

  raw(): string {
    return this.all;
  }

  shown(): string {
    return this.emitted;
  }

  private opening(trimmed: string): 'whole' | 'prose' | 'wait' {
    if (trimmed.startsWith('{') || trimmed.startsWith('```') || trimmed.startsWith('---')) return 'whole';
    if ('---'.startsWith(trimmed) || '```'.startsWith(trimmed) || '{'.startsWith(trimmed)) return 'wait';
    return 'prose';
  }

  private release(): string {
    const at = this.pending.indexOf(COACH_STREAM_MARK);
    if (at >= 0) {
      const out = this.pending.slice(0, at).replace(/\s+$/, '');
      this.pending = '';
      this.mode = 'whole';
      return out;
    }
    const keep = COACH_STREAM_MARK.length - 1;
    if (this.pending.length <= keep) return '';
    const out = this.pending.slice(0, this.pending.length - keep);
    this.pending = this.pending.slice(this.pending.length - keep);
    return out;
  }

  private safe(pending: string): string {
    for (let i = 0; i < pending.length; i += 1) {
      if (COACH_STREAM_MARK.startsWith(pending.slice(i))) return pending.slice(0, i);
    }
    return pending;
  }

  private remember(piece: string): string {
    if (piece) this.emitted += piece;
    return piece;
  }
}
