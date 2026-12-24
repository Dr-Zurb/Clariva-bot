/** Social by plan: locked with a sample, locked with the doctor's own posts, or open. */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DoctorPlan } from "@/lib/api/plan";
import { ownSocial, sampleSocial, weekStart, addDays } from "../locked-posts";
import type { SocialCard } from "../social-cards";
import { IdeaGate } from "../IdeaGate";
import { SocialGate } from "../SocialGate";

const api = vi.hoisted(() => ({
  fetchMyPlan: vi.fn(),
  changeMyPlan: vi.fn(),
  listSocialCards: vi.fn(),
}));

vi.mock("@/lib/api/plan", () => api);
vi.mock("../social-cards", () => ({ listSocialCards: api.listSocialCards }));
vi.mock("../SocialClient", () => ({ SocialClient: () => <p>the open board</p> }));
vi.mock("../IdeaCapture", () => ({ IdeaCapture: () => <p>the idea box</p> }));

const LOCKED: DoctorPlan = {
  plan: "clinic",
  monthlyMinor: 199_900,
  socialOpen: false,
  next: null,
  freeUntil: null,
  canChange: true,
  paying: true,
};
function card(over: Partial<SocialCard>): SocialCard {
  return {
    id: "c1",
    title: "My own reel",
    stage: "thoughts",
    format: "reel",
    visitCount: 0,
    scheduledAt: null,
    makeAt: null,
    ...over,
  } as SocialCard;
}

function show(ui: React.ReactElement) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>
  );
}

describe("SocialGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listSocialCards.mockResolvedValue([]);
  });

  it("shows a marked sample on every tab, with no way to change it", async () => {
    api.fetchMyPlan.mockResolvedValue(LOCKED);
    show(<SocialGate token="t" />);
    expect(await screen.findByText("Sample")).toBeInTheDocument();
    expect(screen.getByText(/₹3,499 a month before GST, ₹1,500 more than you pay now/)).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel");
    for (const name of ["Content", "Schedule", "Analytics"]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      expect(within(panel).queryAllByRole("button")).toHaveLength(0);
      expect(within(panel).queryAllByRole("link")).toHaveLength(0);
    }
    expect(within(panel).getByText("31 visits booked")).toBeInTheDocument();
    expect(screen.queryByText("the open board")).toBeNull();
  });

  it("shows the doctor's own posts, not the sample, when they have some", async () => {
    api.fetchMyPlan.mockResolvedValue(LOCKED);
    api.listSocialCards.mockResolvedValue([card({})]);
    show(<SocialGate token="t" />);
    expect(await screen.findByText("My own reel")).toBeInTheDocument();
    expect(screen.getByText("Your posts, locked")).toBeInTheDocument();
    expect(screen.queryByText("Sample")).toBeNull();
    expect(screen.queryByText("Three acne myths")).toBeNull();
    expect(screen.getByText(/Your posts are kept, but none go out while Social is locked/)).toBeInTheDocument();
  });

  it("offers only the move to Creator, and opens after it", async () => {
    api.fetchMyPlan.mockResolvedValueOnce(LOCKED).mockResolvedValue({ ...LOCKED, plan: "creator", socialOpen: true });
    api.changeMyPlan.mockResolvedValue({ ...LOCKED, plan: "creator", socialOpen: true });
    show(<SocialGate token="t" />);
    fireEvent.click(await screen.findByRole("button", { name: "Move to Creator" }));
    expect(screen.queryByText(/free for|try it/i)).toBeNull();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Move to Creator" }));
    expect(await screen.findByText("the open board")).toBeInTheDocument();
    expect(api.changeMyPlan).toHaveBeenCalledWith("t", "creator");
  });

  it("says why when the server refuses, and stays locked", async () => {
    api.fetchMyPlan.mockResolvedValue(LOCKED);
    api.changeMyPlan.mockRejectedValue(new Error("Could not save the plan."));
    show(<SocialGate token="t" />);
    fireEvent.click(await screen.findByRole("button", { name: "Move to Creator" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Move to Creator" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the plan.");
    expect(screen.queryByText("the open board")).toBeNull();
  });

  it("opens as usual on Creator, and when the plan cannot be read", async () => {
    api.fetchMyPlan.mockResolvedValueOnce({ ...LOCKED, plan: "creator", socialOpen: true });
    const first = show(<SocialGate token="t" />);
    expect(await screen.findByText("the open board")).toBeInTheDocument();
    first.unmount();
    api.fetchMyPlan.mockRejectedValueOnce(new Error("no"));
    show(<SocialGate token="t" />);
    expect(await screen.findByText("the open board")).toBeInTheDocument();
  });

  it("sends a new idea to Social while it is locked", async () => {
    api.fetchMyPlan.mockResolvedValue(LOCKED);
    show(<IdeaGate {...({ token: "t" } as React.ComponentProps<typeof IdeaGate>)} />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Open Social" })).toHaveAttribute("href", "/dashboard/social")
    );
    expect(screen.queryByText("the idea box")).toBeNull();
  });
});

describe("locked posts", () => {
  it("keeps the sample week inside the week on screen, any day of the week", () => {
    for (let day = 20; day < 27; day += 1) {
      const now = new Date(2026, 11, day, 23, 30);
      const start = weekStart(now);
      for (const item of sampleSocial(now).plan) {
        expect(item.at >= start && item.at < addDays(start, 7)).toBe(true);
      }
    }
  });

  it("puts own posts in their columns and counts visits from posted ones", () => {
    const own = ownSocial([
      card({ id: "a", stage: "ready", scheduledAt: "2026-12-24T13:30:00.000Z", visitCount: 1 }),
      card({ id: "b", stage: "posted", title: "Old", visitCount: 3 }),
      card({ id: "c", stage: "posted", title: "Best", visitCount: 9 }),
    ]);
    expect(own.posts.map((post) => post.stage)).toEqual(["ready"]);
    expect(own.plan).toHaveLength(1);
    expect(own.results.map((post) => post.title)).toEqual(["Best", "Old"]);
    expect(own.tiles).toEqual([
      { label: "Bookings", value: 13 },
      { label: "Posts", value: 2 },
    ]);
  });
});
