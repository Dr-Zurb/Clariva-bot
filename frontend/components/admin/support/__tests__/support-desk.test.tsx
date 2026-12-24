/** Help requests, the team's page: the lists, one request, and what is copied for fixing. */

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DeskBug, DeskRequest, DeskRequestDetail } from "@/types/support";
import { fixingText, inOrder, seenText, tabFor } from "../desk-lists";
import { SupportDeskClient } from "../SupportDeskClient";

const api = vi.hoisted(() => ({
  listSupportDesk: vi.fn(),
  openDeskRequest: vi.fn(),
  answerDeskRequest: vi.fn(),
  setDeskRequestDone: vi.fn(),
  setDeskRequestBug: vi.fn(),
  setDeskBugFixed: vi.fn(),
}));
vi.mock("@/lib/api/support", () => api);

const request = (id: string, change: Partial<DeskRequest> = {}): DeskRequest => ({
  id,
  kind: "question",
  urgency: "normal",
  text: `Words of ${id}`,
  screen: "Today",
  device: "Chrome on Mac, 1440 × 900",
  version: "abc12345",
  hasPhoto: false,
  status: "sent",
  practice: `Clinic ${id}`,
  fromDesk: false,
  createdAt: "2026-12-23T05:00:00Z",
  askedAt: "2026-12-23T05:00:00Z",
  bugId: null,
  ...change,
});
const bug = (change: Partial<DeskBug> = {}): DeskBug => ({
  id: "b1",
  title: "Save does nothing",
  details: "The button stays grey",
  source: "person",
  screen: null,
  errorKind: null,
  place: null,
  version: null,
  times: 0,
  lastSeenAt: null,
  openedAt: "2026-12-23T05:00:00Z",
  fixed: false,
  clinics: 2,
  seenOn: [{ screen: "Visit", device: "Edge on Windows, 1366 × 768", version: "abc12345" }],
  ...change,
});

let requests: DeskRequest[];
let bugs: DeskBug[];
const detail = (id: string, change: Partial<DeskRequestDetail> = {}): DeskRequestDetail => ({
  ...requests.find((one) => one.id === id)!,
  status: "seen",
  email: "doctor@example.test",
  photoUrl: null,
  messages: [],
  ...change,
});

const show = (initialRequestId: string | null = null) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SupportDeskClient token="token" initialRequestId={initialRequestId} />
    </QueryClientProvider>,
  );
const press = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  requests = [
    request("q"),
    request("i", { kind: "idea" }),
    request("p", { kind: "problem" }),
    request("s", { kind: "problem", urgency: "stuck", askedAt: "2026-12-23T01:00:00Z" }),
    request("w", { kind: "problem", urgency: "wrong_record" }),
    request("u", { kind: "problem", bugId: "b1" }),
  ];
  bugs = [bug()];
  api.listSupportDesk.mockImplementation(async (_token: string, view: string) =>
    view === "open" ? { requests, bugs } : { requests: [], bugs: [] },
  );
  api.openDeskRequest.mockImplementation(async (_token: string, id: string) => detail(id));
  api.answerDeskRequest.mockImplementation(
    async (_token: string, id: string, message: { id: string; text: string }) =>
      detail(id, {
        messages: [{ ...message, fromTeam: true, createdAt: "2026-12-23T06:00:00Z" }],
      }),
  );
  api.setDeskRequestBug.mockImplementation(async (_token: string, id: string) =>
    detail(id, { bugId: "b1" }),
  );
  api.setDeskBugFixed.mockResolvedValue({ told: 1 });
});

describe("sorting", () => {
  it("puts every request in one list, the worst first", () => {
    expect(requests.map(tabFor)).toEqual(["messages", "ideas", "bugs", "urgent", "urgent", "bugs"]);
    expect(tabFor(request("c", { kind: "complaint" }))).toBe("messages");
    expect(inOrder(requests.slice(3, 5)).map(({ id }) => id)).toEqual(["w", "s"]);
  });
});

