/**
 * What worked and AxoAid's weekly ideas. Made-up posts only.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SocialNext } from "../SocialNext";
import { deleteSocialCard } from "../social-cards";
import { addNextIdeas, getNextIdeas, getWhatWorked, type NextIdeas, type WhatWorked } from "../social-next";

vi.mock("../social-next", () => ({ addNextIdeas: vi.fn(), getNextIdeas: vi.fn(), getWhatWorked: vi.fn() }));
vi.mock("../social-cards", () => ({ deleteSocialCard: vi.fn() }));

const workedMock = vi.mocked(getWhatWorked);
const ideasMock = vi.mocked(getNextIdeas);
const addMock = vi.mocked(addNextIdeas);
const deleteMock = vi.mocked(deleteSocialCard);

const READY: WhatWorked = {
  state: "ready",
  need: null,
  pattern: "They are all about Acne.",
  posts: [
    {
      id: "p1",
      title: "Three acne mistakes",
      format: "reel",
      topic: "Acne",
      postedAt: "2026-12-10T06:00:00.000Z",
      url: "https://www.instagram.com/reel/demo/",
      onBoard: false,
      facts: ["Saved or shared 12 times. Your reels usually get 4."],
    },
  ],
};
const IDEAS: NextIdeas = {
  state: "done",
  perWeek: 3,
  nextOn: "2026-12-28",
  ideas: [
    { id: "i1", title: "Why scrubbing makes acne worse", topic: "Acne", reason: "Acne is one of the topics in your plan.", addedAt: "2026-12-21T06:00:00.000Z" },
    { id: "i2", title: "Hair fall after a fever", topic: null, reason: "Picked for December.", addedAt: "2026-12-21T06:00:00.000Z" },
  ],
};

function show(planRevision = 0): { onOpen: ReturnType<typeof vi.fn>; onWorked: ReturnType<typeof vi.fn>; again: (next: number) => void } {
  const onOpen = vi.fn();
  const onWorked = vi.fn();
  const view = (revision: number): JSX.Element => (
    <SocialNext token="token" planRevision={revision} onOpen={onOpen} onWorked={onWorked} />
  );
  const { rerender } = render(view(planRevision));
  return { onOpen, onWorked, again: (next) => rerender(view(next)) };
}

beforeEach(() => {
  vi.clearAllMocks();
  workedMock.mockResolvedValue(READY);
  ideasMock.mockResolvedValue(IDEAS);
  deleteMock.mockResolvedValue(undefined);
});

describe("what worked", () => {
  it("shows each post with its facts, and tells the page", async () => {
    const { onWorked } = show();
    expect(await screen.findByText("Three acne mistakes")).toBeInTheDocument();
    expect(screen.getByText("Saved or shared 12 times. Your reels usually get 4.")).toBeInTheDocument();
    expect(screen.getByText("They are all about Acne.")).toBeInTheDocument();
    expect(onWorked).toHaveBeenLastCalledWith(true);
  });

  it.each([
    [{ state: "early", need: { count: 5, format: "reel" } }, /Too early to tell. This needs 5 more reels/],
    [{ state: "early", need: { count: 1, format: "post" } }, /needs 1 more post, at least 7 days old/],
    [{ state: "steady", need: null }, /No post did much better/],
    [{ state: "reading", need: null }, /still reading the numbers of your posts/],
    [{ state: "unavailable", need: null }, /Instagram did not answer/],
    [{ state: "off", need: null }, /Connect Instagram, and this shows/],
    [{ state: "reconnect", need: null }, /Connect Instagram again/],
  ] as const)("says it plainly for %o", async (part, words) => {
    workedMock.mockResolvedValue({ ...part, posts: [], pattern: null });
    const { onWorked } = show();
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(onWorked).toHaveBeenLastCalledWith(false);
  });

  it("keeps the ideas when it does not load, and tries again", async () => {
    workedMock.mockRejectedValueOnce(new Error("down"));
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load what worked.");
    expect(await screen.findByText("Hair fall after a fever")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Three acne mistakes")).toBeInTheDocument();
  });
});

describe("ideas from AxoAid", () => {
  it("shows why each idea is there, and opens its card", async () => {
    const { onOpen } = show();
    expect(await screen.findByText("Picked for December.")).toBeInTheDocument();
    expect(screen.getByText(/More come on Monday,? 28 December/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open Hair fall after a fever" }));
    expect(onOpen).toHaveBeenCalledWith("i2");
  });

  it("removes an idea with Not for me", async () => {
    show();
    await screen.findByText("Hair fall after a fever");
    ideasMock.mockResolvedValue({ ...IDEAS, ideas: IDEAS.ideas.slice(0, 1) });
    fireEvent.click(screen.getByRole("button", { name: "Not for me: Hair fall after a fever" }));
    await waitFor(() => expect(screen.queryByText("Hair fall after a fever")).not.toBeInTheDocument());
    expect(deleteMock).toHaveBeenCalledWith("token", "i2");
  });

  it("keeps the idea and says so when it cannot be removed", async () => {
    deleteMock.mockRejectedValue(new Error("Could not reach the server."));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Not for me: Hair fall after a fever" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server.");
    expect(screen.getByText("Hair fall after a fever")).toBeInTheDocument();
  });

  it("asks once for this week's ideas, and shows why when AxoAid cannot answer", async () => {
    ideasMock.mockResolvedValue({ ...IDEAS, state: "ready", ideas: [] });
    addMock.mockRejectedValueOnce(new Error("AxoAid could not answer just now.")).mockResolvedValueOnce(IDEAS);
    show();
    const button = await screen.findByRole("button", { name: "Get this week’s ideas" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("AxoAid could not answer just now.");
    expect(addMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Get this week’s ideas" }));
    expect(await screen.findByText("Why scrubbing makes acne worse")).toBeInTheDocument();
  });

  it.each([
    ["no_plan", /Save your plan above/],
    ["off", /Weekly ideas are off/],
    ["not_agreed", /agree to it first/],
    ["full", /2 ideas are waiting/],
  ] as const)("says what to do when it is %s", async (state, words) => {
    ideasMock.mockResolvedValue({ ...IDEAS, state });
    show();
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Get this week’s ideas" })).not.toBeInTheDocument();
  });

  it("shows nothing about ideas when AxoAid is off for everyone", async () => {
    ideasMock.mockResolvedValue({ ...IDEAS, state: "unavailable", ideas: [] });
    show();
    await screen.findByText("Three acne mistakes");
    await waitFor(() => expect(screen.queryByText("Loading your ideas.")).not.toBeInTheDocument());
    expect(screen.queryByText("Ideas from AxoAid")).not.toBeInTheDocument();
  });

  it("reads the ideas again after the plan is saved", async () => {
    const { again } = show();
    await screen.findByText("Hair fall after a fever");
    again(1);
    await waitFor(() => expect(ideasMock).toHaveBeenCalledTimes(2));
    expect(workedMock).toHaveBeenCalledTimes(1);
  });
});
