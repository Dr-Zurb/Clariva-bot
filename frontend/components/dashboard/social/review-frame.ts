/**
 * Review frame. The file's shape sets the player.
 * A tall frame leaves the thread the rest of the row.
 * A wide frame keeps the thread a narrow rail.
 */

import type { SocialCardCrop, SocialCardFormat } from "./social-cards";

const STACK_AT = 768;
const THREAD_RAIL = 400;
const THREAD_MIN = 320;
const PAD = 16;
const CONTROL_ROW = 32;
const CONTROL_GAP = 12;

export type ReviewFrame = {
  width: number;
  height: number;
  stacked: boolean;
  /** Set when the thread is a fixed rail. Otherwise the thread fills the row. */
  thread: number | null;
  /** Side-by-side player column, including its padding. Full width when stacked. */
  column: number | null;
};

function px(value: number): number {
  return Math.max(0, Math.round(value));
}

/** The frame to hold before a file has a measured shape. */
export function reviewPlaceholderRatio(
  format: SocialCardFormat | null,
  crop?: SocialCardCrop
): number {
  if (format === "reel" || format === "story") return 9 / 16;
  if (crop === "landscape") return 16 / 9;
  if (crop === "square") return 1;
  return 4 / 5;
}

export function reviewFrame(
  stageWidth: number,
  stageHeight: number,
  ratio: number,
  hasControls: boolean
): ReviewFrame {
  const shape = ratio > 0 && Number.isFinite(ratio) ? ratio : 9 / 16;
  const controlBlock = hasControls ? CONTROL_ROW + CONTROL_GAP : 0;
  const innerH = Math.max(0, stageHeight - PAD * 2 - controlBlock);
  const innerW = Math.max(0, stageWidth - PAD * 2);

  if (stageWidth < STACK_AT) {
    const cap = Math.max(160, stageHeight * 0.55);
    const height = Math.min(innerW / shape, cap);
    const width = height * shape;
    return {
      width: px(width),
      height: px(height),
      stacked: true,
      thread: null,
      column: null,
    };
  }

  if (shape > 1) {
    const thread = THREAD_RAIL;
    const availW = Math.max(0, stageWidth - thread - PAD * 2);
    const height = Math.min(innerH, availW / shape);
    const width = height * shape;
    return {
      width: px(width),
      height: px(height),
      stacked: false,
      thread,
      column: px(stageWidth - thread),
    };
  }

  const availW = Math.max(0, stageWidth - THREAD_MIN - PAD * 2);
  let height = innerH;
  let width = height * shape;
  if (width > availW) {
    width = availW;
    height = shape > 0 ? width / shape : innerH;
  }
  return {
    width: px(width),
    height: px(height),
    stacked: false,
    thread: null,
    column: px(width + PAD * 2),
  };
}
