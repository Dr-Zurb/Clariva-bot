/**
 * Visit stream shape (cai-67).
 * The model still returns one JSON object. Only finished sentences from its text field are sent,
 * and only after the visit sentence check. The operations never leave as words.
 */

import type { ChatCompletionCreateParamsNonStreaming } from 'openai/resources/chat/completions';

import { getOpenAIClient, getOpenAIClinicalAiConfig, lioraChatStreamRequest } from '../../config/openai';
import {
  checkReplySentence,
  type ReplyContext,
} from '../chart-ai/clinical-reply-check';
import { ServiceUnavailableError } from '../../utils/errors';
import type { LioraModelCall } from './rules';

const VISIT_UNAVAILABLE = 'Halo Sense is not available right now.';

export interface VisitStreamModelResult {
  text: string;
  tokensSent: number;
  tokensReceived: number;
  stopped: boolean;
  shown: string;
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name;
  return name === 'AbortError' || name === 'APIUserAbortError';
}

/** The text field so far. An unfinished escape stays out of the value. */
export function readVisitTextField(raw: string): { value: string; closed: boolean } | null {
  const key = '"text"';
  const at = raw.indexOf(key);
  if (at < 0) return null;
  let index = at + key.length;
  while (index < raw.length && /\s/.test(raw[index] ?? '')) index += 1;
  if (raw[index] !== ':') return null;
  index += 1;
  while (index < raw.length && /\s/.test(raw[index] ?? '')) index += 1;
  if (raw[index] !== '"') return null;
  index += 1;
  let value = '';
  while (index < raw.length) {
    const char = raw[index] ?? '';
    if (char === '\\') {
      if (index + 1 >= raw.length) return { value, closed: false };
      const next = raw[index + 1] ?? '';
      if (next === 'n') value += '\n';
      else if (next === 't') value += '\t';
      else if (next === 'u') {
        const hex = raw.slice(index + 2, index + 6);
        if (hex.length < 4) return { value, closed: false };
        const code = Number.parseInt(hex, 16);
        value += Number.isNaN(code) ? '' : String.fromCharCode(code);
        index += 6;
        continue;
      } else value += next;
      index += 2;
      continue;
    }
    if (char === '"') return { value, closed: true };
    value += char;
    index += 1;
  }
  return { value, closed: false };
}

/**
 * Holds the JSON and releases one checked sentence at a time.
 * `allow` is the sentence check. A sentence it refuses is skipped and never returned.
 */
export class VisitSentenceHold {
  private raw = '';
  private decided = 0;
  private emitted = '';

  constructor(private readonly allow: (sentence: string) => boolean) {}

  push(chunk: string): string {
    if (!chunk) return '';
    this.raw += chunk;
    const field = readVisitTextField(this.raw);
    if (!field) return '';
    return this.release(field.value, field.closed);
  }

  /** The call finished. The last sentence is checked too. */
  end(): string {
    const field = readVisitTextField(this.raw);
    if (!field) return '';
    return this.release(field.value, true);
  }

  rawText(): string {
    return this.raw;
  }

  shown(): string {
    return this.emitted;
  }

  private release(text: string, closed: boolean): string {
    if (text.length < this.decided) return '';
    let out = '';
    while (this.decided < text.length) {
      const rest = text.slice(this.decided);
      const match = /^(?:[^\n]*\n|[\s\S]*?[.!?]+(?:\s+|$))/.exec(rest);
      if (!match) {
        if (!closed) break;
        const sentence = rest.trim();
        if (sentence && this.allow(sentence)) out += rest;
        this.decided = text.length;
        break;
      }
      const chunk = match[0];
      const sentence = chunk.trim();
      if (sentence && this.allow(sentence)) out += chunk;
      this.decided += chunk.length;
    }
    if (out) this.emitted += out;
    return out;
  }
}

/** One visit model call, streamed. Coach streaming stays on streamLioraModel. */
export async function streamVisitModel(
  call: LioraModelCall,
  signal: AbortSignal,
  context: ReplyContext,
  onText: (piece: string) => void
): Promise<VisitStreamModelResult> {
  const client = getOpenAIClient();
  if (!client) throw new ServiceUnavailableError(VISIT_UNAVAILABLE);
  const config = getOpenAIClinicalAiConfig();
  const hold = new VisitSentenceHold((sentence) => checkReplySentence(sentence, context).ok);
  let tokensSent = 0;
  let tokensReceived = 0;
  const emit = (piece: string): void => {
    if (piece) onText(piece);
  };
  const stopped = (): VisitStreamModelResult => ({
    text: hold.rawText(),
    tokensSent,
    tokensReceived,
    stopped: true,
    shown: hold.shown(),
  });
  try {
    const stream = await client.chat.completions.create(
      lioraChatStreamRequest({
        model: call.model ?? config.model,
        messages: call.messages,
        temperature: call.temperature,
        maxTokens: call.maxTokens,
        reasoningEffort: call.reasoningEffort ?? config.reasoningEffort,
        responseFormat: call.responseFormat as ChatCompletionCreateParamsNonStreaming['response_format'],
      }),
      { signal }
    );
    for await (const chunk of stream) {
      if (signal.aborted) return stopped();
      const piece = chunk.choices[0]?.delta?.content ?? '';
      if (piece) emit(hold.push(piece));
      if (chunk.usage) {
        tokensSent = chunk.usage.prompt_tokens ?? tokensSent;
        tokensReceived = chunk.usage.completion_tokens ?? tokensReceived;
      }
    }
  } catch (error) {
    if (signal.aborted || isAbortError(error)) return stopped();
    throw error;
  }
  emit(hold.end());
  return {
    text: hold.rawText(),
    tokensSent,
    tokensReceived,
    stopped: false,
    shown: hold.shown(),
  };
}
