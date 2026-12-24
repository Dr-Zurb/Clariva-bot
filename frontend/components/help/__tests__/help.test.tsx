/** Help: the button, the form, the answers. */

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HelpButton } from "@/components/help/HelpButton";
import { HelpProvider } from "@/components/help/HelpProvider";
import type { NewSupportRequest, SupportRequest } from "@/types/support";

const api = vi.hoisted(() => ({
  listSupportRequests: vi.fn(),
  readSupportReplies: vi.fn(),
  sendSupportRequest: vi.fn(),
  addToSupportRequest: vi.fn(),
  saveSupportPhoto: vi.fn(),
}));
vi.mock("@/lib/api/support", () => api);
vi.mock("@/lib/shrink-picture", () => ({
  shrinkPicture: vi.fn(async (file: Blob) => {
    if (file.type !== "image/png") throw new Error("not a picture");
    return { blob: new Blob(["small"], { type: "image/jpeg" }), width: 1, height: 1 };
  }),
}));
const route = vi.hoisted(() => ({ path: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

const PHONE = "+91 90000 00000";
let kept: SupportRequest[];

const asKept = (request: NewSupportRequest): SupportRequest => ({
  id: request.id,
  kind: request.kind,
  urgency: request.urgency,
  text: request.text,
  screen: request.screen,
  hasPhoto: false,
  status: "sent",
  unread: false,
  createdAt: "2026-12-23T05:00:00Z",
  messages: [],
});
const answered: SupportRequest = {
  ...asKept({
    id: "r1",
    kind: "question",
    urgency: "normal",
    text: "How do I change my fee?",
    screen: "Today",
    device: "",
    version: "",
  }),
  status: "seen",
  unread: true,
  messages: [
    { id: "m1", fromTeam: true, text: "Settings, then Services.", createdAt: "2026-12-23T06:00:00Z" },
  ],
};

function page() {
  const ui = () => (
    <HelpProvider token="token">
      <HelpButton />
    </HelpProvider>
  );
  const view = render(ui());
  return {
    goTo: (path: string) => {
      route.path = path;
      view.rerender(ui());
    },
  };
}

const openHelp = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^Help/ }));
  });
  return screen.findByRole("dialog", { name: "Help" });
};
const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const write = (label: string, text: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: text } });
const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  route.path = "/dashboard";
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  kept = [];
  URL.createObjectURL = vi.fn(() => "blob:photo");
  URL.revokeObjectURL = vi.fn();
  api.listSupportRequests.mockImplementation(async () => ({ requests: kept, urgentPhone: PHONE }));
  api.readSupportReplies.mockImplementation(async () => {
    kept = kept.map((request) => ({ ...request, unread: false }));
    return { requests: kept, urgentPhone: PHONE };
  });
  api.sendSupportRequest.mockImplementation(async (_token: string, request: NewSupportRequest) => {
    kept = [asKept(request), ...kept];
    return kept[0];
  });
  api.saveSupportPhoto.mockResolvedValue(undefined);
});

