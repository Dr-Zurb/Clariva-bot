import { describe, expect, it } from "vitest";
import {
  applyReviewFrameMarks,
  groupReviewTurns,
  mergeReviewTurns,
  peerArrivalCount,
  replaceReviewTurn,
  reviewDayLabel,
  reviewLatestLabel,
  reviewSendEchoed,
} from "../review-thread";

const doctor = {
  id: "a",
  text: "heyo",
  createdAt: "2026-11-12T02:15:00.000Z",
  writer: "doctor" as const,
};

const editor = {
  id: "b",
  text: "hi there buddy",
  createdAt: "2026-11-12T02:16:00.000Z",
  writer: "editor" as const,
};

describe("review thread", () => {
  it("keeps a line the late list does not have yet", () => {
    expect(mergeReviewTurns([doctor], [])).toEqual([doctor]);
  });

  it("keeps the copy already on screen when the same line arrives again", () => {
    const onScreen = { ...doctor, stillUrl: "https://files.example/old" };
    const incoming = { ...doctor, stillUrl: "https://files.example/new" };
    const merged = mergeReviewTurns([onScreen, editor], [incoming]);
    expect(merged[0]).toBe(onScreen);
    expect(merged.map((turn) => turn.id)).toEqual(["a", "b"]);
  });

  it("copies a new drawing onto the line and keeps the picture address", () => {
    const onScreen = {
      ...doctor,
      stillUrl: "https://files.example/old",
      stillMarks: null,
      stills: [{ url: "https://files.example/old", marks: null }],
    };
    const incoming = {
      ...doctor,
      stillUrl: "https://files.example/new",
      stillMarks: { marks: [{ type: "circle" }] },
      stills: [{ url: "https://files.example/new", marks: { marks: [{ type: "circle" }] } }],
    };
    const next = applyReviewFrameMarks([onScreen, editor], [incoming]);
    expect(next[0]?.stillUrl).toBe("https://files.example/old");
    expect(next[0]?.stillMarks).toEqual({ marks: [{ type: "circle" }] });
    expect(next[0]?.stills?.[0]?.url).toBe("https://files.example/old");
    expect(next[1]).toBe(editor);
  });

  it("replaces one line when its picture needs a fresh link", () => {
    const onScreen = { ...doctor, stillUrl: "https://files.example/old" };
    const incoming = { ...doctor, stillUrl: "https://files.example/new" };
    const next = replaceReviewTurn([onScreen, editor], [incoming], doctor.id);
    expect(next[0]).toEqual(incoming);
    expect(next[1]).toBe(editor);
  });

  it("counts only the other person's new lines", () => {
    expect(peerArrivalCount([doctor], [doctor, editor], "doctor")).toBe(1);
    expect(peerArrivalCount([doctor], [doctor, editor], "editor")).toBe(0);
    expect(peerArrivalCount([], [{ ...doctor, writer: undefined }], "editor")).toBe(1);
  });

  it("names the latest button", () => {
    expect(reviewLatestLabel(0)).toBe("Latest");
    expect(reviewLatestLabel(1)).toBe("1 new message");
    expect(reviewLatestLabel(2)).toBe("2 new messages");
  });

  it("hides the pending bubble only for a line that arrived during the save", () => {
    const pending = { text: "heyo", error: null, seenIds: ["older"] };
    const older = { ...doctor, id: "older" };
    expect(reviewSendEchoed(pending, [older], "doctor")).toBe(false);
    expect(reviewSendEchoed(pending, [older, doctor], "doctor")).toBe(true);
    expect(reviewSendEchoed(pending, [editor], "doctor")).toBe(false);
    expect(
      reviewSendEchoed({ ...pending, error: "Could not send" }, [doctor], "doctor")
    ).toBe(false);
  });

  it("groups one person's lines within 5 minutes on the same day", () => {
    const first = { ...doctor, createdAt: new Date(2026, 10, 12, 10, 0).toISOString() };
    const close = {
      ...doctor,
      id: "a2",
      text: "again",
      createdAt: new Date(2026, 10, 12, 10, 4).toISOString(),
    };
    const later = {
      ...doctor,
      id: "a3",
      text: "later",
      createdAt: new Date(2026, 10, 12, 10, 10).toISOString(),
    };
    expect(groupReviewTurns([first, close]).map((group) => group.turns.map((turn) => turn.id))).toEqual([
      ["a", "a2"],
    ]);
    const six = {
      ...doctor,
      id: "a6",
      text: "six",
      createdAt: new Date(2026, 10, 12, 10, 6).toISOString(),
    };
    expect(groupReviewTurns([first, six])).toHaveLength(2);
    expect(groupReviewTurns([first, later])).toHaveLength(2);
    expect(groupReviewTurns([first, { ...editor, createdAt: close.createdAt }])).toHaveLength(2);
  });

  it("splits a group at local midnight", () => {
    const late = new Date(2026, 10, 12, 23, 59).toISOString();
    const early = new Date(2026, 10, 13, 0, 1).toISOString();
    const groups = groupReviewTurns([
      { ...doctor, createdAt: late },
      { ...doctor, id: "a2", createdAt: early },
    ]);
    expect(groups).toHaveLength(2);
    const now = new Date(2026, 10, 13, 12, 0);
    expect(reviewDayLabel(late, now)).toBe("Yesterday");
    expect(reviewDayLabel(early, now)).toBe("Today");
  });

  it("names today, yesterday, a weekday, and another year", () => {
    const now = new Date(2026, 10, 12, 15, 0);
    expect(reviewDayLabel(new Date(2026, 10, 12, 9, 0).toISOString(), now)).toBe("Today");
    expect(reviewDayLabel(new Date(2026, 10, 11, 9, 0).toISOString(), now)).toBe("Yesterday");
    const lastWeek = reviewDayLabel(new Date(2026, 10, 5, 9, 0).toISOString(), now);
    expect(lastWeek).toBe("Thu 5 Nov");
    const lastYear = reviewDayLabel(new Date(2025, 10, 5, 9, 0).toISOString(), now);
    expect(lastYear).toContain("2025");
    expect(lastYear).toContain("Nov");
  });
});
