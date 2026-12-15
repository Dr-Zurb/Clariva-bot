import { useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AttachmentViewerDialog,
  type AttachmentViewerFile,
} from "@/components/cockpit/rx/media/AttachmentViewerDialog";
import {
  createAttachmentFileStore,
  type AttachmentFileStore,
} from "@/lib/cockpit/attachment-file-store";

const mockLoadReportPdf = vi.fn();
const mockDownload = vi.fn();
const mockPrintPdf = vi.fn();
const mockPrintImage = vi.fn();

vi.mock("@/lib/cockpit/report-pdf", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cockpit/report-pdf")>()),
  loadReportPdf: (...args: unknown[]) => mockLoadReportPdf(...args),
}));
vi.mock("@/lib/cockpit/print-image", () => ({
  printImage: (...args: unknown[]) => mockPrintImage(...args),
}));
vi.mock("@/components/cockpit/rx/useRxCommitActions", () => ({
  downloadSignedPdf: (...args: unknown[]) => mockDownload(...args),
  printSignedPdf: (...args: unknown[]) => mockPrintPdf(...args),
}));

const PDF: AttachmentViewerFile = {
  id: "pdf-1",
  name: "cbc.pdf",
  fileType: "application/pdf",
};
const PHOTO: AttachmentViewerFile = {
  id: "photo-1",
  name: "lft.jpg",
  fileType: "image/jpeg",
};

const loadUrl = vi.fn();
const mockFetch = vi.fn();
const onCardKeyDown = vi.fn();
let store: AttachmentFileStore;

function Harness({
  files,
  initialId,
}: {
  files: AttachmentViewerFile[];
  initialId: string;
}) {
  const [openId, setOpenId] = useState<string | null>(initialId);
  return (
    <div onKeyDown={onCardKeyDown}>
      <AttachmentViewerDialog
        files={files}
        openId={openId}
        onOpenIdChange={setOpenId}
        store={store}
      />
    </div>
  );
}

/** One page per entry; the entry is the words on it. */
function pdf(words: string[]) {
  return {
    numPages: words.length,
    getPage: async (n: number) => ({
      rotate: 0,
      getViewport: () => ({
        width: 600,
        height: 800,
        convertToViewportPoint: (x: number, y: number) => [x, 800 - y],
      }),
      getTextContent: async () => ({
        items: words[n - 1]
          ? [
              {
                str: words[n - 1],
                transform: [10, 0, 0, 10, 50, 700],
                width: 200,
                height: 10,
                hasEOL: true,
              },
            ]
          : [],
      }),
      render: () => ({ cancel: () => undefined, promise: Promise.resolve() }),
    }),
  };
}

async function openPdf(words = ["Haemoglobin 11.3"]) {
  mockLoadReportPdf.mockResolvedValue(pdf(words));
  render(<Harness files={[PDF]} initialId="pdf-1" />);
  await screen.findAllByTestId("attachment-viewer-page");
}

async function openPhoto(files = [PHOTO]) {
  render(<Harness files={files} initialId="photo-1" />);
  fireEvent.load(await screen.findByAltText("lft.jpg"));
}

const press = (key: string, init: object = {}) =>
  fireEvent.keyDown(screen.getByLabelText("File contents"), { key, ...init });
const zoomShown = () =>
  screen.getByTestId("attachment-viewer-zoom").textContent;

