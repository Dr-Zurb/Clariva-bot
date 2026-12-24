/**
 * One ask, as events. The rules stay in the ask.
 * Nothing in an event is logged. Desk and editor never reach this:
 * authenticateToken refuses them before the handler writes a byte.
 */

import type { Response } from 'express';

import { AppError } from '../../utils/errors';
import type { QuestionsLeft } from './allowance';
import { answerHaloSense } from './answer';
import {
  HALO_SENSE_MODEL_FAILED,
  streamLioraModel,
  type HaloSenseDeps,
  type HaloSenseStreamHooks,
} from './ask';
import type { LioraMessage, LioraReply } from './rules';

export type HaloSenseStreamEvent =
  | { event: 'start'; sentAs?: string }
  | { event: 'text'; text: string }
  | { event: 'reply'; reply: LioraReply; replaced?: boolean }
  | ({ event: 'end'; resetsAt: string } & QuestionsLeft)
  | ({ event: 'error'; message: string; status: number; resetsAt?: string } & Partial<QuestionsLeft>);

export interface HaloSenseStreamInput {
  doctorId: string;
  correlationId: string;
  question: string;
  pageKey: string;
  pageSummary?: string;
  earlier?: readonly LioraMessage[];
  avoid?: readonly string[];
  shown?: readonly string[];
  appointmentId?: string;
  patientId?: string;
  draft?: string;
}

function toError(error: unknown): HaloSenseStreamEvent {
  if (error instanceof AppError) {
    return { event: 'error', message: error.message, status: error.statusCode };
  }
  return { event: 'error', message: HALO_SENSE_MODEL_FAILED, status: 503 };
}

function createQueue<T>(): {
  push: (item: T) => void;
  finish: () => void;
  next: () => Promise<T | null>;
} {
  const items: T[] = [];
  let done = false;
  let waiting: (() => void) | null = null;
  const wake = (): void => {
    const resume = waiting;
    waiting = null;
    resume?.();
  };
  return {
    push(item: T): void {
      items.push(item);
      wake();
    },
    finish(): void {
      done = true;
      wake();
    },
    async next(): Promise<T | null> {
      for (;;) {
        if (items.length > 0) return items.shift() ?? null;
        if (done) return null;
        await new Promise<void>((resolve) => {
          waiting = resolve;
        });
      }
    },
  };
}

export async function* streamAnswerHaloSense(
  input: HaloSenseStreamInput,
  signal: AbortSignal,
  deps?: Partial<HaloSenseDeps>
): AsyncGenerator<HaloSenseStreamEvent> {
  const queue = createQueue<HaloSenseStreamEvent>();
  const hooks: HaloSenseStreamHooks = {
    signal,
    onStart: (sentAs) => queue.push({ event: 'start', ...(sentAs ? { sentAs } : {}) }),
    onText: (text) => {
      if (text) queue.push({ event: 'text', text });
    },
    onReply: (reply, replaced) => queue.push({ event: 'reply', reply, ...(replaced ? { replaced: true } : {}) }),
    onEnd: (left, resetsAt) => queue.push({ event: 'end', ...left, resetsAt }),
    onError: (error) => queue.push({ event: 'error', ...error }),
  };
  const run = answerHaloSense(input, { ...deps, streamModel: deps?.streamModel ?? streamLioraModel }, hooks).then(
    () => queue.finish(),
    (error: unknown) => {
      queue.push(toError(error));
      queue.finish();
    }
  );
  for (;;) {
    const event = await queue.next();
    if (!event) break;
    yield event;
  }
  await run;
}

function eventData(event: HaloSenseStreamEvent): Record<string, unknown> {
  if (event.event === 'start') return event.sentAs ? { sentAs: event.sentAs } : {};
  if (event.event === 'text') return { text: event.text };
  if (event.event === 'reply') {
    return event.replaced ? { reply: event.reply, replaced: true } : { reply: event.reply };
  }
  const free = event.freeLeft === undefined ? {} : { freeLeft: event.freeLeft };
  if (event.event === 'end') return { asksLeft: event.asksLeft, ...free, resetsAt: event.resetsAt };
  const body: Record<string, unknown> = { message: event.message, status: event.status };
  if (event.asksLeft !== undefined && event.resetsAt) {
    body.asksLeft = event.asksLeft;
    Object.assign(body, free);
    body.resetsAt = event.resetsAt;
  }
  return body;
}

function canWrite(res: Response): boolean {
  return !res.writableEnded && !res.destroyed;
}

/** Writes the events. A closed socket aborts the model call and does not throw. */
export async function writeHaloSenseStream(res: Response, input: HaloSenseStreamInput): Promise<void> {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  res.socket?.setNoDelay(true);

  const abort = new AbortController();
  let finished = false;
  const onClose = (): void => {
    if (!finished) abort.abort();
  };
  res.on('close', onClose);
  try {
    for await (const event of streamAnswerHaloSense(input, abort.signal)) {
      if (!canWrite(res)) {
        abort.abort();
        continue;
      }
      try {
        res.write(`event: ${event.event}\ndata: ${JSON.stringify(eventData(event))}\n\n`);
        const flush = (res as Response & { flush?: () => void }).flush;
        if (typeof flush === 'function') flush.call(res);
      } catch {
        abort.abort();
      }
    }
  } finally {
    finished = true;
    res.removeListener('close', onClose);
    if (canWrite(res)) {
      try {
        res.end();
      } catch {
        // The client already left.
      }
    }
  }
}
