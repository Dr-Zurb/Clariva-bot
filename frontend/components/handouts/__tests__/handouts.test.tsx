/**
 * Handout library screens: Settings, the visit, and the page behind the QR code.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { RxFormProvider, createEmptyRxFormFields } from "@/components/cockpit/rx/RxFormContext";
import { AdviceHandoutsStrip } from "@/components/cockpit/rx/plan/AdviceHandoutsStrip";
import { VisitHandoutsButton } from "@/components/cockpit/rx/plan/VisitHandoutsButton";
import { RxLockProvider } from "@/components/cockpit/rx/useRxLock";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";
import { SharedHandoutsPage } from "@/components/handouts/SharedHandoutsPage";
import { HandoutsClient } from "@/components/settings/HandoutsClient";
import { givenHandoutsPrintKey } from "@/hooks/queries/useHandoutQueries";
import type { CockpitState } from "@/lib/patient-profile/state";
import { writeGuideToPrint } from "@/lib/cockpit/rx-print-guides";
import { handoutFileProblem, handoutKindLine, titleFromFileName } from "@/lib/handouts";
import type { DoctorHandout, HandoutFolder, PrescriptionHandout } from "@/types/handout";

const api = vi.hoisted(() => ({
  fetchHandoutLibrary: vi.fn(),
  createHandout: vi.fn(),
  renameHandout: vi.fn(),
  replaceHandout: vi.fn(),
  createHandoutFolder: vi.fn(),
  renameHandoutFolder: vi.fn(),
  moveHandouts: vi.fn(),
  removeHandouts: vi.fn(),
  restoreHandouts: vi.fn(),
  fetchHandoutOpenUrl: vi.fn(),
  fetchHandoutLinkInfo: vi.fn(),
  fetchPrescriptionHandouts: vi.fn(),
  giveHandouts: vi.fn(),
  takeBackHandout: vi.fn(),
  fetchGivenHandoutOpenUrl: vi.fn(),
  fetchSharedHandouts: vi.fn(),
  sharedHandoutUrl: (code: string, id: string) => `/open/${code}/${id}`,
}));
vi.mock("@/lib/api/handouts", () => api);

const upload = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: () => ({ uploadToSignedUrl: upload }) } }),
}));

/** The address bar, as far as the Settings page uses it. */
const address = vi.hoisted(() => ({ search: "", listeners: new Set<() => void>() }));
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useRouter: () => ({
      push: (to: string) => {
        address.search = to;
        address.listeners.forEach((listener) => listener());
      },
    }),
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (listener) => {
            address.listeners.add(listener);
            return () => address.listeners.delete(listener);
          },
          () => address.search,
        ),
      ),
  };
});

/** The popup itself is tested beside the reports. Here it only says what it was given. */
vi.mock("@/components/cockpit/rx/media/AttachmentViewerBody", () => ({
  ViewerLoading: () => null,
  AttachmentViewerBody: ({ file, url }: { file: { fileType: string }; url: string }) => (
    <p>{`${file.fileType} from ${url}`}</p>
  ),
}));
vi.mock("@/lib/cockpit/report-pdf", () => ({
  preloadPdfReader: async () => undefined,
  releaseReportPdf: () => undefined,
}));

const createPrescription = vi.hoisted(() => vi.fn());
const getPrescriptionUploadUrl = vi.hoisted(() => vi.fn());
const registerPrescriptionAttachment = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  createPrescription,
  getPrescriptionUploadUrl,
  registerPrescriptionAttachment,
}));

const knee: HandoutFolder = { id: "f1", parentId: null, name: "Knee pain", removedAt: null };
const hindi: HandoutFolder = { id: "f2", parentId: "f1", name: "Hindi", removedAt: null };
const bp: DoctorHandout = {
  id: "h1",
  title: "BP care at home",
  folderId: null,
  kind: "pdf",
  linkHost: null,
  youtubeId: null,
  version: 2,
  versionAddedAt: "2026-12-13T06:00:00Z",
  useCount: 4,
  lastUsedAt: null,
  removedAt: null,
  hiddenFromPatients: false,
};
const inhaler: DoctorHandout = {
  ...bp,
  id: "h2",
  title: "Inhaler video",
  kind: "video",
  linkHost: "youtube.com",
  youtubeId: "jNQXAC9IVRw",
  version: 1,
  useCount: 0,
};
const stretches: DoctorHandout = { ...bp, id: "h3", title: "Stretches", folderId: "f2" };
const given: PrescriptionHandout = {
  handoutId: "h1",
  title: bp.title,
  kind: "pdf",
  linkHost: null,
  youtubeId: null,
  replacedSince: false,
  hiddenFromPatients: false,
};

let client: QueryClient;
const show = (ui: ReactElement) =>
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);

const fetchFile = vi.fn();
const openTab = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchFile);
  vi.stubGlobal("open", openTab);
  let made = 0;
  URL.createObjectURL = () => `blob:${(made += 1)}`;
  URL.revokeObjectURL = () => undefined;
  fetchFile.mockImplementation(async () => new Response("x"));
  api.fetchHandoutOpenUrl.mockImplementation(async (_token: string, id: string) => `/files/${id}`);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  address.search = "";
  api.fetchHandoutLibrary.mockResolvedValue({
    folders: [knee, hindi],
    handouts: [bp, inhaler, stretches],
  });
  api.fetchPrescriptionHandouts.mockResolvedValue([]);
});