beforeEach(() => {
  for (const mock of [
    mockLoadReportPdf,
    mockDownload,
    mockPrintPdf,
    mockPrintImage,
    onCardKeyDown,
    loadUrl,
    mockFetch,
  ]) {
    mock.mockReset();
  }
  loadUrl.mockImplementation(async (id: string) => `https://signed/${id}`);
  // The address in memory ends with the file's id, so tests can tell them apart.
  mockFetch.mockImplementation(async (url: string) => ({
    ok: true,
    blob: async () => ({ id: url.split("/").pop() }),
  }));
  vi.stubGlobal("fetch", mockFetch);
  URL.createObjectURL = (blob) =>
    `blob:${(blob as unknown as { id: string }).id}`;
  URL.revokeObjectURL = () => undefined;
  store = createAttachmentFileStore(loadUrl);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("AttachmentViewerDialog", () => {
  it("shows every page of a PDF and links to the original file", async () => {
    mockLoadReportPdf.mockResolvedValue(pdf(["a", "b", "c"]));
    render(<Harness files={[PDF]} initialId="pdf-1" />);

    const dialog = screen.getByRole("dialog", { name: "cbc.pdf" });
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Loading file…"
    );
    expect(
      await within(dialog).findAllByTestId("attachment-viewer-page")
    ).toHaveLength(3);
    expect(within(dialog).getByText("of 3")).toBeInTheDocument();

    const original = within(dialog).getByRole("link", {
      name: "Open original",
    });
    // The popup reads from memory; the link is still the uploaded file.
    expect(mockLoadReportPdf.mock.calls[0]![0]).toBe("blob:pdf-1");
    expect(original).toHaveAttribute("href", "https://signed/pdf-1");
    expect(original).toHaveAttribute("target", "_blank");
    // One file: nothing to step through.
    expect(
      within(dialog).queryByLabelText("Next file")
    ).not.toBeInTheDocument();
  });

  it("steps between files by button and arrow key, without reaching the card behind", async () => {
    mockLoadReportPdf.mockResolvedValue(pdf(["a"]));
    render(<Harness files={[PDF, PHOTO]} initialId="pdf-1" />);

    await screen.findByText("File 1 of 2");
    expect(screen.getByLabelText("Previous file")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Next file"));

    expect(await screen.findByAltText("lft.jpg")).toHaveAttribute(
      "src",
      "blob:photo-1"
    );
    expect(screen.getByText("File 2 of 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Next file")).toBeDisabled();

    fireEvent.keyDown(screen.getByTestId("attachment-viewer"), {
      key: "ArrowLeft",
    });
    expect(await screen.findByText("File 1 of 2")).toBeInTheDocument();
    expect(onCardKeyDown).not.toHaveBeenCalled();
  });

  it("offers another try when the file cannot be loaded", async () => {
    mockFetch.mockRejectedValueOnce(new Error("offline"));
    render(<Harness files={[PHOTO]} initialId="photo-1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load this file."
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByAltText("lft.jpg")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("renews an expired link before opening the original", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_000_000);
    render(<Harness files={[PHOTO]} initialId="photo-1" />);
    const original = await screen.findByRole("link", { name: "Open original" });

    loadUrl.mockResolvedValue("https://signed/renewed");
    now.mockReturnValue(1_000_000 + 6 * 60 * 1000);
    fireEvent.click(original);

    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        "https://signed/renewed",
        "_blank",
        "noopener,noreferrer"
      )
    );
  });

  it("closes from the Close button", async () => {
    render(<Harness files={[PHOTO]} initialId="photo-1" />);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
  });
});

describe("viewing tools", () => {
  it("zooms by button, key and Ctrl + wheel, and returns to full width", async () => {
    await openPhoto();
    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(zoomShown()).toBe("125%");
    press("+");
    expect(zoomShown()).toBe("150%");
    press("-");
    expect(zoomShown()).toBe("125%");

    const scroller = screen.getByLabelText("File contents");
    // A plain wheel scrolls; it must not zoom.
    fireEvent.wheel(scroller, { deltaY: -100 });
    expect(zoomShown()).toBe("125%");
    fireEvent.wheel(scroller, { deltaY: -100, ctrlKey: true });
    expect(zoomShown()).toBe("161%");

    fireEvent.click(screen.getByLabelText("Fit width"));
    expect(zoomShown()).toBe("100%");
    fireEvent.doubleClick(scroller);
    expect(zoomShown()).toBe("200%");
  });

  it("turns a photo and prints it the way it is shown", async () => {
    await openPhoto();
    press("r");
    expect(screen.getByAltText("lft.jpg").style.transform).toContain(
      "rotate(90deg)"
    );
    fireEvent.click(screen.getByLabelText("Print"));
    await waitFor(() =>
      expect(mockPrintImage).toHaveBeenCalledWith("blob:photo-1", 90)
    );
    // Photos have no words to search.
    expect(screen.queryByLabelText("Find in file")).not.toBeInTheDocument();
  });

  it("starts each file at full width and upright", async () => {
    await openPhoto([PHOTO, { ...PHOTO, id: "photo-2", name: "kft.jpg" }]);
    press("+");
    press("r");
    fireEvent.click(screen.getByLabelText("Next file"));
    fireEvent.load(await screen.findByAltText("kft.jpg"));
    expect(zoomShown()).toBe("100%");
    expect(screen.getByAltText("kft.jpg").style.transform).toContain(
      "rotate(0deg)"
    );
  });

  it("finds words across pages, steps through them, and Esc closes only Find", async () => {
    await openPdf(["Haemoglobin 11.3", "", "Glycated haemoglobin"]);
    press("f", { metaKey: true });
    const input = await screen.findByRole("textbox", { name: "Find in file" });
    expect(input).toHaveFocus();

    fireEvent.change(input, { target: { value: "haemoglobin" } });
    expect(await screen.findByText("1 of 2")).toBeInTheDocument();
    expect(screen.getAllByTestId("attachment-viewer-match")).toHaveLength(2);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("2 of 2")).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("1 of 2")).toBeInTheDocument();

    // Letters typed into the box are not viewing shortcuts.
    fireEvent.keyDown(input, { key: "+" });
    expect(zoomShown()).toBe("100%");
    fireEvent.change(input, { target: { value: "sodium" } });
    expect(screen.getByText("Not found")).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Escape" });
    expect(
      screen.queryByTestId("attachment-viewer-find")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("says so when a scanned PDF has no words", async () => {
    await openPdf([""]);
    fireEvent.click(screen.getByLabelText("Find in file"));
    expect(
      await screen.findByText(/picture, so it has no words/)
    ).toBeInTheDocument();
  });

  it("prints and downloads from memory, without fetching again", async () => {
    await openPdf();
    press("p", { ctrlKey: true });
    await waitFor(() =>
      expect(mockPrintPdf).toHaveBeenCalledWith("blob:pdf-1")
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Download")).toBeEnabled()
    );
    fireEvent.click(screen.getByLabelText("Download"));
    await waitFor(() =>
      expect(mockDownload).toHaveBeenCalledWith("blob:pdf-1", "cbc.pdf")
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("opens a locked PDF with its password", async () => {
    const locked = new Error("No password given");
    locked.name = "PasswordException";
    mockLoadReportPdf.mockImplementation(
      async (_url: string, password?: string) => {
        if (password !== "secret") throw locked;
        return pdf(["a"]);
      }
    );
    render(<Harness files={[PDF]} initialId="pdf-1" />);

    const field = await screen.findByLabelText("This PDF needs a password.");
    fireEvent.change(field, { target: { value: "guess" } });
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That password did not open the file."
    );

    fireEvent.change(field, { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(
      await screen.findByTestId("attachment-viewer-page")
    ).toBeInTheDocument();

    // A hidden print frame cannot ask for the password, so the doctor is told.
    fireEvent.click(screen.getByLabelText("Print"));
    expect(mockPrintPdf).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Use Open original");
  });

  it("tells the doctor when printing fails", async () => {
    mockPrintPdf.mockRejectedValue(new Error("blocked"));
    await openPdf();
    fireEvent.click(screen.getByLabelText("Print"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not print this file."
    );
  });
});

describe("opening without a wait", () => {
  it("shows a file already in memory at once, and still logs the opening", async () => {
    await store.load("photo-1");
    expect(loadUrl).toHaveBeenCalledTimes(1);

    render(<Harness files={[PHOTO]} initialId="photo-1" />);
    // Its place is held until the link arrives, so the arrows do not move.
    expect(
      screen.getByRole("button", { name: "Open original" })
    ).toBeDisabled();
    // No waiting: the photo is there on the first paint.
    expect(screen.getByAltText("lft.jpg")).toHaveAttribute(
      "src",
      "blob:photo-1"
    );
    // The link request is what the server records as a read.
    expect(loadUrl).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("link", { name: "Open original" })
    ).toBeInTheDocument();
  });

  it("fetches the next file while this one is read, and no further", async () => {
    const third = { ...PHOTO, id: "photo-3", name: "kft.jpg" };
    mockLoadReportPdf.mockResolvedValue(pdf(["a"]));
    render(<Harness files={[PDF, PHOTO, third]} initialId="pdf-1" />);
    await screen.findByTestId("attachment-viewer-page");
    await waitFor(() => expect(store.peek("photo-1")).toBe("blob:photo-1"));
    expect(store.peek("photo-3")).toBeNull();

    fireEvent.click(screen.getByLabelText("Next file"));
    expect(screen.getByAltText("lft.jpg")).toBeInTheDocument();
  });

  it("shows page 1 before the rest of a long PDF is ready", async () => {
    const long = pdf(["a", "b", "c"]);
    let finish: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      finish = resolve;
    });
    mockLoadReportPdf.mockResolvedValue({
      ...long,
      getPage: async (n: number) => {
        if (n > 1) await held;
        return long.getPage(n);
      },
    });
    render(<Harness files={[PDF]} initialId="pdf-1" />);

    // Every page has its place from the start, so nothing jumps.
    expect(await screen.findAllByTestId("attachment-viewer-page")).toHaveLength(
      3
    );
    expect(screen.getByText("of 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Zoom in")).toBeEnabled();

    fireEvent.click(screen.getByLabelText("Find in file"));
    expect(await screen.findByText("Reading…")).toBeInTheDocument();
    finish();
    await waitFor(() =>
      expect(screen.queryByText("Reading…")).not.toBeInTheDocument()
    );
  });
});
