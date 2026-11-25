/**
 * A short picture of one doctor's social board for Halo Sense.
 * Counts, the oldest Making wait, and Ideas titles. Nothing else on a card.
 * Posted cards (Analytics) and custom columns are not counted. The Bin is left out.
 * A failed read returns nothing. The ask still goes on.
 */

import { IDEA_AVOID_MAX, IDEA_TITLE_LIMIT } from './skills/idea-titles';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface BoardCardSnapshot {
  stage: string;
  title: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface BoardReadDeps {
  now?: () => Date;
  list?: (correlationId: string, doctorId: string) => Promise<readonly BoardCardSnapshot[]>;
}

function onBoard(card: BoardCardSnapshot): boolean {
  return !card.deletedAt;
}

function daysWaited(updatedAt: string, now: Date): number {
  const then = Date.parse(updatedAt);
  if (Number.isNaN(then)) return 0;
  const diff = now.getTime() - then;
  if (diff <= 0) return 0;
  return Math.floor(diff / DAY_MS);
}

function oneLine(title: string): string {
  return title.replace(/\s+/g, ' ').trim().slice(0, IDEA_TITLE_LIMIT);
}

export function describeBoard(cards: readonly BoardCardSnapshot[], now: Date): string {
  const live = cards.filter(onBoard);
  const count = (stage: string): number => live.filter((card) => card.stage === stage).length;
  const making = live.filter((card) => card.stage === 'making');
  const oldest = making.reduce((max, card) => Math.max(max, daysWaited(card.updatedAt, now)), 0);
  const titles = live
    .filter((card) => card.stage === 'thoughts')
    .map((card) => oneLine(card.title))
    .filter((title) => title.length > 0)
    .slice(0, IDEA_AVOID_MAX);
  const lines = [
    `Thoughts and ideas: ${count('thoughts')}`,
    `Chosen: ${count('chosen')}`,
    `Making: ${count('making')}`,
    `Ready: ${count('ready')}`,
    `Oldest Making card: ${oldest} days`,
    'Ideas:',
    titles.length > 0 ? titles.map((title) => `- ${title}`).join('\n') : '(none)',
  ];
  return lines.join('\n');
}

async function listSnapshots(
  correlationId: string,
  doctorId: string
): Promise<readonly BoardCardSnapshot[]> {
  const { listSocialCards } = await import('../social-card-service');
  const cards = await listSocialCards(correlationId, doctorId);
  return cards.map((card) => ({
    stage: card.stage,
    title: card.title,
    updatedAt: card.updatedAt,
    deletedAt: card.deletedAt,
  }));
}

/** Null when the read fails. An empty board is a picture of zeros, not a failure. */
export async function boardTextForSkill(
  doctorId: string,
  correlationId: string,
  deps?: BoardReadDeps
): Promise<string | null> {
  try {
    const list = deps?.list ?? listSnapshots;
    const cards = await list(correlationId, doctorId);
    const now = deps?.now ?? ((): Date => new Date());
    return describeBoard(cards, now());
  } catch {
    return null;
  }
}
