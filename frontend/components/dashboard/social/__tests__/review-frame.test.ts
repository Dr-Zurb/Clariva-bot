import { describe, expect, it } from "vitest";
import { reviewFrame, reviewPlaceholderRatio } from "../review-frame";

describe("review frame", () => {
  it("holds a reel and a story as 9:16 until a file is measured", () => {
    expect(reviewPlaceholderRatio("reel")).toBeCloseTo(9 / 16);
    expect(reviewPlaceholderRatio("story")).toBeCloseTo(9 / 16);
    expect(reviewPlaceholderRatio("post", "landscape")).toBeCloseTo(16 / 9);
    expect(reviewPlaceholderRatio("post", "square")).toBe(1);
    expect(reviewPlaceholderRatio("post")).toBeCloseTo(4 / 5);
    expect(reviewPlaceholderRatio("post", "portrait")).toBeCloseTo(4 / 5);
  });

  it("keeps a reel phone-width and gives the thread the rest of a wide sheet", () => {
    const frame = reviewFrame(1280, 760, 9 / 16, true);
    expect(frame.stacked).toBe(false);
    expect(frame.thread).toBeNull();
    expect(frame.width).toBeGreaterThanOrEqual(380);
    expect(frame.width).toBeLessThanOrEqual(420);
    expect(frame.width / frame.height).toBeCloseTo(9 / 16, 2);
    expect(frame.column).toBe(frame.width + 32);
  });

  it("sizes a 4:5 post and a square from the height", () => {
    const portrait = reviewFrame(1280, 760, 4 / 5, false);
    const square = reviewFrame(1280, 760, 1, false);
    expect(portrait.thread).toBeNull();
    expect(portrait.width / portrait.height).toBeCloseTo(4 / 5, 2);
    expect(portrait.width).toBeGreaterThan(500);
    expect(square.width).toBe(square.height);
    expect(square.thread).toBeNull();
  });

  it("gives a landscape post the width and keeps the thread a 400px rail", () => {
    const frame = reviewFrame(1280, 760, 16 / 9, true);
    expect(frame.stacked).toBe(false);
    expect(frame.thread).toBe(400);
    expect(frame.column).toBe(880);
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 2);
    expect(frame.width).toBeGreaterThan(700);
  });

  it("uses a landscape file's real shape even when the card is a reel", () => {
    const filmedWide = reviewFrame(1280, 760, 16 / 9, true);
    expect(filmedWide.thread).toBe(400);
    expect(filmedWide.width).toBeGreaterThan(filmedWide.height);
  });

  it("stacks the thread under the file when the row is narrow", () => {
    const frame = reviewFrame(500, 800, 9 / 16, true);
    expect(frame.stacked).toBe(true);
    expect(frame.thread).toBeNull();
    expect(frame.column).toBeNull();
    expect(frame.height).toBeLessThan(500);
    expect(frame.width / frame.height).toBeCloseTo(9 / 16, 2);
  });
});
