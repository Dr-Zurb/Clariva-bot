/**
 * The check-up and the plan at the top of Analytics. Made-up doctors only.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SocialCheckUp } from "../SocialCheckUp";
import {
  getPostingPlan,
  getSocialCheckUp,
  savePostingPlan,
  suggestPostingPlan,
  type PostingPlan,
  type SocialCheckUpReport,
} from "../social-check-up";

const sense = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/liora/enabled", () => ({ isHaloSenseEnabled: () => sense.on }));
vi.mock("../social-check-up", async () => ({
  ...(await vi.importActual<typeof import("../social-check-up")>("../social-check-up")),
  getPostingPlan: vi.fn(),
  getSocialCheckUp: vi.fn(),
  savePostingPlan: vi.fn(),
  suggestPostingPlan: vi.fn(),
}));

const checkMock = vi.mocked(getSocialCheckUp);
const planMock = vi.mocked(getPostingPlan);
const saveMock = vi.mocked(savePostingPlan);
const suggestMock = vi.mocked(suggestPostingPlan);

const BIO = "Dr Asha Verma, MD\nAcne, explained simply\nReg. No. 00000";
const REPORT: SocialCheckUpReport = {
  instagram: "connected",
  username: "dr.asha.demo",
  postsRead: 30,
  done: 1,
  total: 2,
  lines: [
    { id: "registration", label: "Your registration number is in your bio", state: "todo", note: null },
    { id: "link", label: "There is a link, and it opens", state: "done", note: null },
    { id: "pace", label: "You kept to your plan for 4 weeks", state: "unknown", note: "Make your plan first." },
  ],
  fixes: [{ id: "bio", title: "Change your bio", detail: "Add your registration number.", bio: BIO, links: [] }],
  checkedAt: "2026-12-24T06:00:00.000Z",
};
const OFF: SocialCheckUpReport = {
  ...REPORT,
  instagram: "not_connected",
  username: null,
  postsRead: 0,
  done: 0,
  total: 0,
  lines: [],
  fixes: [],
  checkedAt: null,
};
const PLAN: PostingPlan = {
  topics: ["Acne", "Hair fall"],
  audience: "Young adults",
  language: "Hindi and English",
  postsPerWeek: 2,
  series: "",
  weeklyIdeas: true,
  paceSince: "2026-12-24T06:00:00.000Z",
  updatedAt: "2026-12-24T06:00:00.000Z",
};

describe("the check-up", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sense.on = true;
    checkMock.mockResolvedValue(REPORT);
    planMock.mockResolvedValue(PLAN);
  });

  it("shows the score, the fixes, and every line when asked", async () => {
    render(<SocialCheckUp token="token" />);
    expect(await screen.findByText("1 of 2 done")).toBeInTheDocument();
    expect(screen.getByText("@dr.asha.demo, 30 posts read")).toBeInTheDocument();
    expect(screen.getByText("Change your bio")).toBeInTheDocument();
    expect(screen.queryByText("Make your plan first.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See all 3" }));
    expect(screen.getByText("Make your plan first.")).toBeInTheDocument();
    expect(screen.getByText("Not checked")).toBeInTheDocument();
  });

  it("copies the new bio, and says so when it cannot", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("no"));
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    try {
      render(<SocialCheckUp token="token" />);
      const button = await screen.findByRole("button", { name: "Copy new bio" });
      fireEvent.click(button);
      expect(writeText).toHaveBeenCalledWith(BIO);
      fireEvent.click(await screen.findByRole("button", { name: "Copied" }));
      expect(await screen.findByText(/Could not copy/)).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("reads Instagram again only when asked", async () => {
    render(<SocialCheckUp token="token" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
    await waitFor(() => expect(checkMock).toHaveBeenLastCalledWith("token", true));
    expect(checkMock.mock.calls[0]).toEqual(["token", false]);
  });

  it.each([
    ["not_connected", "Connect Instagram"],
    ["reconnect", "Connect again"],
  ] as const)("offers to connect when it is %s, and keeps the plan", async (instagram, name) => {
    checkMock.mockResolvedValue({ ...OFF, instagram });
    render(<SocialCheckUp token="token" />);
    expect(await screen.findByRole("link", { name })).toHaveAttribute("href", "/dashboard/settings/integrations");
    expect(await screen.findByText("Hair fall")).toBeInTheDocument();
  });

  it("keeps the plan when the check-up does not load, and tries again", async () => {
    checkMock.mockRejectedValueOnce(new Error("down"));
    render(<SocialCheckUp token="token" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your check-up.");
    expect(await screen.findByText("Hair fall")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("1 of 2 done")).toBeInTheDocument();
  });
});

describe("the plan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sense.on = true;
    checkMock.mockResolvedValue(OFF);
    planMock.mockResolvedValue(null);
  });

  it("is filled in by AxoAid, and saved only by the doctor", async () => {
    suggestMock.mockResolvedValue({ ...PLAN, topics: ["Acne"], series: "One skin myth a week" });
    saveMock.mockResolvedValue({ ...PLAN, topics: ["Acne", "Dandruff"] });
    render(<SocialCheckUp token="token" />);
    fireEvent.click(await screen.findByRole("button", { name: "Suggest with AxoAid" }));
    await waitFor(() => expect(screen.getByLabelText("Topic 1")).toHaveValue("Acne"));
    expect(saveMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Topic 3"), { target: { value: " Dandruff " } });
    fireEvent.change(screen.getByLabelText("How often"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Use this plan" }));
    await waitFor(() =>
      expect(saveMock).toHaveBeenCalledWith(
        "token",
        expect.objectContaining({ topics: ["Acne", "Dandruff"], postsPerWeek: 3, series: "One skin myth a week" })
      )
    );
    const card = screen.getByRole("region", { name: "Your plan" });
    expect(await within(card).findByText("Dandruff")).toBeInTheDocument();
    expect(checkMock).toHaveBeenLastCalledWith("token", false);
    expect(checkMock).toHaveBeenCalledTimes(2);
  });

  it("asks for a topic, and keeps the words when saving fails", async () => {
    saveMock.mockRejectedValue(new Error("Could not save the plan."));
    render(<SocialCheckUp token="token" />);
    fireEvent.click(await screen.findByRole("button", { name: "Use this plan" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Add at least one topic.");
    expect(saveMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Topic 1"), { target: { value: "Diabetes" } });
    fireEvent.click(screen.getByRole("button", { name: "Use this plan" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Could not save the plan."));
    expect(screen.getByLabelText("Topic 1")).toHaveValue("Diabetes");
  });

  it("leaves the plan as it was on Cancel", async () => {
    planMock.mockResolvedValue(PLAN);
    render(<SocialCheckUp token="token" />);
    fireEvent.click(await screen.findByRole("button", { name: "Change plan" }));
    fireEvent.change(screen.getByLabelText("Topic 1"), { target: { value: "Something else" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Acne")).toBeInTheDocument();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("can be made by hand when AxoAid is off", async () => {
    sense.on = false;
    render(<SocialCheckUp token="token" />);
    expect(await screen.findByRole("button", { name: "Use this plan" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /AxoAid/ })).not.toBeInTheDocument();
  });

  it("saves the weekly ideas switch, and tells the page", async () => {
    const onPlanSaved = vi.fn();
    planMock.mockResolvedValue(PLAN);
    saveMock.mockResolvedValue({ ...PLAN, weeklyIdeas: false });
    render(<SocialCheckUp token="token" onPlanSaved={onPlanSaved} />);
    fireEvent.click(await screen.findByRole("button", { name: "Change plan" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /AxoAid adds 3 ideas to my board each week/ }));
    fireEvent.click(screen.getByRole("button", { name: "Use this plan" }));
    await waitFor(() => expect(onPlanSaved).toHaveBeenCalledTimes(1));
    expect(saveMock).toHaveBeenCalledWith("token", expect.objectContaining({ weeklyIdeas: false, postsPerWeek: 2 }));
  });
});
