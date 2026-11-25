/**
 * One label book for a Halo Sense ask.
 * Earlier lines, the question, the page summary, the steer, and titles already in Ideas
 * share Patient A, Patient B, and so on. The masked strings are not logged.
 */

import { emptyMaskCounts, maskText, type MaskCounts, type MaskKind } from './mask';

export interface MaskFieldInput {
  question?: string;
  earlier?: readonly { role: string; text: string }[];
  pageSummary?: string;
  steer?: string;
  avoid?: readonly string[];
  shown?: readonly string[];
  patientNames?: readonly string[];
  cueNames?: readonly string[];
  doctorCity?: string | null;
  now?: Date;
}

export interface MaskedFields {
  question: string;
  earlier: { role: 'doctor' | 'assistant'; text: string }[];
  pageSummary: string;
  steer: string;
  avoid: string[];
  shown: string[];
  sentAs?: string;
  counts: MaskCounts;
}

export function maskHaloSenseFields(input: MaskFieldInput): MaskedFields {
  const counts = emptyMaskCounts();
  let labeled: string[] = [];
  const apply = (text: string): string => {
    const result = maskText(text, {
      now: input.now,
      doctorCity: input.doctorCity,
      patientNames: input.patientNames,
      cueNames: input.cueNames,
      labeled,
    });
    labeled = result.labeled;
    for (const kind of Object.keys(counts) as MaskKind[]) {
      counts[kind] += result.counts[kind];
    }
    return result.text;
  };

  const earlier = (input.earlier ?? []).map((message) => ({
    role: message.role === 'assistant' ? ('assistant' as const) : ('doctor' as const),
    text: apply(message.text),
  }));
  const questionSource = input.question ?? '';
  const question = input.question === undefined ? '' : apply(questionSource);
  const summarySource = input.pageSummary ?? '';
  const pageSummary = input.pageSummary === undefined ? '' : apply(summarySource);
  const steerSource = input.steer ?? '';
  const steer = input.steer === undefined ? '' : apply(steerSource);
  const avoid = (input.avoid ?? []).map((title) => apply(title));
  const shown = (input.shown ?? []).map((title) => apply(title));

  let sentAs: string | undefined;
  if (input.question !== undefined && question !== questionSource) sentAs = question;
  else if (input.steer !== undefined && steer !== steerSource) sentAs = steer;

  return { question, earlier, pageSummary, steer, avoid, shown, ...(sentAs ? { sentAs } : {}), counts };
}

export function maskAuditFields(counts: MaskCounts, namesAvailable: boolean): Record<string, number | boolean> {
  return {
    mask_person: counts.name,
    mask_contact: counts.phone,
    mask_email: counts.email,
    mask_place: counts.address,
    mask_date: counts.date,
    mask_id: counts.id,
    mask_handle: counts.handle,
    mask_link: counts.link,
    mask_rare: counts.rare,
    mask_list_ready: namesAvailable,
  };
}
