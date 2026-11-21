/**
 * The review composer holds one time chip inside the message box.
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearReviewDrafts, reviewCanSend, SocialCardReview } from "../SocialCardReview";
import { captureReviewFrame } from "../review-still";
import {
  addSocialCardChange,
  addSocialCardTurn,
  listSocialCardChanges,
  listSocialCardThread,
  sendSocialCardRound,
  markSocialCardRead,
  patchSocialCardChange,
  saveSocialCardFrameMarks,
  uploadReviewStill,
  type SocialCard,
  type SocialCardTurn,
} from "../social-cards";

vi.mock("../social-cards", () => ({
  listSocialCardTurns: vi.fn(),
  listSocialCardThread: vi.fn(),
  markSocialCardRead: vi.fn().mockResolvedValue(undefined),
  markEditorCardRead: vi.fn().mockResolvedValue(undefined),
  addSocialCardTurn: vi.fn(),
  listSocialCardChanges: vi.fn().mockResolvedValue([]),
  listEditorCardChanges: vi.fn().mockResolvedValue([]),
  addSocialCardChange: vi.fn().mockResolvedValue({
    id: "change-1",
    text: "Tighten the hook",
    by: "doctor",
    turnId: null,
    atMs: null,
    endMs: null,
    stillIndex: null,
    doneBy: null,
    doneAt: null,
    cut: null,
    createdAt: "2026-11-17T00:00:00.000Z",
  }),
  addEditorCardChange: vi.fn(),
  patchSocialCardChange: vi.fn(),
  patchEditorCardChange: vi.fn(),
  removeSocialCardChange: vi.fn(),
  removeEditorCardChange: vi.fn(),
  sendSocialCardRound: vi.fn(),
  listSocialCardTimeline: vi.fn().mockResolvedValue([]),
  listEditorCardTimeline: vi.fn().mockResolvedValue([]),
  saveSocialCardFrameMarks: vi.fn(),
  uploadReviewStill: vi.fn(),
  watchSocialCardTurns: () => () => undefined,
}));

vi.mock("../review-still", async () => {
  const actual =
    await vi.importActual<typeof import("../review-still")>("../review-still");
  return { ...actual, captureReviewFrame: vi.fn() };
});

afterEach(() => {
  vi.useRealTimers();
  clearReviewDrafts();
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
});

const listTurns = vi.mocked(listSocialCardThread);
const markRead = vi.mocked(markSocialCardRead);
const addTurn = vi.mocked(addSocialCardTurn);
const listChanges = vi.mocked(listSocialCardChanges);
const addChange = vi.mocked(addSocialCardChange);
const patchChange = vi.mocked(patchSocialCardChange);
const saveMarks = vi.mocked(saveSocialCardFrameMarks);
const uploadStill = vi.mocked(uploadReviewStill);
const capture = vi.mocked(captureReviewFrame);

const card: SocialCard = {
  id: "9",
  stage: "making",
  title: "Fever reel",
  format: "reel",
  topic: null,
  words: {},
  hasFile: true,
  fileKind: "video",
  sourceUrl: null,
  scheduledAt: null,
  makeAt: null,
  editorName: "Priya",
  handoff: "with_editor",
  publishError: null,
  instagramUrl: null,
  visitCount: 0,
  columnId: null,
  pagePath: null,
  deletedAt: null,
  createdAt: "2026-11-04T00:00:00.000Z",
  updatedAt: "2026-11-04T00:00:00.000Z",
};

function withPicture(node: HTMLVideoElement): void {
  Object.defineProperty(node, "videoWidth", { configurable: true, value: 90 });
  Object.defineProperty(node, "videoHeight", {
    configurable: true,
    value: 160,
  });
}

function playhead(): HTMLVideoElement {
  const node = document.querySelector("video");
  if (!node) throw new Error("missing video");
  let time = 0;
  Object.defineProperty(node, "currentTime", {
    configurable: true,
    get: () => time,
    set: (value: number) => {
      time = value;
    },
  });
  node.pause = () => undefined;
  return node;
}

function renderReview(): HTMLVideoElement {
  render(
    <SocialCardReview
      token="token"
      card={card}
      fileUrl="blob:cut"
      scraps={[]}
      busy={false}
      onShowDraft={() => undefined}
      onMarkReady={() => undefined}
    />
  );
  return playhead();
}

function openAdd(): void {
  if (screen.queryByRole("menu", { name: "Add to the instruction" })) return;
  fireEvent.click(screen.getByRole("button", { name: "Add to the instruction" }));
}

function choose(name: string): void {
  const direct = screen.queryByRole("button", { name });
  if (direct) {
    fireEvent.click(direct);
    return;
  }
  openAdd();
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

function caretAt(box: HTMLElement, value: string, offset: number): void {
  box.focus();
  const node = document.createTextNode(value);
  box.replaceChildren(node);
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  fireEvent.input(box);
}

describe("review composer", () => {
  beforeEach(() => {
    clearReviewDrafts();
    listTurns.mockResolvedValue([]);
    markRead.mockClear();
    addTurn.mockReset();
    saveMarks.mockReset();
    uploadStill.mockReset();
    capture.mockReset();
  });

  it("keeps every time where the caret was and sends them all", async () => {
    const video = renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Move the caption up", 5);
    video.currentTime = 4;
    choose("This moment");
    const rest = box.lastChild;
    if (!(rest instanceof Text)) throw new Error("missing words");
    const range = document.createRange();
    range.setStart(rest, rest.length);
    range.collapse(true);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    video.currentTime = 8;
    choose("This moment");

    expect(
      screen.getByRole("button", { name: "Jump to 0:04" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Jump to 0:08" })
    ).toBeInTheDocument();
    expect(box.querySelectorAll("[data-review-time]")).toHaveLength(2);

    addTurn.mockResolvedValue({
      id: "turn-1",
      text: "Move the caption up",
      atMs: 4000,
      endMs: null,
      atIndex: 5,
      marks: [
        { atMs: 4000, endMs: null, atIndex: 5 },
        { atMs: 8000, endMs: null, atIndex: 19 },
      ],
      scrapId: null,
      createdAt: "2026-11-04T00:00:00.000Z",
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(addTurn).toHaveBeenCalledWith("token", "9", {
        text: "Move the caption up",
        marks: [
          { atMs: 4000, endMs: null, atIndex: 5 },
          { atMs: 8000, endMs: null, atIndex: 19 },
        ],
        scrapId: null,
      });
    });
    const sent = screen.getByRole("button", { name: "Jump to 0:04" });
    expect(sent.closest("p")?.textContent).toBe("Move 0:04the caption up0:08");
    fireEvent.click(sent);
    expect(video.currentTime).toBe(4);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("turns From here into To here and writes the end on that stamp", () => {
    const video = renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Move the caption", 0);
    video.currentTime = 2;
    choose("This moment");
    const words = box.lastChild;
    if (!(words instanceof Text)) throw new Error("missing words");
    const range = document.createRange();
    range.setStart(words, words.length);
    range.collapse(true);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    video.currentTime = 4;
    choose("From here");
    expect(screen.getByRole("button", { name: "To here" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "From here" })
    ).not.toBeInTheDocument();

    video.currentTime = 4;
    choose("To here");
    expect(
      screen.getByRole("button", { name: "Jump to 0:04" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "To here" })).toBeInTheDocument();

    video.currentTime = 8;
    choose("To here");
    expect(
      screen.getByRole("button", { name: "Jump to 0:02" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Jump to 0:04–0:08" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "From here" })
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Jump to / })).toHaveLength(2);
  });

  it("orders a backward end so the earlier time is the start", () => {
    const video = renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Cut this stretch", 4);
    video.currentTime = 16;
    choose("From here");
    video.currentTime = 10;
    choose("To here");

    const sent = screen.getByRole("button", { name: "Jump to 0:10–0:16" });
    expect(
      sent.closest("[data-review-time]")?.previousSibling?.textContent
    ).toBe("Cut ");
    expect(
      screen.getByRole("button", { name: "From here" })
    ).toBeInTheDocument();
    fireEvent.click(sent);
    expect(video.currentTime).toBe(10);
  });

  it("leaves the start as a time when the stretch is dropped", () => {
    const video = renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Keep this", 0);
    video.currentTime = 4;
    choose("From here");
    video.currentTime = 8;
    choose("This moment");

    expect(
      screen.getByRole("button", { name: "Jump to 0:04" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Jump to 0:08" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "From here" })
    ).toBeInTheDocument();
  });

  it("deletes one time and leaves the other with the words", () => {
    const video = renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Keep this", 0);
    video.currentTime = 4;
    choose("This moment");
    video.currentTime = 8;
    choose("This moment");
    fireEvent.keyDown(box, { key: "Backspace" });
    expect(
      screen.queryByRole("button", { name: "Jump to 0:08" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Jump to 0:04" })
    ).toBeInTheDocument();
    expect(box.textContent).toContain("Keep this");

    fireEvent.click(screen.getByRole("button", { name: "Remove 0:04" }));
    expect(
      screen.queryByRole("button", { name: "Jump to 0:04" })
    ).not.toBeInTheDocument();
    expect(box.textContent).toBe("Keep this");
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  it("waits until the frame can be read", () => {
    renderReview();
    choose("This frame");
    expect(screen.getByText("The frame is not ready")).toBeInTheDocument();
    expect(capture).not.toHaveBeenCalled();
  });

  it("pins another frame beside the first and leaves the words when both are removed", async () => {
    const video = renderReview();
    withPicture(video);
    capture
      .mockResolvedValueOnce({
        file: new File(["one"], "one.jpg", { type: "image/jpeg" }),
        width: 90,
        height: 160,
      })
      .mockResolvedValueOnce({
        file: new File(["two"], "two.jpg", { type: "image/jpeg" }),
        width: 90,
        height: 160,
      });
    video.currentTime = 2;
    choose("This frame");
    expect(
      await screen.findByRole("dialog", { name: "Frame" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open the frame at 0:02" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

    video.currentTime = 6;
    choose("This frame");
    expect(
      await screen.findByRole("button", { name: "Open the frame at 0:06" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open the frame at 0:02" })
    ).toBeInTheDocument();

    const box = screen.getByLabelText("Instruction");
    box.textContent = "Keep this line";
    fireEvent.input(box);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove the frame at 0:06" })
    );
    expect(
      screen.queryByRole("button", { name: "Open the frame at 0:06" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open the frame at 0:02" })
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove the frame at 0:02" })
    );
    expect(box.textContent).toBe("Keep this line");
    expect(
      screen.queryByRole("button", { name: "Remove the frame at 0:02" })
    ).not.toBeInTheDocument();

    addTurn.mockResolvedValue({
      id: "turn-words",
      text: "Keep this line",
      atMs: null,
      endMs: null,
      marks: [],
      scrapId: null,
      createdAt: "2026-11-04T00:00:00.000Z",
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => {
      expect(addTurn).toHaveBeenCalledWith("token", "9", {
        text: "Keep this line",
        scrapId: null,
      });
    });
    expect(uploadStill).not.toHaveBeenCalled();
  });

  it("sends every frame on the message", async () => {
    const video = renderReview();
    withPicture(video);
    capture
      .mockResolvedValueOnce({
        file: new File(["one"], "one.jpg", { type: "image/jpeg" }),
        width: 90,
        height: 160,
      })
      .mockResolvedValueOnce({
        file: new File(["two"], "two.jpg", { type: "image/jpeg" }),
        width: 90,
        height: 160,
      });
    uploadStill
      .mockResolvedValueOnce("doc/card/one.jpg")
      .mockResolvedValueOnce("doc/card/two.jpg");
    video.currentTime = 2;
    choose("This frame");
    await screen.findByRole("button", { name: "Open the frame at 0:02" });
    video.currentTime = 6;
    choose("This frame");
    await screen.findByRole("button", { name: "Open the frame at 0:06" });
    const box = screen.getByLabelText("Instruction");
    box.textContent = "Keep both";
    fireEvent.input(box);
    addTurn.mockResolvedValue({
      id: "turn-frames",
      text: "Keep both",
      atMs: null,
      endMs: null,
      marks: [],
      scrapId: null,
      stills: [
        { url: "https://files.example/one", ms: 2000, marks: null },
        { url: "https://files.example/two", ms: 6000, marks: null },
      ],
      createdAt: "2026-11-04T00:00:00.000Z",
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => {
      expect(addTurn).toHaveBeenCalledWith("token", "9", {
        text: "Keep both",
        scrapId: null,
        stills: [
          { stillPath: "doc/card/one.jpg", stillMs: 2000 },
          { stillPath: "doc/card/two.jpg", stillMs: 6000 },
        ],
      });
    });
  });

  it("saves several marks apart from the picture", async () => {
    const bounds = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 200,
        bottom: 200,
        width: 200,
        height: 200,
        toJSON: () => ({}),
      } as DOMRect);
    try {
      const video = renderReview();
      withPicture(video);
      const file = new File(["frame"], "frame.jpg", { type: "image/jpeg" });
      capture.mockResolvedValue({ file, width: 90, height: 160 });
      video.currentTime = 4;
      choose("This frame");
      fireEvent.click(
        await screen.findByRole("button", { name: "Open the frame at 0:04" })
      );
      const surface = document.querySelector(".touch-none");
      if (!(surface instanceof HTMLElement)) throw new Error("missing frame");
      fireEvent.pointerDown(surface, {
        clientX: 20,
        clientY: 20,
        pointerId: 1,
      });
      fireEvent.pointerMove(surface, {
        clientX: 80,
        clientY: 20,
        pointerId: 1,
      });
      fireEvent.pointerUp(surface, { clientX: 80, clientY: 20, pointerId: 1 });
      fireEvent.pointerDown(surface, {
        clientX: 20,
        clientY: 160,
        pointerId: 1,
      });
      fireEvent.pointerMove(surface, {
        clientX: 160,
        clientY: 160,
        pointerId: 1,
      });
      fireEvent.pointerUp(surface, {
        clientX: 160,
        clientY: 160,
        pointerId: 1,
      });
      fireEvent.click(screen.getByRole("button", { name: "Shapes" }));
      fireEvent.click(screen.getByRole("button", { name: "Circle" }));
      fireEvent.pointerDown(surface, {
        clientX: 100,
        clientY: 60,
        pointerId: 1,
      });
      fireEvent.pointerMove(surface, {
        clientX: 150,
        clientY: 120,
        pointerId: 1,
      });
      fireEvent.pointerUp(surface, {
        clientX: 150,
        clientY: 120,
        pointerId: 1,
      });
      fireEvent.click(screen.getByRole("button", { name: "Text" }));
      fireEvent.pointerDown(surface, {
        clientX: 40,
        clientY: 40,
        pointerId: 1,
      });
      fireEvent.pointerUp(surface, { clientX: 40, clientY: 40, pointerId: 1 });
      fireEvent.change(screen.getByRole("textbox", { name: "Label" }), {
        target: { value: "Cut" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      expect(
        screen.queryByRole("dialog", { name: "Frame" })
      ).not.toBeInTheDocument();

      const box = screen.getByLabelText("Instruction");
      box.textContent = "Lift the caption";
      fireEvent.input(box);
      uploadStill.mockResolvedValue("doc/card/frame.jpg");
      addTurn.mockResolvedValue({
        id: "turn-still",
        text: "Lift the caption",
        atMs: null,
        endMs: null,
        marks: [],
        scrapId: null,
        stillUrl: "https://files.example/frame.jpg",
        stillMs: 4000,
        stillMarks: {
          marks: [
            {
              type: "arrow",
              color: "red",
              head: true,
              x1: 0.1,
              y1: 0.1,
              x2: 0.4,
              y2: 0.1,
            },
          ],
        },
        createdAt: "2026-11-04T00:00:00.000Z",
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
      await waitFor(() => {
        expect(uploadStill).toHaveBeenCalledWith("token", "9", file);
        expect(addTurn).toHaveBeenCalledWith("token", "9", {
          text: "Lift the caption",
          scrapId: null,
          stillPath: "doc/card/frame.jpg",
          stillMs: 4000,
          stillMarks: {
            marks: [
              {
                type: "arrow",
                color: "#ff3b30",
                head: true,
                weight: "medium",
                x1: 0.1,
                y1: 0.1,
                x2: 0.4,
                y2: 0.1,
                by: "doctor",
              },
              {
                type: "arrow",
                color: "#ff3b30",
                head: true,
                weight: "medium",
                x1: 0.1,
                y1: 0.8,
                x2: 0.8,
                y2: 0.8,
                by: "doctor",
              },
              {
                type: "circle",
                color: "#ff3b30",
                weight: "medium",
                x: 0.5,
                y: 0.3,
                w: 0.25,
                h: 0.3,
                by: "doctor",
              },
              {
                type: "text",
                color: "#ff3b30",
                x: 0.1153,
                y: 0.1719,
                size: 0.045,
                text: "Cut",
                angle: 0,
                bold: false,
                by: "doctor",
              },
            ],
          },
        });
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Open the frame at 0:04" })
      );
      expect(screen.getByRole("dialog", { name: "Frame" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Shapes" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    } finally {
      bounds.mockRestore();
    }
  });

  it("draws on a frame already in the chat and saves it on that line", async () => {
    const bounds = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 200,
        bottom: 200,
        width: 200,
        height: 200,
        toJSON: () => ({}),
      } as DOMRect);
    const sent: SocialCardTurn = {
      id: "turn-sent",
      text: "Look here",
      atMs: null,
      endMs: null,
      atIndex: null,
      marks: [],
      scrapId: null,
      stillUrl: "https://files.example/frame.jpg",
      stillMs: 4000,
      stillMarks: null,
      stills: [
        { url: "https://files.example/frame.jpg", ms: 4000, marks: null },
      ],
      createdAt: "2026-11-04T00:00:00.000Z",
      writer: "doctor",
    };
    listTurns.mockResolvedValue([sent]);
    saveMarks.mockImplementation(async (_token, _id, _turnId, _index, stillMarks) => ({
      ...sent,
      stillMarks,
      stills: [{ url: sent.stillUrl ?? "", ms: 4000, marks: stillMarks }],
    }));
    try {
      renderReview();
      fireEvent.click(
        await screen.findByRole("button", { name: "Open the frame at 0:04" })
      );
      const surface = document.querySelector(".touch-none");
      if (!(surface instanceof HTMLElement)) throw new Error("missing frame");
      fireEvent.pointerDown(surface, { clientX: 20, clientY: 20, pointerId: 1 });
      fireEvent.pointerMove(surface, { clientX: 80, clientY: 20, pointerId: 1 });
      fireEvent.pointerUp(surface, { clientX: 80, clientY: 20, pointerId: 1 });
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      await waitFor(() => {
        expect(saveMarks).toHaveBeenCalledWith("token", "9", "turn-sent", 0, {
          marks: [
            {
              type: "arrow",
              color: "#ff3b30",
              head: true,
              weight: "medium",
              x1: 0.1,
              y1: 0.1,
              x2: 0.4,
              y2: 0.1,
              by: "doctor",
            },
          ],
        });
      });
    } finally {
      bounds.mockRestore();
    }
  });

  it("leaves the other person's mark where it is", async () => {
    const theirs = {
      type: "arrow" as const,
      color: "#34c759",
      head: true,
      weight: "medium" as const,
      x1: 0.1,
      y1: 0.1,
      x2: 0.4,
      y2: 0.1,
      by: "editor" as const,
    };
    const bounds = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 200,
        bottom: 200,
        width: 200,
        height: 200,
        toJSON: () => ({}),
      } as DOMRect);
    listTurns.mockResolvedValue([
      {
        id: "turn-sent",
        text: "Look here",
        atMs: null,
        endMs: null,
        atIndex: null,
        marks: [],
        scrapId: null,
        stillUrl: "https://files.example/frame.jpg",
        stillMs: 4000,
        stillMarks: { marks: [theirs] },
        stills: [
          {
            url: "https://files.example/frame.jpg",
            ms: 4000,
            marks: { marks: [theirs] },
          },
        ],
        createdAt: "2026-11-04T00:00:00.000Z",
        writer: "doctor",
      },
    ]);
    try {
      renderReview();
      fireEvent.click(
        await screen.findByRole("button", { name: "Open the frame at 0:04" })
      );
      const surface = document.querySelector(".touch-none");
      if (!(surface instanceof HTMLElement)) throw new Error("missing frame");
      fireEvent.pointerDown(surface, { clientX: 40, clientY: 20, pointerId: 1 });
      fireEvent.pointerMove(surface, { clientX: 40, clientY: 100, pointerId: 1 });
      fireEvent.pointerUp(surface, { clientX: 40, clientY: 100, pointerId: 1 });
      expect(screen.getByText("Editor's mark")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      expect(saveMarks).not.toHaveBeenCalled();
    } finally {
      bounds.mockRestore();
    }
  });

  it("keeps a returned frame view only", async () => {
    listTurns.mockResolvedValue([
      {
        id: "turn-sent",
        text: "Look here",
        atMs: null,
        endMs: null,
        marks: [],
        scrapId: null,
        stillUrl: "https://files.example/frame.jpg",
        stillMs: 4000,
        stillMarks: null,
        createdAt: "2026-11-04T00:00:00.000Z",
        writer: "doctor",
      },
    ]);
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl={null}
        scraps={[]}
        busy={false}
        returned
      />
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Open the frame at 0:04" })
    );
    expect(screen.queryByRole("button", { name: "Circle" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("shows a saved line on the doctor’s side with the time it was saved", async () => {
    listTurns.mockResolvedValue([
      {
        id: "turn-1",
        text: "Shorten this",
        atMs: 4000,
        endMs: null,
        atIndex: 0,
        marks: [{ atMs: 4000, endMs: null, atIndex: 0 }],
        scrapId: null,
        createdAt: "2026-11-04T00:00:00.000Z",
        writer: "doctor",
      },
    ]);
    renderReview();
    const words = await screen.findByText("Shorten this");
    const line = words.closest("[data-review-side]");
    expect(line?.getAttribute("data-review-side")).toBe("doctor");
    expect(line?.parentElement?.className).toContain("justify-end");
    expect(line?.querySelector("time")?.getAttribute("dateTime")).toBe(
      "2026-11-04T00:00:00.000Z"
    );
    expect(
      screen.getByRole("button", { name: "Jump to 0:04" })
    ).toBeInTheDocument();
  });

  it("puts the editor’s line on the other side for the doctor", async () => {
    listTurns.mockResolvedValue([
      {
        id: "turn-2",
        text: "Moved it",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-04T01:00:00.000Z",
        writer: "editor",
      },
    ]);
    renderReview();
    const words = await screen.findByText("Moved it");
    const line = words.closest("[data-review-side]");
    expect(line?.getAttribute("data-review-side")).toBe("editor");
    expect(line?.parentElement?.className).toContain("justify-start");
    expect(screen.getByRole("button", { name: "Mark ready" })).toBeInTheDocument();
  });

  it("puts each person on their own side and hides Mark ready for the editor", async () => {
    listTurns.mockResolvedValue([
      {
        id: "turn-1",
        text: "Shorten this",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-04T00:00:00.000Z",
        writer: "doctor",
      },
      {
        id: "turn-2",
        text: "Moved it",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-04T01:00:00.000Z",
        writer: "editor",
      },
    ]);
    render(
      <SocialCardReview
        token="token"
        viewer="editor"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
      />
    );
    const doctor = await screen.findByText("Shorten this");
    const editor = screen.getByText("Moved it");
    expect(doctor.closest("[data-review-side]")?.parentElement?.className).toContain(
      "justify-start"
    );
    expect(editor.closest("[data-review-side]")?.parentElement?.className).toContain(
      "justify-end"
    );
    expect(screen.queryByRole("button", { name: "Mark ready" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Draft" })).not.toBeInTheDocument();
  });

  it("keeps an unsent editor line and stores it once on retry", async () => {
    const send = vi.fn();
    send.mockRejectedValueOnce(new Error("Could not send"));
    render(
      <SocialCardReview
        token="token"
        viewer="editor"
        card={card}
        fileUrl={null}
        scraps={[]}
        busy={false}
        loadTurns={async () => []}
        sendTurn={send}
      />
    );
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Moved it", 8);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(retry).toBeInTheDocument();
    expect(retry.closest("[data-review-side]")?.getAttribute("data-review-side")).toBe(
      "editor"
    );
    expect(retry.closest("[data-review-side]")?.parentElement?.className).toContain(
      "justify-end"
    );
    expect(send).toHaveBeenCalledTimes(1);

    send.mockResolvedValueOnce({
      id: "turn-2",
      text: "Moved it",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-04T01:00:00.000Z",
      writer: "editor",
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument()
    );
    expect(screen.getAllByText("Moved it")).toHaveLength(1);
  });

  it("keeps a failed send, retries it once, and can put it back", async () => {
    renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Shorten this", 11);
    addTurn.mockRejectedValueOnce(new Error("Could not send"));
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(retry).toBeInTheDocument();
    expect(retry.closest("[data-review-side]")?.getAttribute("data-review-side")).toBe(
      "doctor"
    );
    expect(screen.getByText("Could not send")).toBeInTheDocument();
    expect(box.textContent).toBe("");
    expect(addTurn).toHaveBeenCalledTimes(1);

    addTurn.mockRejectedValueOnce(new Error("Could not send"));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(addTurn).toHaveBeenCalledTimes(2));
    expect(screen.getAllByRole("button", { name: "Retry" })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    expect(box.textContent).toContain("Shorten this");
  });

  it("puts a failed time and frame back in the box", async () => {
    const video = renderReview();
    withPicture(video);
    capture.mockResolvedValue({
      file: new File(["one"], "one.jpg", { type: "image/jpeg" }),
      width: 90,
      height: 160,
    });
    uploadStill.mockResolvedValue("doc/card/one.jpg");
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Cut this", 0);
    video.currentTime = 2;
    choose("This moment");
    choose("This frame");
    await screen.findByRole("button", { name: "Open the frame at 0:02" });
    addTurn.mockRejectedValueOnce(new Error("Could not send"));
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(
      await screen.findByRole("button", { name: "Retry" })
    ).toBeInTheDocument();
    expect(uploadStill).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(box.querySelector("[data-review-time]")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "Open the frame at 0:02" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("retries a failed frame without uploading it again", async () => {
    const video = renderReview();
    withPicture(video);
    capture.mockResolvedValue({
      file: new File(["one"], "one.jpg", { type: "image/jpeg" }),
      width: 90,
      height: 160,
    });
    uploadStill.mockResolvedValue("doc/card/one.jpg");
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Cut this", 0);
    video.currentTime = 2;
    choose("This frame");
    await screen.findByRole("button", { name: "Open the frame at 0:02" });
    addTurn.mockRejectedValueOnce(new Error("Could not send"));
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(
      await screen.findByRole("button", { name: "Retry" })
    ).toBeInTheDocument();
    expect(uploadStill).toHaveBeenCalledTimes(1);

    addTurn.mockResolvedValue({
      id: "turn-1",
      text: "Cut this",
      atMs: null,
      endMs: null,
      marks: [],
      scrapId: null,
      stillPath: "doc/card/one.jpg",
      stillMs: 2000,
      createdAt: "2026-11-04T00:00:00.000Z",
      writer: "doctor",
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(addTurn).toHaveBeenCalledTimes(2));
    expect(uploadStill).toHaveBeenCalledTimes(1);
    expect(addTurn).toHaveBeenLastCalledWith("token", "9", {
      text: "Cut this",
      scrapId: null,
      stillPath: "doc/card/one.jpg",
      stillMs: 2000,
    });
  });

  it("keeps a sent line when the first load returns late", async () => {
    let resolveList: (rows: SocialCardTurn[]) => void = () => undefined;
    const pending = new Promise<SocialCardTurn[]>((resolve) => {
      resolveList = resolve;
    });
    listTurns.mockReturnValue(pending);
    addTurn.mockResolvedValue({
      id: "turn-new",
      text: "heyo",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T02:15:00.000Z",
      writer: "doctor",
    });
    renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "heyo", 4);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getAllByText("heyo")).toHaveLength(1);
    resolveList([]);
    await act(async () => {
      await pending;
    });
    expect(screen.getAllByText("heyo")).toHaveLength(1);
  });

  it("shows the other person's line without a refresh and names it when you have scrolled up", async () => {
    let wake: (() => void) | null = null;
    listTurns.mockResolvedValue([]);
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        watchTurns={(_id, onWake) => {
          wake = onWake;
          return () => undefined;
        }}
      />
    );
    await waitFor(() => expect(listTurns).toHaveBeenCalled());
    const list = screen.getByLabelText("Review messages");
    Object.defineProperty(list, "scrollHeight", {
      configurable: true,
      value: 500,
    });
    Object.defineProperty(list, "clientHeight", {
      configurable: true,
      value: 120,
    });
    Object.defineProperty(list, "scrollTop", { configurable: true, value: 0 });
    fireEvent.scroll(list);
    expect(screen.getByRole("button", { name: "Latest" })).toBeInTheDocument();

    listTurns.mockResolvedValue([
      {
        id: "turn-peer",
        text: "hi there buddy",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-12T02:16:00.000Z",
        writer: "editor",
      },
    ]);
    wake?.();
    expect(
      await screen.findByRole("button", { name: "1 new message" })
    ).toBeInTheDocument();
    const words = screen.getByText("hi there buddy");
    expect(words.closest("[data-review-side]")?.getAttribute("data-review-side")).toBe(
      "editor"
    );
    expect(screen.getAllByText("hi there buddy")).toHaveLength(1);
    expect(screen.getByText("New message from Priya")).toBeInTheDocument();
  });

  it("loads a line when the tab is visible again", async () => {
    listTurns.mockResolvedValue([]);
    renderReview();
    await waitFor(() => expect(listTurns).toHaveBeenCalled());
    listTurns.mockResolvedValue([
      {
        id: "turn-peer",
        text: "hi how are you doing ?",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-12T02:17:00.000Z",
        writer: "editor",
      },
    ]);
    fireEvent(document, new Event("visibilitychange"));
    expect(await screen.findByText("hi how are you doing ?")).toBeInTheDocument();
  });

  it("asks only for lines after the newest one when the window focuses or comes online", async () => {
    const line = {
      id: "turn-1",
      text: "heyo",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T02:15:00.000Z",
      writer: "doctor" as const,
    };
    listTurns.mockResolvedValue([line]);
    renderReview();
    await screen.findByText("heyo");
    listTurns.mockClear();
    fireEvent(window, new Event("focus"));
    await waitFor(() =>
      expect(listTurns).toHaveBeenCalledWith("token", card.id, line.createdAt)
    );
    listTurns.mockClear();
    fireEvent(window, new Event("online"));
    await waitFor(() =>
      expect(listTurns).toHaveBeenCalledWith("token", card.id, line.createdAt)
    );
  });

  it("checks every 30 seconds while live is down, and not while the tab is hidden", async () => {
    vi.useFakeTimers();
    let report: ((status: "live" | "connecting" | "off") => void) | null = null;
    listTurns.mockResolvedValue([]);
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl={null}
        scraps={[]}
        busy={false}
        watchTurns={(_id, _wake, options) => {
          report = options?.onStatus ?? null;
          return () => undefined;
        }}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });
    const started = listTurns.mock.calls.length;
    await act(async () => {
      report?.("off");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(listTurns.mock.calls.length).toBe(started + 1);
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    fireEvent(document, new Event("visibilitychange"));
    const hidden = listTurns.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(listTurns.mock.calls.length).toBe(hidden);
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    vi.useRealTimers();
  });

  it("says reconnecting only after live has been down for 2 seconds", async () => {
    vi.useFakeTimers();
    let report: ((status: "live" | "connecting" | "off") => void) | null = null;
    listTurns.mockResolvedValue([]);
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl={null}
        scraps={[]}
        busy={false}
        watchTurns={(_id, _wake, options) => {
          report = options?.onStatus ?? null;
          return () => undefined;
        }}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });
    report?.("connecting");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Reconnecting…");
    await act(async () => {
      report?.("live");
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("says when the browser is offline", async () => {
    listTurns.mockResolvedValue([]);
    renderReview();
    fireEvent(window, new Event("offline"));
    expect(
      await screen.findByText("You're offline. New lines will load when you're back.")
    ).toBeInTheDocument();
  });

  it("tints your lines, groups them, and names the other person", async () => {
    const morning = new Date(2026, 10, 12, 10, 0).toISOString();
    const soon = new Date(2026, 10, 12, 10, 4).toISOString();
    listTurns.mockResolvedValue([
      {
        id: "own-1",
        text: "first cut",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: morning,
        writer: "doctor",
      },
      {
        id: "own-2",
        text: "second cut",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: soon,
        writer: "doctor",
      },
      {
        id: "theirs",
        text: "done",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: soon,
        writer: "editor",
      },
    ]);
    renderReview();
    const mine = (await screen.findByText("first cut")).closest("[data-review-side]");
    const theirs = screen.getByText("done").closest("[data-review-side]");
    expect(mine?.parentElement?.className).toContain("justify-end");
    expect(mine?.className).toContain("bg-primary/10");
    expect(theirs?.parentElement?.className).toContain("justify-start");
    expect(theirs?.className).toContain("bg-muted");
    expect(screen.getByText("Priya")).toBeInTheDocument();
    const list = screen.getByLabelText("Review messages");
    expect(list.querySelectorAll("time")).toHaveLength(2);
    expect(list.querySelectorAll("p.text-center")).toHaveLength(1);
  });

  it("draws a day line on each side of midnight", async () => {
    listTurns.mockResolvedValue([
      {
        id: "late",
        text: "late line",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: new Date(2026, 10, 12, 23, 59).toISOString(),
        writer: "doctor",
      },
      {
        id: "early",
        text: "early line",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: new Date(2026, 10, 13, 0, 1).toISOString(),
        writer: "doctor",
      },
    ]);
    renderReview();
    await screen.findByText("early line");
    const list = screen.getByLabelText("Review messages");
    expect(list.querySelectorAll("p.text-center")).toHaveLength(2);
  });

  it("names the doctor on the editor’s sheet", async () => {
    listTurns.mockResolvedValue([]);
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl={null}
        scraps={[]}
        busy={false}
        viewer="editor"
      />
    );
    expect(await screen.findByText("With the doctor")).toBeInTheDocument();
  });

  it("sends on Enter, keeps a new line on Shift+Enter, and ignores a composing Enter", async () => {
    addTurn.mockResolvedValue({
      id: "turn-enter",
      text: "Send this",
      atMs: null,
      endMs: null,
      marks: [],
      scrapId: null,
      createdAt: "2026-11-12T10:00:00.000Z",
      writer: "doctor",
    });
    const video = renderReview();
    const box = screen.getByLabelText("Instruction");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(addTurn).not.toHaveBeenCalled();

    caretAt(box, "Hold this", 9);
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(addTurn).not.toHaveBeenCalled();
    expect(box.textContent).toContain("\n");

    caretAt(box, "Cut here", 4);
    video.currentTime = 2;
    choose("This moment");
    const chip = box.querySelector("[data-review-time]");
    expect(chip).toBeTruthy();
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(box.querySelector("[data-review-time]")).toBe(chip);
    expect(addTurn).not.toHaveBeenCalled();

    caretAt(box, "Send this", 9);
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(addTurn).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(addTurn).toHaveBeenCalled());
    expect(box).toHaveFocus();
  });

  it("counts down from 450 and refuses a line past 500", () => {
    renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "a".repeat(449), 449);
    expect(screen.queryByText("51")).not.toBeInTheDocument();
    caretAt(box, "a".repeat(450), 450);
    expect(screen.getByText("50")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    expect(reviewCanSend("a".repeat(501), false)).toBe(false);
    expect(reviewCanSend("a".repeat(500), false)).toBe(true);
    caretAt(box, "x", 1);
    fireEvent.paste(box, {
      clipboardData: { getData: () => "a".repeat(600) },
    });
    expect(box.textContent?.length).toBe(500);
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  it("keeps a draft for this card when the sheet closes", async () => {
    const scraps = [{ id: "scrap-1", fileKind: "photo" as const, postable: false }];
    const first = render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={scraps}
        busy={false}
        onShowDraft={() => undefined}
        onMarkReady={() => undefined}
      />
    );
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "Keep the hook", 4);
    playhead().currentTime = 3;
    choose("This moment");
    choose("Photo 1");
    await screen.findByText("No instructions yet");
    first.unmount();

    const second = render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={scraps}
        busy={false}
        onShowDraft={() => undefined}
        onMarkReady={() => undefined}
      />
    );
    const restored = screen.getByLabelText("Instruction");
    expect(restored.textContent).toContain("Keep");
    expect(restored.textContent).toContain("the hook");
    expect(restored.querySelector("[data-review-time]")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Message" })).toHaveTextContent("Photo 1");
    second.unmount();

    const other = { ...card, id: "other-card" };
    render(
      <SocialCardReview
        token="token"
        card={other}
        fileUrl={null}
        scraps={[]}
        busy={false}
      />
    );
    expect(screen.getByLabelText("Instruction").textContent).toBe("");
  });

  it("marks the thread read at the bottom, and not while hidden or scrolled up", async () => {
    const line = {
      id: "own-1",
      text: "first cut",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T10:00:00.000Z",
      writer: "doctor" as const,
    };
    listTurns.mockResolvedValue([]);
    renderReview();
    await waitFor(() => expect(listTurns).toHaveBeenCalled());
    const list = screen.getByLabelText("Review messages");
    let top = 0;
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 500 });
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 120 });
    Object.defineProperty(list, "scrollTop", {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value;
      },
    });
    fireEvent.scroll(list);
    listTurns.mockResolvedValue([line]);
    fireEvent(window, new Event("focus"));
    await screen.findByText("first cut");
    expect(markRead).not.toHaveBeenCalled();

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    top = 400;
    fireEvent.scroll(list);
    expect(markRead).not.toHaveBeenCalled();

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    fireEvent(document, new Event("visibilitychange"));
    await waitFor(() =>
      expect(markRead).toHaveBeenCalledWith("token", card.id, line.createdAt)
    );
  });

  it("folds two read marks inside 5 seconds into one", async () => {
    vi.useFakeTimers();
    const first = {
      id: "own-1",
      text: "first cut",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T10:00:00.000Z",
      writer: "doctor" as const,
    };
    const second = {
      ...first,
      id: "own-2",
      text: "second cut",
      createdAt: "2026-11-12T10:01:00.000Z",
    };
    listTurns.mockResolvedValue([first]);
    renderReview();
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(markRead).toHaveBeenCalledTimes(1);
    listTurns.mockResolvedValue([first, second]);
    fireEvent(window, new Event("focus"));
    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(4_999);
    });
    expect(markRead).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(markRead).toHaveBeenCalledTimes(2);
    expect(markRead).toHaveBeenLastCalledWith("token", card.id, second.createdAt);
    vi.useRealTimers();
  });

  it("shows Sent on your newest line, then Seen once the other side passes it", async () => {
    const older = {
      id: "own-1",
      text: "first cut",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T10:00:00.000Z",
      writer: "doctor" as const,
    };
    const newer = {
      id: "own-2",
      text: "second cut",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T10:04:00.000Z",
      writer: "doctor" as const,
    };
    listTurns.mockResolvedValue({
      turns: [older, newer],
      reads: { doctor: null, editor: null },
    });
    renderReview();
    const words = await screen.findByText("second cut");
    expect(words.closest("[data-review-side]")).toHaveTextContent("Sent");
    expect(screen.getByText("first cut").closest("[data-review-side]")).not.toHaveTextContent(
      "Sent"
    );
    listTurns.mockResolvedValue({
      turns: [older, newer],
      reads: { doctor: null, editor: newer.createdAt },
    });
    fireEvent(window, new Event("focus"));
    expect(await screen.findByText(/Seen/)).toBeInTheDocument();
    expect(screen.getByText("first cut").closest("[data-review-side]")).not.toHaveTextContent(
      "Seen"
    );
  });

  it("lands on New above the first unread line and keeps it while the read time moves", async () => {
    const older = {
      id: "own",
      text: "first cut",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T10:00:00.000Z",
      writer: "doctor" as const,
    };
    const unread = {
      id: "theirs",
      text: "try this",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T10:05:00.000Z",
      writer: "editor" as const,
    };
    listTurns.mockResolvedValue({
      turns: [older, unread],
      reads: { doctor: "2026-11-12T10:01:00.000Z", editor: null },
    });
    renderReview();
    expect(await screen.findByText("New")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Latest" })).toBeInTheDocument();
    const list = screen.getByLabelText("Review messages");
    const mark = screen.getByText("New");
    let top = 0;
    Object.defineProperty(list, "scrollTop", {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value;
      },
    });
    vi.spyOn(list, "getBoundingClientRect").mockReturnValue({
      top: 100,
      bottom: 300,
      left: 0,
      right: 200,
      width: 200,
      height: 200,
      x: 0,
      y: 100,
      toJSON() {
        return {};
      },
    });
    vi.spyOn(mark, "getBoundingClientRect").mockReturnValue({
      top: 260,
      bottom: 280,
      left: 0,
      right: 40,
      width: 40,
      height: 20,
      x: 0,
      y: 260,
      toJSON() {
        return {};
      },
    });
    expect(
      mark.compareDocumentPosition(screen.getByText("try this")) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(markRead).not.toHaveBeenCalled();
    listTurns.mockResolvedValue({
      turns: [older, unread],
      reads: { doctor: unread.createdAt, editor: null },
    });
    const calls = listTurns.mock.calls.length;
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(listTurns.mock.calls.length).toBeGreaterThan(calls));
    expect(screen.getByText("New")).toBeInTheDocument();
    await waitFor(() => expect(top).toBe(148));
  });

  it("follows a new line to the bottom of the thread", async () => {
    listTurns.mockResolvedValue([]);
    renderReview();
    await waitFor(() => expect(listTurns).toHaveBeenCalled());
    const list = screen.getByLabelText("Review messages");
    let top = 0;
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 480 });
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 200 });
    Object.defineProperty(list, "scrollTop", {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value;
      },
    });
    listTurns.mockResolvedValue([
      {
        id: "turn-peer",
        text: "cut the open",
        atMs: null,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-12T02:16:00.000Z",
        writer: "editor" as const,
      },
    ]);
    fireEvent(window, new Event("focus"));
    expect(await screen.findByText("cut the open")).toBeInTheDocument();
    expect(top).toBe(480);
    expect(screen.queryByRole("button", { name: "Latest" })).not.toBeInTheDocument();
  });

  it("follows your own line when you send from higher up", async () => {
    listTurns.mockResolvedValue([]);
    addTurn.mockResolvedValue({
      id: "turn-send",
      text: "shorten the open",
      atMs: null,
      endMs: null,
      scrapId: null,
      createdAt: "2026-11-12T02:20:00.000Z",
      writer: "doctor",
    });
    renderReview();
    await waitFor(() => expect(listTurns).toHaveBeenCalled());
    const list = screen.getByLabelText("Review messages");
    let top = 0;
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 480 });
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 200 });
    Object.defineProperty(list, "scrollTop", {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value;
      },
    });
    fireEvent.scroll(list);
    expect(screen.getByRole("button", { name: "Latest" })).toBeInTheDocument();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "shorten the open", 16);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(await screen.findByText("shorten the open")).toBeInTheDocument();
    expect(top).toBe(480);
    expect(screen.queryByRole("button", { name: "Latest" })).not.toBeInTheDocument();
  });

  it("opens at the latest line when nothing is unread", async () => {
    listTurns.mockResolvedValue({
      turns: [
        {
          id: "theirs",
          text: "try this",
          atMs: null,
          endMs: null,
          scrapId: null,
          createdAt: "2026-11-12T10:05:00.000Z",
          writer: "editor" as const,
        },
      ],
      reads: { doctor: "2026-11-12T10:05:00.000Z", editor: null },
    });
    renderReview();
    expect(await screen.findByText("try this")).toBeInTheDocument();
    expect(screen.queryByText("New")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Latest" })).not.toBeInTheDocument();
  });

  it("loads a new cut when the box is empty", async () => {
    const take = vi.fn();
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        pendingCutId="cut-2"
        onTakeCut={take}
      />
    );
    expect(await screen.findByText("New cut")).toBeInTheDocument();
    expect(take).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "New cut · Load" })).not.toBeInTheDocument();
  });

  it("waits for Load when the box already has a time, and keeps that time", async () => {
    const take = vi.fn();
    const view = render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        onTakeCut={take}
      />
    );
    playhead();
    choose("This moment");
    expect(screen.getByRole("button", { name: /Jump to/ })).toBeInTheDocument();
    view.rerender(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        pendingCutId="cut-2"
        onTakeCut={take}
      />
    );
    expect(take).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "New cut · Load" }));
    expect(take).toHaveBeenCalledTimes(1);
    expect(screen.getByText("New cut")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Jump to/ })).toBeInTheDocument();
  });

  it("locks the editor sheet when the card is gone and keeps the draft", async () => {
    const leave = vi.fn();
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        viewer="editor"
        returned
        onLeave={leave}
      />
    );
    const box = screen.getByRole("textbox", { name: "Instruction" });
    caretAt(box, "keep this line", 14);
    expect(screen.getByText("This card is back with the doctor.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(box).toHaveTextContent("keep this line");
    fireEvent.click(screen.getByRole("button", { name: "Cards" }));
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it("treats a missing thread as the card going back", async () => {
    const missing = vi.fn();
    listTurns.mockRejectedValue(new Error("Social card not found"));
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        viewer="editor"
        onMissing={missing}
      />
    );
    await waitFor(() => expect(missing).toHaveBeenCalled());
  });

  it("keeps the video actions under the player", () => {
    renderReview();
    expect(screen.getByRole("button", { name: "This moment" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "From here" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "This frame" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add to the instruction" })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "This moment" })).not.toBeInTheDocument();
  });

  it("hides add on a photo with nothing on the shelf", () => {
    render(
      <SocialCardReview
        token="token"
        card={{ ...card, fileKind: "photo" }}
        fileUrl="blob:photo"
        scraps={[]}
        busy={false}
      />
    );
    expect(
      screen.queryByRole("button", { name: "Add to the instruction" })
    ).not.toBeInTheDocument();
  });

  it("offers a shelf file and not a frame on a photo", () => {
    render(
      <SocialCardReview
        token="token"
        card={{ ...card, fileKind: "photo" }}
        fileUrl="blob:photo"
        scraps={[{ id: "scrap-1", fileKind: "photo", postable: false }]}
        busy={false}
      />
    );
    openAdd();
    expect(screen.queryByRole("menuitem", { name: "This moment" })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Photo 1" })).toBeInTheDocument();
  });

  it("shows a chosen resource inside the bar and removes it", () => {
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[{ id: "scrap-1", fileKind: "photo", postable: false }]}
        busy={false}
      />
    );
    const bar = screen.getByRole("group", { name: "Message" });
    choose("Photo 1");
    expect(bar).toHaveTextContent("Photo 1");
    expect(bar.contains(screen.getByRole("button", { name: "Remove Photo 1" }))).toBe(true);
    choose("Photo 1");
    expect(screen.queryByRole("button", { name: "Remove Photo 1" })).not.toBeInTheDocument();
  });

  it("keeps a frame inside the bar", async () => {
    const video = renderReview();
    withPicture(video);
    capture.mockResolvedValue({
      file: new File(["one"], "one.jpg", { type: "image/jpeg" }),
      width: 90,
      height: 160,
    });
    video.currentTime = 2;
    choose("This frame");
    const thumb = await screen.findByRole("button", { name: "Open the frame at 0:02" });
    expect(screen.getByRole("group", { name: "Message" }).contains(thumb)).toBe(true);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("refuses a pasted picture and keeps pasted words", () => {
    renderReview();
    const box = screen.getByLabelText("Instruction");
    caretAt(box, "", 0);
    fireEvent.paste(box, {
      clipboardData: {
        getData: () => "",
        items: [{ type: "image/png" }],
      },
    });
    expect(box.textContent).toBe("");
    expect(screen.getByText("A frame comes from the video.")).toBeInTheDocument();
    expect(capture).not.toHaveBeenCalled();
    expect(uploadStill).not.toHaveBeenCalled();

    fireEvent.paste(box, {
      clipboardData: {
        getData: () => "keep this",
        items: [{ type: "image/png" }, { type: "text/plain" }],
      },
    });
    expect(box.textContent).toContain("keep this");
    expect(screen.getByText("A frame comes from the video.")).toBeInTheDocument();

    fireEvent.keyDown(box, { key: "a" });
    expect(screen.queryByText("A frame comes from the video.")).not.toBeInTheDocument();
  });

  it("adds a change from the field without a message", async () => {
    renderReview();
    expect(screen.queryByRole("button", { name: /^Changes/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add a change" }));
    const field = screen.getByRole("textbox", { name: "Change" });
    fireEvent.change(field, { target: { value: "Tighten the hook" } });
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() =>
      expect(addChange).toHaveBeenCalledWith("token", "9", { text: "Tighten the hook" })
    );
  });

  it("adds a change from a message and keeps that message", async () => {
    listTurns.mockResolvedValue([
      {
        id: "turn-9",
        text: "Shorten this",
        atMs: 4000,
        endMs: null,
        scrapId: null,
        createdAt: "2026-11-04T00:00:00.000Z",
        writer: "doctor",
      },
    ]);
    renderReview();
    fireEvent.click(await screen.findByRole("button", { name: "Add to changes" }));
    await waitFor(() =>
      expect(addChange).toHaveBeenCalledWith("token", "9", {
        text: "Shorten this",
        turnId: "turn-9",
      })
    );
  });

  it("ticks the other person's change and does not offer remove", async () => {
    listChanges.mockResolvedValue([
      {
        id: "change-2",
        text: "Move the caption",
        by: "editor",
        turnId: null,
        atMs: null,
        endMs: null,
        stillIndex: null,
        doneBy: null,
        doneAt: null,
        cut: null,
        createdAt: "2026-11-17T00:00:00.000Z",
      },
    ]);
    patchChange.mockResolvedValue({
      id: "change-2",
      text: "Move the caption",
      by: "editor",
      turnId: null,
      atMs: null,
      endMs: null,
      stillIndex: null,
      doneBy: "doctor",
      doneAt: "2026-11-17T01:00:00.000Z",
      cut: null,
      createdAt: "2026-11-17T00:00:00.000Z",
    });
    renderReview();
    fireEvent.click(await screen.findByRole("button", { name: "Changes · 0 of 1 done" }));
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await waitFor(() =>
      expect(patchChange).toHaveBeenCalledWith("token", "9", "change-2", { done: true })
    );
  });

  it("asks before Mark ready while a change is still open", async () => {
    listChanges.mockResolvedValue([
      {
        id: "change-3",
        text: "Cut the pause",
        by: "doctor",
        turnId: null,
        atMs: null,
        endMs: null,
        stillIndex: null,
        doneBy: null,
        doneAt: null,
        cut: null,
        createdAt: "2026-11-17T00:00:00.000Z",
      },
    ]);
    const confirm = vi.fn();
    render(
      <SocialCardReview
        token="token"
        card={card}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        onShowDraft={() => undefined}
        onMarkReady={() => undefined}
        onConfirmReady={confirm}
      />
    );
    await screen.findByRole("button", { name: "Changes · 0 of 1 done" });
    fireEvent.click(screen.getByRole("button", { name: "Mark ready" }));
    expect(screen.getByText("1 change is still open. Mark ready anyway?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(confirm).not.toHaveBeenCalled();
  });

  it("asks once before sending past the included rounds", async () => {
    vi.mocked(listSocialCardChanges).mockResolvedValue([
      {
        id: "change-1",
        text: "Tighten the hook",
        by: "doctor",
        turnId: null,
        atMs: null,
        endMs: null,
        stillIndex: null,
        doneBy: null,
        doneAt: null,
        cut: null,
        round: null,
        createdAt: "2026-11-17T00:00:00.000Z",
      },
    ]);
    const send = vi.mocked(sendSocialCardRound);
    send.mockRejectedValueOnce(new Error("This is past the rounds included"));
    render(
      <SocialCardReview
        token="token"
        card={{
          ...card,
          round: {
            holder: "doctor",
            since: "2026-11-18T00:00:00.000Z",
            cut: 3,
            sent: 3,
            included: 3,
            extra: 0,
          },
        }}
        fileUrl="blob:cut"
        scraps={[]}
        busy={false}
        onShowDraft={() => undefined}
        onMarkReady={() => undefined}
      />
    );
    expect(await screen.findByText("Your review · Cut 3")).toBeTruthy();
    expect(screen.getByText("3 of 3 rounds used")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Changes · 0 of 1 done" }));
    fireEvent.click(screen.getByRole("button", { name: "Send changes · 1" }));
    expect(await screen.findByText("This is past the 3 rounds Priya includes. Send anyway?")).toBeTruthy();
    expect(send).toHaveBeenCalledWith("token", "9", false);
  });
});