const item = (name: string | RegExp) =>
  within(screen.getByRole("list", { name: "Handouts" })).getByRole("button", { name });
const findItem = async (name: string | RegExp) =>
  within(await screen.findByRole("list", { name: "Handouts" })).findByRole("button", { name });
/** A mouse click. `detail` is how a browser tells it from a screen reader's. */
const click = (element: HTMLElement, keys = {}) => fireEvent.click(element, { detail: 1, ...keys });
/** Right click, then the menu line. */
async function choose(target: HTMLElement, line: string | RegExp) {
  fireEvent.contextMenu(target);
  fireEvent.click(await screen.findByRole("menuitem", { name: line }));
}
const pdf = (name: string) => new File(["x"], name, { type: "application/pdf" });

describe("My handouts in Settings", () => {
  it("opens folders inside folders, and goes back by the path", async () => {
    show(<HandoutsClient token="t" />);
    const folder = await findItem("Knee pain, folder, 1 handout");
    click(folder);
    expect(folder).toHaveAttribute("aria-pressed", "true");
    fireEvent.doubleClick(folder);
    fireEvent.keyDown(await findItem(/^Hindi, folder/), { key: "Enter" });
    expect(await findItem("Stretches")).toBeInTheDocument();
    expect(screen.queryByText("BP care at home")).not.toBeInTheDocument();
    expect(address.search).toBe("?folder=f2");

    const path = within(screen.getByRole("navigation", { name: "Folder path" }));
    expect(path.getAllByRole("button").map((part) => part.textContent)).toEqual([
      "Handouts",
      "Knee pain",
      "Hindi",
    ]);
    fireEvent.click(path.getByRole("button", { name: "Handouts" }));
    expect(await findItem("BP care at home")).toBeInTheDocument();
  });

  it("opens a folder with one tap on a touch screen", async () => {
    show(<HandoutsClient token="t" />);
    fireEvent.click(await findItem(/^Knee pain/), { detail: 0 });
    expect(await findItem(/^Hindi/)).toBeInTheDocument();
  });

  it("finds a guide in any folder and says where it is", async () => {
    show(<HandoutsClient token="t" />);
    fireEvent.change(await screen.findByLabelText("Search all folders"), {
      target: { value: "knee stretch" },
    });
    expect(item("Stretches")).toHaveTextContent("in Knee pain › Hindi");
    expect(screen.queryByText("Inhaler video")).not.toBeInTheDocument();
  });

  it("opens a guide in the app, and steps through the folder", async () => {
    api.fetchHandoutLibrary.mockResolvedValue({
      folders: [],
      handouts: [bp, inhaler, { ...stretches, folderId: null, kind: "image" }],
    });
    show(<HandoutsClient token="t" />);
    fireEvent.doubleClick(await findItem("BP care at home"));
    const popup = within(await screen.findByRole("dialog", { name: "BP care at home" }));
    expect(await popup.findByText("application/pdf from blob:1")).toBeInTheDocument();
    // The video is on another site, so it is not one of the two.
    expect(popup.getByText("File 1 of 2")).toBeInTheDocument();
    fireEvent.click(popup.getByRole("button", { name: "Next file" }));
    expect(await popup.findByText("image/* from blob:2")).toBeInTheDocument();
    expect(openTab).not.toHaveBeenCalled();
  });

  it("gets the file again after the popup was closed, as it can be replaced", async () => {
    show(<HandoutsClient token="t" />);
    const look = async () => {
      fireEvent.doubleClick(await findItem("BP care at home"));
      await screen.findByText(/application\/pdf from/);
      fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    await look();
    await look();
    expect(fetchFile).toHaveBeenCalledTimes(2);
  });

  it("plays a YouTube video and a video file in the app", async () => {
    const clip = { ...inhaler, id: "h4", title: "Knee clip", linkHost: null, youtubeId: null };
    api.fetchHandoutLibrary.mockResolvedValue({ folders: [], handouts: [inhaler, clip] });
    show(<HandoutsClient token="t" />);
    fireEvent.doubleClick(await findItem("Inhaler video"));
    const popup = within(await screen.findByRole("dialog", { name: "Inhaler video" }));
    expect(await popup.findByTitle("Inhaler video")).toHaveAttribute(
      "src",
      expect.stringContaining("youtube-nocookie.com/embed/jNQXAC9IVRw"),
    );
    expect(popup.getByRole("link", { name: "Open in YouTube" })).toHaveAttribute(
      "href",
      "/files/h2",
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.doubleClick(item("Knee clip"));
    const second = within(await screen.findByRole("dialog", { name: "Knee clip" }));
    expect(await second.findByTitle("Knee clip")).toHaveAttribute("src", "/files/h4");
    expect(openTab).not.toHaveBeenCalled();
  });

  it("opens a video of another site in a new tab", async () => {
    const tab = { opener: {}, location: { replace: vi.fn() } };
    openTab.mockReturnValue(tab);
    const reel = { ...inhaler, linkHost: "instagram.com", youtubeId: null };
    api.fetchHandoutLibrary.mockResolvedValue({ folders: [], handouts: [reel] });
    show(<HandoutsClient token="t" />);
    fireEvent.doubleClick(await findItem("Inhaler video"));
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("/files/h2"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("selects everything on show, and clears it again", async () => {
    show(<HandoutsClient token="t" />);
    click(await findItem("Inhaler video"));
    const all = screen.getByRole("checkbox", { name: "Select all" });
    expect(all).toHaveAttribute("aria-checked", "mixed");
    fireEvent.click(all);
    expect(all).toBeChecked();
    expect(screen.getByText("3 selected")).toBeInTheDocument();
    fireEvent.click(all);
    expect(all).not.toBeChecked();
    expect(screen.queryByText(/selected$/)).not.toBeInTheDocument();
  });

  it("makes a folder where the doctor is", async () => {
    address.search = "?folder=f1";
    api.createHandoutFolder.mockRejectedValueOnce(new Error("There is already a folder here"));
    show(<HandoutsClient token="t" />);
    await findItem(/^Hindi/);
    fireEvent.keyDown(screen.getByRole("button", { name: "New" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "New folder" }));
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: " Punjabi " } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already a folder");
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.createHandoutFolder).toHaveBeenLastCalledWith("t", "Punjabi", "f1");
  });

  it("renames, and replaces with a newer file", async () => {
    show(<HandoutsClient token="t" />);
    await choose(await findItem("BP care at home"), "Rename…");
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "BP guide" } });
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(api.renameHandout).toHaveBeenCalledWith("t", "h1", "BP guide"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await choose(item("BP care at home"), "Replace…");
    expect(
      await screen.findByText(/Patients who already have this guide will see the new one/),
    ).toBeInTheDocument();
    const file = pdf("new.pdf");
    fireEvent.change(screen.getByLabelText("New file"), { target: { files: [file] } });
    fireEvent.click(
      within(screen.getByRole("dialog")).getAllByRole("button", { name: "Replace" })[0]!,
    );
    await waitFor(() =>
      expect(api.replaceHandout).toHaveBeenCalledWith("t", "h1", { type: "file", file }),
    );
  });

  it("moves several things together, but not a folder into itself", async () => {
    show(<HandoutsClient token="t" />);
    click(await findItem(/^Knee pain/));
    click(item("Inhaler video"), { shiftKey: true });
    expect(screen.getByText("3 selected")).toBeInTheDocument();
    click(item("BP care at home"), { metaKey: true });
    fireEvent.click(screen.getByRole("button", { name: "Move" }));
    const choices = await screen.findByRole("radiogroup", { name: "Folder" });
    expect(within(choices).getAllByRole("radio")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    click(item("Inhaler video"));
    fireEvent.click(screen.getByRole("button", { name: "Move" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Hindi" }));
    fireEvent.click(screen.getByRole("button", { name: "Move here" }));
    await waitFor(() =>
      expect(api.moveHandouts).toHaveBeenCalledWith(
        "t",
        { handoutIds: ["h2"], folderIds: [] },
        "f2",
      ),
    );
  });

  it("moves a guide that is dragged onto a folder", async () => {
    show(<HandoutsClient token="t" />);
    const dataTransfer = { setData: vi.fn(), types: ["text/plain"] };
    const dragged = (await findItem("BP care at home")).closest("li")!;
    const target = item(/^Knee pain/).closest("li")!;
    fireEvent.dragStart(dragged, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    await waitFor(() =>
      expect(api.moveHandouts).toHaveBeenCalledWith(
        "t",
        { handoutIds: ["h1"], folderIds: [] },
        "f1",
      ),
    );
  });

  it("puts things in the trash, and hides them from patients only when asked", async () => {
    show(<HandoutsClient token="t" />);
    const throwAway = async () => {
      fireEvent.keyDown(await findItem(/^Knee pain/), { key: "Delete" });
      return within(await screen.findByRole("dialog"));
    };
    const chosen = { handoutIds: [], folderIds: ["f1"] };
    const first = await throwAway();
    expect(first.getByText(/1 handout inside will go too/)).toBeInTheDocument();
    fireEvent.click(first.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(api.removeHandouts).toHaveBeenLastCalledWith("t", chosen, false));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const second = await throwAway();
    fireEvent.click(second.getByRole("checkbox"));
    fireEvent.click(second.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(api.removeHandouts).toHaveBeenLastCalledWith("t", chosen, true));
  });

  it("keeps the trash apart, with a way back", async () => {
    const removedAt = "2026-12-13T06:00:00Z";
    api.fetchHandoutLibrary.mockResolvedValue({
      folders: [{ ...knee, removedAt }],
      handouts: [{ ...stretches, folderId: "f1", removedAt }],
    });
    show(<HandoutsClient token="t" />);
    expect(await screen.findByText("No handouts yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Trash" }));
    const trash = within(screen.getByRole("list", { name: "Trash" }));
    expect(trash.getAllByRole("listitem")).toHaveLength(1);
    expect(trash.getByText(/1 handout · Moved here 13 Dec 2026/)).toBeInTheDocument();
    fireEvent.click(trash.getByRole("button", { name: "Put back" }));
    await waitFor(() =>
      expect(api.restoreHandouts).toHaveBeenCalledWith("t", { handoutIds: [], folderIds: ["f1"] }),
    );
  });

  const openLinkForm = async () => {
    show(<HandoutsClient token="t" />);
    await findItem("BP care at home");
    fireEvent.keyDown(screen.getByRole("button", { name: "New" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Add a link" }));
    return screen.findByLabelText("Link");
  };
  const youtube = { linkHost: "youtu.be", youtubeId: "jNQXAC9IVRw", title: null, problem: null };

  it("fills in the name of a YouTube video, but never over a typed one", async () => {
    api.fetchHandoutLinkInfo.mockResolvedValue({ ...youtube, title: "How to use an inhaler" });
    const link = await openLinkForm();
    fireEvent.change(link, { target: { value: "https://youtu.be/jNQXAC9IVRw" } });
    const name = screen.getByLabelText("Name");
    await waitFor(() => expect(name).toHaveValue("How to use an inhaler"));
    expect(api.fetchHandoutLinkInfo).toHaveBeenCalledWith("t", "https://youtu.be/jNQXAC9IVRw");

    fireEvent.change(name, { target: { value: "Inhaler, Hindi" } });
    fireEvent.change(link, { target: { value: "https://youtu.be/jNQXAC9IVRx" } });
    await waitFor(() => expect(api.fetchHandoutLinkInfo).toHaveBeenCalledTimes(2));
    expect(name).toHaveValue("Inhaler, Hindi");
  });

  it("says when patients could not watch the video", async () => {
    api.fetchHandoutLinkInfo.mockResolvedValue({ ...youtube, problem: "private" });
    const link = await openLinkForm();
    fireEvent.change(link, { target: { value: "https://youtu.be/jNQXAC9IVRw" } });
    expect(await screen.findByText(/change it to Unlisted/)).toBeInTheDocument();
  });

  it("adds a link to another site with a typed name", async () => {
    api.createHandout.mockResolvedValue(inhaler);
    fireEvent.change(await openLinkForm(), {
      target: { value: "https://instagram.com/reel/a" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Give the link a name.");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " Inhaler " } });
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.createHandout).toHaveBeenCalledWith(
      "t",
      { title: "Inhaler", folderId: null },
      { type: "link", url: "https://instagram.com/reel/a" },
    );
    expect(api.fetchHandoutLinkInfo).not.toHaveBeenCalled();
  });

  it("asks before it replaces a file with the same name", async () => {
    api.createHandout.mockResolvedValue(bp);
    show(<HandoutsClient token="t" />);
    await findItem("BP care at home");
    const add = () =>
      fireEvent.change(screen.getByLabelText("Files from this computer"), {
        target: { files: [pdf("BP_care_at_home.pdf"), pdf("Diet.pdf")] },
      });
    add();
    fireEvent.click(await screen.findByRole("button", { name: "Keep both" }));
    expect(await screen.findByText("2 files added.")).toBeInTheDocument();
    expect(api.createHandout.mock.calls.map(([, place]) => place.title).sort()).toEqual([
      "BP care at home (2)",
      "Diet",
    ]);

    api.replaceHandout.mockResolvedValue(bp);
    add();
    fireEvent.click(await screen.findByRole("button", { name: "Replace" }));
    await waitFor(() =>
      expect(api.replaceHandout).toHaveBeenCalledWith("t", "h1", expect.anything()),
    );
  });
});

interface VisitProps {
  rxId: string | null;
  disabled?: boolean;
  loading?: boolean;
  cockpitState?: CockpitState;
  children?: ReactNode;
}

function Visit({ rxId, disabled, loading = false, cockpitState = "live", children }: VisitProps) {
  const [prescription, setPrescription] = useState(rxId ? { id: rxId } : null);
  const [attachments, setAttachments] = useState([]);
  const [idRef] = useState({ current: rxId });
  const shell = {
    prescription,
    setPrescription,
    prescriptionIdRef: idRef,
    attachments,
    setAttachments,
    entryMode: "structured",
    loading,
  } as unknown as RxFormProviderSetup;
  return (
    <RxFormProvider
      initialFields={createEmptyRxFormFields()}
      token="t"
      appointmentId="apt-1"
      patientId="pat-1"
    >
      <PrescriptionFormShellProvider value={shell}>
        <RxLockProvider cockpitState={cockpitState} noteClosed={false}>
          {children ?? <AdviceHandoutsStrip disabled={disabled} />}
        </RxLockProvider>
      </PrescriptionFormShellProvider>
    </RxFormProvider>
  );
}

describe("Add handout in a visit", () => {
  const openWindow = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add handout" }));
    return within(await screen.findByRole("dialog"));
  };

  it("makes the draft first, then gives the guide", async () => {
    createPrescription.mockResolvedValue({ data: { prescription: { id: "rx-new" } } });
    api.giveHandouts.mockImplementation(async () => {
      api.fetchPrescriptionHandouts.mockResolvedValue([given]);
    });
    show(<Visit rxId={null} />);
    expect(api.fetchPrescriptionHandouts).not.toHaveBeenCalled();
    const dialog = await openWindow();
    fireEvent.click(await dialog.findByRole("button", { name: "Give BP care at home" }));
    expect(
      await dialog.findByRole("button", { name: "Remove BP care at home from this visit" }),
    ).toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Give BP care at home" })).not.toBeInTheDocument();
    expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-new", ["h1"]);
  });

  it("gives several guides together, and not more than fit", async () => {
    api.fetchPrescriptionHandouts.mockResolvedValue(
      Array.from({ length: 7 }, (_, n) => ({ ...given, handoutId: `g${n}`, title: `G${n}` })),
    );
    show(<Visit rxId="rx-1" />);
    await screen.findByText("G6");
    const dialog = await openWindow();
    fireEvent.click(await dialog.findByRole("checkbox", { name: "Select BP care at home" }));
    fireEvent.click(dialog.getByRole("checkbox", { name: "Select Inhaler video" }));
    expect(dialog.getByRole("button", { name: "Give 2" })).toBeDisabled();
    expect(dialog.getByText("This visit has room for 1 more.")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("checkbox", { name: "Select Inhaler video" }));
    fireEvent.click(dialog.getByRole("button", { name: "Give 1" }));
    await waitFor(() => expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-1", ["h1"]));
  });

  it("offers what was given before at the top", async () => {
    api.fetchHandoutLibrary.mockResolvedValue({
      folders: [knee, hindi],
      handouts: [bp, { ...stretches, lastUsedAt: "2026-12-12T06:00:00Z" }],
    });
    show(<Visit rxId="rx-1" />);
    const dialog = await openWindow();
    const often = within(await dialog.findByRole("region", { name: "Recent and often given" }));
    fireEvent.click(often.getByRole("button", { name: "Give Stretches" }));
    await waitFor(() => expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-1", ["h3"]));
  });

  it("opens a guide over the window, and Escape goes back to the window", async () => {
    show(<Visit rxId="rx-1" />);
    const dialog = await openWindow();
    fireEvent.doubleClick(await dialog.findByRole("button", { name: "BP care at home" }));
    const popup = await screen.findByRole("dialog", { name: "BP care at home" });
    expect(await within(popup).findByText(/application\/pdf from/)).toBeInTheDocument();
    fireEvent.keyDown(popup, { key: "Escape" });
    await waitFor(() => expect(popup).not.toBeInTheDocument());
    expect(screen.getByRole("dialog", { name: "Handouts" })).toBeInTheDocument();
  });

  const openNewTab = async () => {
    const dialog = await openWindow();
    fireEvent.mouseDown(dialog.getByRole("tab", { name: "Add new" }), { button: 0 });
    await dialog.findByText("Drop files here");
    return dialog;
  };

  it("keeps a file from the computer for this patient only", async () => {
    getPrescriptionUploadUrl.mockResolvedValue({ data: { path: "p/advice/a", token: "up" } });
    upload.mockResolvedValue({ error: null });
    registerPrescriptionAttachment.mockResolvedValue({
      data: { attachment: { id: "a1", file_path: "p/advice/a", file_type: "application/pdf" } },
    });
    show(<Visit rxId="rx-1" />);
    const dialog = await openNewTab();
    expect(dialog.getByRole("radio", { name: /Only for this patient/ })).toBeChecked();
    fireEvent.change(dialog.getByLabelText("Files from this computer"), {
      target: { files: [pdf("plan.pdf"), new File(["x"], "a.mp4", { type: "video/mp4" })] },
    });
    expect(await dialog.findByText("1 file added for this patient.")).toBeInTheDocument();
    expect(dialog.getByText("1 file for this patient only")).toBeInTheDocument();
    expect(dialog.getByRole("alert")).toHaveTextContent(
      "a.mp4 A video can only go in your library.",
    );
    expect(getPrescriptionUploadUrl).toHaveBeenCalledWith(
      "t",
      "rx-1",
      expect.objectContaining({ category: "advice" }),
    );
    expect(api.createHandout).not.toHaveBeenCalled();
  });

  it("saves a file to the library and gives it, when asked", async () => {
    api.createHandout.mockResolvedValue({ ...bp, id: "new" });
    show(<Visit rxId="rx-1" />);
    const dialog = await openNewTab();
    fireEvent.click(dialog.getByRole("radio", { name: /Save to my library/ }));
    expect(dialog.getByText(/Do not add one with a patient's name/)).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("Files from this computer"), {
      target: { files: [pdf("plan.pdf")] },
    });
    expect(await dialog.findByText("Saved and given.")).toBeInTheDocument();
    expect(api.createHandout).toHaveBeenCalledWith(
      "t",
      { title: "plan", folderId: null },
      expect.objectContaining({ type: "file" }),
    );
    expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-1", ["new"]);
    expect(getPrescriptionUploadUrl).not.toHaveBeenCalled();
  });

  it("saves a pasted link to the library and gives it", async () => {
    api.fetchHandoutLinkInfo.mockResolvedValue({
      linkHost: "youtu.be",
      youtubeId: "jNQXAC9IVRw",
      title: "Inhaler",
      problem: null,
    });
    api.createHandout.mockResolvedValue({ ...inhaler, id: "new" });
    show(<Visit rxId="rx-1" />);
    const dialog = await openNewTab();
    expect(dialog.queryByLabelText("Name")).not.toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("Link"), {
      target: { value: " https://youtu.be/jNQXAC9IVRw " },
    });
    await waitFor(() => expect(dialog.getByLabelText("Name")).toHaveValue("Inhaler"));
    fireEvent.click(dialog.getByRole("button", { name: "Save and give" }));
    expect(await dialog.findByText("Saved and given.")).toBeInTheDocument();
    expect(api.createHandout).toHaveBeenCalledWith(
      "t",
      { title: "Inhaler", folderId: null },
      { type: "link", url: "https://youtu.be/jNQXAC9IVRw" },
    );
    expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-1", ["new"]);
    expect(dialog.getByLabelText("Link")).toHaveValue("");
  });

  it("takes a guide back, and shows why when it cannot", async () => {
    api.fetchPrescriptionHandouts.mockResolvedValue([given]);
    api.takeBackHandout.mockRejectedValueOnce(new Error("This prescription cannot be edited"));
    show(<Visit rxId="rx-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove BP care at home" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("cannot be edited");

    api.fetchPrescriptionHandouts.mockResolvedValue([]);
    fireEvent.click(screen.getByRole("button", { name: "Remove BP care at home" }));
    await waitFor(() => expect(screen.queryByText("BP care at home")).not.toBeInTheDocument());
  });

  it("opens a given guide in the app, as it was when it was given", async () => {
    api.fetchPrescriptionHandouts.mockResolvedValue([given]);
    api.fetchGivenHandoutOpenUrl.mockResolvedValue("/files/as-given");
    show(<Visit rxId="rx-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Open BP care at home" }));
    expect(await screen.findByText(/application\/pdf from/)).toBeInTheDocument();
    expect(fetchFile).toHaveBeenCalledWith("/files/as-given", expect.anything());
    expect(api.fetchGivenHandoutOpenUrl).toHaveBeenCalledWith("t", "rx-1", "h1");
    expect(openTab).not.toHaveBeenCalled();
  });

  it("is read only on a finished visit, and says when the file was replaced since", async () => {
    api.fetchPrescriptionHandouts.mockResolvedValue([{ ...given, replacedSince: true }]);
    show(<Visit rxId="rx-1" disabled />);
    expect(await screen.findByText(/Patients see the new file/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add handout" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove/ })).not.toBeInTheDocument();
  });

  it("makes an earlier print file out of date when the guides change", () => {
    const before = givenHandoutsPrintKey(client, "rx-1");
    client.setQueryData(["handouts", "given", "rx-1"], [given]);
    expect(givenHandoutsPrintKey(client, "rx-1")).not.toBe(before);
    expect(givenHandoutsPrintKey(client, "rx-2")).toBe(before);

    const notPrinted = givenHandoutsPrintKey(client, "rx-1");
    writeGuideToPrint("h1", true);
    expect(givenHandoutsPrintKey(client, "rx-1")).not.toBe(notPrinted);
    writeGuideToPrint("h1", false);
    expect(givenHandoutsPrintKey(client, "rx-1")).toBe(notPrinted);
  });
});

describe("quick adding in the Advice card", () => {
  const box = () => screen.getByRole("combobox", { name: "Search your handouts" });
  const strip = () => screen.getByTestId("advice-handouts-strip");
  const rows = () => screen.queryAllByRole("option").map((row) => row.textContent);
  /** The rows come once the library is in. */
  const type = async (text: string) => {
    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: text } });
    await waitFor(() => expect(rows()).not.toEqual(["Loading your library…"]));
  };
  const enter = () => fireEvent.keyDown(box(), { key: "Enter" });
  const drop = (files: File[], target: HTMLElement = strip()) =>
    fireEvent.drop(target, { dataTransfer: { types: ["Files"], files } });

  function fileUploads() {
    getPrescriptionUploadUrl.mockResolvedValue({ data: { path: "p/advice/a", token: "up" } });
    upload.mockResolvedValue({ error: null });
    let made = 0;
    registerPrescriptionAttachment.mockImplementation(async () => ({
      data: {
        attachment: {
          id: `a${(made += 1)}`,
          file_path: "p/advice/a.pdf",
          file_type: "application/pdf",
        },
      },
    }));
  }

  it("offers guides on a click, and says where each one is", async () => {
    show(<Visit rxId="rx-1" />);
    await waitFor(() => expect(api.fetchHandoutLibrary).toHaveBeenCalled());
    fireEvent.focus(box());
    await waitFor(() =>
      expect(rows()).toEqual([
        "BP care at homePDF",
        "Inhaler videoVideo on YouTube",
        "Stretches · Knee pain › HindiPDF",
      ]),
    );
  });

  it("gives the first match on Enter, shows it at once, and stays ready for the next", async () => {
    let saved: () => void = () => undefined;
    api.giveHandouts.mockImplementation(
      () =>
        new Promise<void>((done) => {
          saved = done;
        }),
    );
    show(<Visit rxId="rx-1" />);
    await type("knee");
    enter();
    expect(screen.getByTestId("advice-handouts-adding")).toHaveTextContent("Stretches");
    expect(box()).toHaveValue("");
    await waitFor(() => expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-1", ["h3"]));

    // The second one waits for the first.
    await type("bp");
    enter();
    expect(screen.getAllByTestId("advice-handouts-adding")).toHaveLength(2);
    expect(api.giveHandouts).toHaveBeenCalledTimes(1);

    const stretchesGiven = { ...given, handoutId: "h3", title: "Stretches" };
    api.fetchPrescriptionHandouts.mockResolvedValue([stretchesGiven]);
    saved();
    await waitFor(() => expect(api.giveHandouts).toHaveBeenLastCalledWith("t", "rx-1", ["h1"]));
    expect(await screen.findByRole("button", { name: "Open Stretches" })).toBeInTheDocument();
    api.fetchPrescriptionHandouts.mockResolvedValue([stretchesGiven, given]);
    saved();
    expect(await screen.findByRole("button", { name: "Open BP care at home" })).toBeInTheDocument();
    expect(screen.queryByTestId("advice-handouts-adding")).not.toBeInTheDocument();
  });

  it("says why nothing is offered, and never adds the typed words", async () => {
    api.fetchPrescriptionHandouts.mockResolvedValue([given]);
    show(<Visit rxId="rx-1" />);
    await screen.findByRole("button", { name: "Open BP care at home" });
    await type("bp care");
    expect(rows()).toEqual(["Already given at this visit."]);
    await type("asthma");
    expect(rows()).toEqual(["Nothing in your library matches “asthma”."]);
    enter();
    fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });
    expect(box()).toHaveValue("asthma");
    expect(api.giveHandouts).not.toHaveBeenCalled();
  });

  it("takes the guide away again and shows why when it could not be saved", async () => {
    api.giveHandouts.mockRejectedValue(new Error("This prescription cannot be edited"));
    show(<Visit rxId="rx-1" />);
    await type("bp");
    enter();
    expect(await screen.findByRole("alert")).toHaveTextContent("cannot be edited");
    expect(screen.queryByTestId("advice-handouts-adding")).not.toBeInTheDocument();
  });

  it("stops when the visit is full", async () => {
    api.fetchPrescriptionHandouts.mockResolvedValue(
      Array.from({ length: 8 }, (_, n) => ({ ...given, handoutId: `g${n}`, title: `G${n}` })),
    );
    show(<Visit rxId="rx-1" />);
    await screen.findByText("G7");
    expect(box()).toBeDisabled();
    expect(box()).toHaveAttribute("placeholder", "This visit has the most guides it can hold");
  });

  it("keeps a dropped file for this patient only, on the same draft as a guide", async () => {
    fileUploads();
    let make: (value: unknown) => void = () => undefined;
    createPrescription.mockImplementation(
      () =>
        new Promise((done) => {
          make = done;
        }),
    );
    show(<Visit rxId={null} />);
    await type("bp");
    enter();
    drop([pdf("plan.pdf"), pdf("diet.pdf")]);
    expect(screen.getAllByTestId("advice-handouts-pending")).toHaveLength(2);
    await waitFor(() => expect(createPrescription).toHaveBeenCalled());
    make({ data: { prescription: { id: "rx-new" } } });
    expect(await screen.findAllByTestId("advice-handouts-item")).toHaveLength(2);
    expect(createPrescription).toHaveBeenCalledTimes(1);
    expect(getPrescriptionUploadUrl).toHaveBeenCalledWith(
      "t",
      "rx-new",
      expect.objectContaining({ category: "advice" }),
    );
    expect(api.giveHandouts).toHaveBeenCalledWith("t", "rx-new", ["h1"]);
    expect(api.createHandout).not.toHaveBeenCalled();
  });

  it("says which files it cannot take", async () => {
    fileUploads();
    show(<Visit rxId="rx-1" />);
    drop([new File(["x"], "a.mp4", { type: "video/mp4" })]);
    expect(await screen.findByRole("alert")).toHaveTextContent("For a video, use Add handout.");
    drop(Array.from({ length: 10 }, (_, n) => pdf(`${n}.pdf`)));
    expect(await screen.findAllByTestId("advice-handouts-item")).toHaveLength(8);
    expect(screen.getByRole("alert")).toHaveTextContent("Only 8 files fit here. 2 not added.");
  });

  it("leaves a file dropped on the window to the window", async () => {
    show(<Visit rxId="rx-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Add handout" }));
    drop([pdf("plan.pdf")], await screen.findByRole("dialog"));
    expect(screen.queryByTestId("advice-handouts-pending")).not.toBeInTheDocument();
    expect(getPrescriptionUploadUrl).not.toHaveBeenCalled();
  });

  it("has no search and takes no files on a finished visit", async () => {
    show(<Visit rxId="rx-1" disabled />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByTestId("advice-handouts-add")).not.toBeInTheDocument();
    drop([pdf("plan.pdf")]);
    expect(getPrescriptionUploadUrl).not.toHaveBeenCalled();
  });
});

describe("the Handouts button in the top bar", () => {
  const button = () => screen.queryByRole("button", { name: "Handouts" });

  it("opens the same window", async () => {
    show(
      <Visit rxId="rx-1">
        <VisitHandoutsButton />
      </Visit>,
    );
    fireEvent.click(button()!);
    expect(await screen.findByRole("tab", { name: "My library" })).toBeInTheDocument();
  });

  it("waits for the saved visit, and is off on a cancelled one", () => {
    const { unmount } = show(
      <Visit rxId={null} loading>
        <VisitHandoutsButton />
      </Visit>,
    );
    expect(button()).toBeDisabled();
    unmount();
    show(
      <Visit rxId={null} cockpitState="terminal">
        <VisitHandoutsButton />
      </Visit>,
    );
    expect(button()).toBeDisabled();
  });

  it("is not there outside a visit", () => {
    show(<VisitHandoutsButton />);
    expect(button()).not.toBeInTheDocument();
  });
});

describe("the page behind the QR code", () => {
  it("shows the clinic and opens each guide", async () => {
    api.fetchSharedHandouts.mockResolvedValue({
      clinicName: "Test Clinic",
      expiresAt: "2027-12-13T06:00:00Z",
      handouts: [
        { ...given, id: "h1", updatedAt: "2026-12-13T06:00:00Z", linkUrl: null },
        {
          ...inhaler,
          updatedAt: "2026-12-01T06:00:00Z",
          linkHost: "instagram.com",
          youtubeId: null,
          linkUrl: "https://instagram.com/reel/a",
        },
      ],
    });
    render(<SharedHandoutsPage code="code1" />);
    expect(await screen.findByText("Test Clinic")).toBeInTheDocument();
    const [file, video] = screen.getAllByRole("link");
    expect(file).toHaveAttribute("href", "/open/code1/h1");
    expect(file).toHaveTextContent("Updated 13 Dec 2026");
    expect(video).toHaveAttribute("href", "https://instagram.com/reel/a");
    expect(video).toHaveTextContent("Video on Instagram");
    expect(video).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
  });

  it("plays a video on the page, and contacts YouTube only after a tap", async () => {
    const updatedAt = "2026-12-13T06:00:00Z";
    api.fetchSharedHandouts.mockResolvedValue({
      clinicName: null,
      expiresAt: "2027-12-13T06:00:00Z",
      handouts: [
        { ...inhaler, updatedAt, linkUrl: "https://youtu.be/jNQXAC9IVRw" },
        { ...inhaler, id: "h9", title: "Knee", updatedAt, linkHost: null, youtubeId: null, linkUrl: null },
      ],
    });
    const { container } = render(<SharedHandoutsPage code="code1" />);
    const tube = await screen.findByRole("button", { name: /Inhaler video/ });
    expect(container.innerHTML).not.toContain("youtu");
    fireEvent.click(tube);
    const frame = screen.getByTitle("Inhaler video");
    expect(frame).toHaveAttribute(
      "src",
      expect.stringMatching(/^https:\/\/www\.youtube-nocookie\.com\/embed\/jNQXAC9IVRw\?/),
    );
    // The page itself sends no referrer, and without one YouTube does not play.
    expect(frame).toHaveAttribute("referrerpolicy", "strict-origin");
    fireEvent.click(tube);
    expect(screen.queryByTitle("Inhaler video")).not.toBeInTheDocument();

    // One at a time, so they never talk over each other.
    fireEvent.click(tube);
    fireEvent.click(screen.getByRole("button", { name: /Knee/ }));
    expect(screen.queryByTitle("Inhaler video")).not.toBeInTheDocument();
    const file = screen.getByTitle("Knee");
    expect(file).toHaveAttribute("src", "/open/code1/h9");
    fireEvent.error(file);
    expect(screen.getByRole("link", { name: "Open the video" })).toBeInTheDocument();
  });

  it.each([
    [410, "This link has expired"],
    [404, "This link does not work"],
    [500, "The guides could not be loaded"],
  ])("explains a %s answer", async (status, title) => {
    api.fetchSharedHandouts.mockRejectedValue(Object.assign(new Error("x"), { status }));
    render(<SharedHandoutsPage code="code1" />);
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
  });
});

describe("handout helpers", () => {
  it("makes a title from a file name", () => {
    expect(titleFromFileName("Knee_Exercises-Hindi.v2.pdf")).toBe("Knee Exercises Hindi.v2");
    expect(titleFromFileName("Rest 3-5 days.pdf")).toBe("Rest 3-5 days");
  });

  it("takes larger videos than other files, and no other kinds", () => {
    const file = (type: string, megabytes: number) => {
      const made = new File(["x"], "a", { type });
      Object.defineProperty(made, "size", { value: megabytes * 1024 * 1024 });
      return made;
    };
    expect(handoutFileProblem(file("application/pdf", 10))).toBeNull();
    expect(handoutFileProblem(file("application/pdf", 11))).toMatch(/10 MB/);
    expect(handoutFileProblem(file("video/quicktime", 50))).toBeNull();
    expect(handoutFileProblem(file("video/mp4", 51))).toMatch(/50 MB.*YouTube/);
    expect(handoutFileProblem(file("video/webm", 1))).toMatch(/MP4/);
  });

  it("names the site of a link", () => {
    const video = (linkHost: string | null) => handoutKindLine({ kind: "video", linkHost });
    expect(video("youtu.be")).toBe("Video on YouTube");
    expect(video("m.youtube.com")).toBe("Video on YouTube");
    expect(video("instagram.com")).toBe("Video on Instagram");
    expect(handoutKindLine({ kind: "link", linkHost: "who.int" })).toBe("Link on who.int");
    expect(video(null)).toBe("Video");
  });
});
