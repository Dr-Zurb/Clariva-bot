/**
 * The Social board's empty Halo Sense panel.
 * Built from the cards already on screen. No model call.
 */

export interface HaloSenseBoardCounts {
  thoughts: number;
  chosen: number;
  making: number;
  ready: number;
  oldestMakingDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK = "What should I post this week?";
const OFTEN = "How often should I post?";

/** Shown until the board has reported its counts. */
export const SOCIAL_STARTER_WAITING = [WEEK, OFTEN, "What are the columns on Social?"] as const;

/** Shown while Social is not in the doctor's plan. */
export const SOCIAL_STARTER_LOCKED = [
  "What is Social for?",
  "Where do I change my plan?",
  "What are the columns on Social?",
] as const;

function daysWaited(updatedAt: string, now: Date): number {
  const then = Date.parse(updatedAt);
  if (Number.isNaN(then)) return 0;
  const diff = now.getTime() - then;
  if (diff <= 0) return 0;
  return Math.floor(diff / DAY_MS);
}

export function boardCountsFromCards(
  cards: readonly { stage: string; updatedAt?: string; deletedAt?: string | null }[],
  now: Date = new Date(),
): HaloSenseBoardCounts {
  const live = cards.filter((card) => !card.deletedAt);
  const count = (stage: string): number => live.filter((card) => card.stage === stage).length;
  const oldest = live
    .filter((card) => card.stage === "making")
    .reduce((max, card) => Math.max(max, daysWaited(card.updatedAt ?? "", now)), 0);
  return {
    thoughts: count("thoughts"),
    chosen: count("chosen"),
    making: count("making"),
    ready: count("ready"),
    oldestMakingDays: oldest,
  };
}

export function socialStarterLine(counts: HaloSenseBoardCounts): string {
  if (counts.making > 0) {
    const waiting = counts.making === 1 ? "1 card is waiting" : `${counts.making} cards are waiting`;
    if (counts.oldestMakingDays > 0) {
      const days = counts.oldestMakingDays === 1 ? "1 day" : `${counts.oldestMakingDays} days`;
      return `${waiting} in Making, and the oldest has been there ${days}.`;
    }
    return `${waiting} in Making.`;
  }
  const sitting = counts.thoughts + counts.chosen + counts.ready;
  if (sitting === 0) {
    return "The board is clear, so this is a good moment to start one idea.";
  }
  if (counts.thoughts > 0) {
    const thoughts = counts.thoughts === 1 ? "1 card is" : `${counts.thoughts} cards are`;
    return `${thoughts} in Thoughts and ideas, and nothing is in Making yet.`;
  }
  return "Nothing is in Making yet.";
}

export function socialStarterAsks(counts: HaloSenseBoardCounts): readonly string[] {
  const total = counts.thoughts + counts.chosen + counts.making + counts.ready;
  if (total === 0) return ["Help me start one idea", WEEK, OFTEN];
  if (counts.making > 0) return ["Help me finish a card in Making", WEEK, OFTEN];
  return ["Which idea should I make next?", WEEK, OFTEN];
}