describe("the button", () => {
  it("is not there without Help around it", () => {
    render(<HelpButton />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not ask the server before there is a sign-in", () => {
    render(
      <HelpProvider token="">
        <HelpButton />
      </HelpProvider>,
    );
    expect(api.listSupportRequests).not.toHaveBeenCalled();
  });

  it("shows there is an answer, and opens on it", async () => {
    kept = [answered];
    page();
    await screen.findByRole("button", { name: "Help, you have an answer" });
    const help = await openHelp();
    expect(await within(help).findByText("Settings, then Services.")).toBeInTheDocument();
    expect(within(help).getByText("New answer")).toBeInTheDocument();
    await waitFor(() => expect(api.readSupportReplies).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("help-unread")).toBeNull();
  });

  it("puts a new answer above everything else", async () => {
    kept = [{ ...answered, id: "r2", text: "Asked later", unread: false, messages: [] }, answered];
    page();
    await screen.findByRole("button", { name: "Help, you have an answer" });
    const help = await openHelp();
    await within(help).findByText("Settings, then Services.");
    const [first] = within(help).getAllByRole("listitem");
    expect(first).toHaveTextContent("How do I change my fee?");
  });

  it("opens the answers from the link in the email", async () => {
    kept = [answered];
    window.history.replaceState(null, "", "/dashboard?day=2#help");
    page();
    expect(await screen.findByText("Settings, then Services.")).toBeInTheDocument();
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?day=2");
  });
});

describe("asking", () => {
  it("sends what was picked and written, with the screen and device", async () => {
    page();
    await openHelp();
    pick("I have a question");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    write("What do you want to know?", "  How do I change my fee?  ");
    await press("Send");
    expect(await screen.findByText("Sent to the Axolem team")).toBeInTheDocument();
    const [, sent] = api.sendSupportRequest.mock.calls[0]!;
    expect(sent).toMatchObject({
      kind: "question",
      urgency: "normal",
      text: "How do I change my fee?",
    });
    expect(sent.screen).not.toBe("");
    expect(sent.device).toMatch(/ on /);
    expect(api.saveSupportPhoto).not.toHaveBeenCalled();
  });

  it("asks how bad a problem is before it can go", async () => {
    page();
    await openHelp();
    pick("Something is not working");
    write("What were you doing, and what happened?", "Save does nothing");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    pick("I'm stuck and patients are waiting");
    expect(screen.getByRole("link", { name: `Call us: ${PHONE}` })).toHaveAttribute(
      "href",
      "tel:+919000000000",
    );
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  it("still has the number to call when our server cannot be reached", async () => {
    window.localStorage.setItem("axolem.help.urgent-phone", PHONE);
    api.listSupportRequests.mockRejectedValue(new Error("offline"));
    page();
    await openHelp();
    pick("Something is not working");
    pick("I'm stuck and patients are waiting");
    expect(screen.getByRole("link", { name: `Call us: ${PHONE}` })).toBeInTheDocument();
  });

  it("forgets how bad it was when it is no longer a problem", async () => {
    page();
    await openHelp();
    pick("Something is not working");
    pick("I'm stuck and patients are waiting");
    pick("I have an idea");
    write("What should Axolem do, and how would it help you?", "Bigger print");
    await press("Send");
    expect(api.sendSupportRequest.mock.calls[0]![1]).toMatchObject({
      kind: "idea",
      urgency: "normal",
    });
  });

  it("takes no photo of another clinic's patients, even one added before", async () => {
    page();
    await openHelp();
    pick("Something is not working");
    write("What were you doing, and what happened?", "I see other names");
    pick("It can wait");
    fireEvent.change(screen.getByLabelText("Add a photo (optional)"), {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    });
    await screen.findByAltText("The photo you added");
    pick("I can see another clinic's patients");
    expect(screen.queryByAltText("The photo you added")).toBeNull();
    await press("Send");
    await screen.findByText("Sent to the Axolem team");
    expect(api.saveSupportPhoto).not.toHaveBeenCalled();
  });

  it("keeps what was written, and the screen it was about, when shut and moved", async () => {
    const view = page();
    await openHelp();
    pick("I have a question");
    write("What do you want to know?", "Half a question");
    const where = screen.getByText(/We also get the screen/).textContent;
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    view.goTo("/desk/today");
    await openHelp();
    expect(screen.getByLabelText("What do you want to know?")).toHaveValue("Half a question");
    expect(screen.getByText(/We also get the screen/).textContent).toBe(where);
  });

  it("keeps the words when it did not go, and sends the same one again", async () => {
    api.sendSupportRequest.mockRejectedValueOnce(new Error("offline"));
    page();
    await openHelp();
    pick("I have a question");
    write("What do you want to know?", "Hello?");
    await press("Send");
    expect(await screen.findByRole("alert")).toHaveTextContent("This did not go");
    await press("Send");
    await screen.findByText("Sent to the Axolem team");
    const [first, second] = api.sendSupportRequest.mock.calls.map(([, sent]) => sent.id);
    expect(second).toBe(first);
  });

  it("says so when only the photo failed, and sends just the photo again", async () => {
    api.saveSupportPhoto.mockRejectedValueOnce(new Error("offline"));
    page();
    await openHelp();
    pick("I have a question");
    write("What do you want to know?", "What is this?");
    const photo = () => screen.getByLabelText("Add a photo (optional)");
    fireEvent.change(photo(), { target: { files: [new File(["x"], "a.pdf", { type: "x/pdf" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be opened as a photo");
    fireEvent.change(photo(), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    await screen.findByAltText("The photo you added");
    await press("Send");
    expect(await screen.findByText(/The photo did not go/)).toBeInTheDocument();
    await press("Send the photo again");
    await waitFor(() => expect(screen.queryByText(/The photo did not go/)).toBeNull());
    expect(api.sendSupportRequest).toHaveBeenCalledTimes(1);
    expect(api.saveSupportPhoto).toHaveBeenCalledTimes(2);
  });
});

describe("my requests", () => {
  const openMine = async () => {
    await openHelp();
    await act(async () => {
      const tab = screen.getByRole("tab", { name: "My requests" });
      fireEvent.mouseDown(tab, { button: 0 });
      fireEvent.focus(tab);
    });
  };

  it("says when there is nothing, and when it could not look", async () => {
    page();
    await openMine();
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument();
  });

  it("offers to look again when it could not", async () => {
    api.listSupportRequests.mockRejectedValue(new Error("offline"));
    page();
    await openMine();
    expect(await screen.findByText("Your requests could not be loaded.")).toBeInTheDocument();
    kept = [answered];
    api.listSupportRequests.mockResolvedValue({ requests: kept, urgentPhone: null });
    await press("Try again");
    expect(await screen.findByText("How do I change my fee?")).toBeInTheDocument();
  });

  it("writes back on one that was done", async () => {
    kept = [{ ...answered, unread: false, status: "done" }];
    api.addToSupportRequest.mockImplementation(
      async (_token: string, _id: string, message: { id: string; text: string }) => ({
        ...kept[0]!,
        status: "sent",
        messages: [
          ...kept[0]!.messages,
          { ...message, fromTeam: false, createdAt: "2026-12-23T07:00:00Z" },
        ],
      }),
    );
    page();
    await openMine();
    expect(await screen.findByText("Done")).toBeInTheDocument();
    await press("Still not right? Write back");
    write("Write to the Axolem team", "It came back");
    await press("Send");
    expect(await screen.findByText("It came back")).toBeInTheDocument();
    expect(screen.getByText("Sent")).toBeInTheDocument();
  });
});