describe("copy for fixing", () => {
  it("has what is needed, and nothing a clinic wrote or is called", () => {
    const text = fixingText(bug());
    expect(text).toContain("Bug: Save does nothing");
    expect(text).toContain("Reported by 2 clinics");
    expect(text).toContain("Visit, Edge on Windows");
    expect(text).not.toMatch(/Clinic |Words of/);
  });

  it("says where in the code a crash was", () => {
    const crash = bug({
      source: "crash",
      clinics: 0,
      times: 3,
      details: "",
      screen: "Visit",
      errorKind: "TypeError",
      place: "_next/a.js:1:2",
      seenOn: [],
    });
    expect(seenText(crash)).toBe("The app saw it 3 times");
    expect(fixingText(crash)).toContain("Place in the code: _next/a.js:1:2");
  });
});

describe("the page", () => {
  it("counts each list and moves between them", async () => {
    show();
    expect(await screen.findByRole("button", { name: "Urgent (2)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Words of w")).toBeInTheDocument();
    await press("Bugs (2)");
    expect(screen.getByText("Words of p")).toBeInTheDocument();
    expect(screen.queryByText("Words of u")).toBeNull();
    expect(screen.getByRole("button", { name: "Clinic u" })).toBeInTheDocument();
    await press("Done");
    expect(await screen.findByText("Nothing done yet.")).toBeInTheDocument();
  });

  it("opens the one from the email, and answers it", async () => {
    show("q");
    const sheet = await screen.findByRole("dialog", { name: "Clinic q" });
    expect(api.openDeskRequest).toHaveBeenCalledTimes(1);
    expect(within(sheet).queryByLabelText("Which bug is it?")).toBeNull();
    fireEvent.change(within(sheet).getByLabelText("Your answer"), {
      target: { value: " Press Save. " },
    });
    await press("Send answer");
    expect(api.answerDeskRequest.mock.calls[0]![2]).toMatchObject({ text: "Press Save." });
    expect(await within(sheet).findByText("Press Save.")).toBeInTheDocument();
    expect(within(sheet).getByLabelText("Your answer")).toHaveValue("");
  });

  it("keeps the answer when it did not go", async () => {
    api.answerDeskRequest.mockRejectedValueOnce(new Error("Something went wrong"));
    show("q");
    fireEvent.change(await screen.findByLabelText("Your answer"), { target: { value: "Hello" } });
    await press("Send answer");
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByLabelText("Your answer")).toHaveValue("Hello");
  });

  it("says a request about another clinic's patients may be a data incident", async () => {
    requests = [request("o", { kind: "problem", urgency: "other_clinic" })];
    show("o");
    expect(await screen.findByText(/reported within 6 hours/)).toBeInTheDocument();
  });

  it("makes a new bug from a report, in the team's own words", async () => {
    show("p");
    fireEvent.change(await screen.findByLabelText("Which bug is it?"), {
      target: { value: "new" },
    });
    expect(screen.getByRole("button", { name: "Save as a bug" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Name it in a few words"), {
      target: { value: "Save does nothing" },
    });
    await press("Save as a bug");
    expect(api.setDeskRequestBug).toHaveBeenCalledWith("token", "p", {
      title: "Save does nothing",
      details: "",
    });
  });

  it("asks before it tells everyone a bug is fixed", async () => {
    show();
    await press(await screen.findByRole("button", { name: "Bugs (2)" }).then(() => "Bugs (2)"));
    await press("Mark fixed");
    expect(screen.getByText(/1 open request will be marked done/)).toBeInTheDocument();
    expect(api.setDeskBugFixed).not.toHaveBeenCalled();
    await press("Yes, it is fixed");
    await waitFor(() => expect(api.setDeskBugFixed).toHaveBeenCalledWith("token", "b1", true));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("offers to try again when it could not load", async () => {
    api.listSupportDesk.mockRejectedValueOnce(new Error("offline"));
    show();
    expect(await screen.findByText("Could not load the help requests.")).toBeInTheDocument();
    await press("Try again");
    expect(await screen.findByText("Words of w")).toBeInTheDocument();
  });
});
