import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  isPdfPasswordError,
  loadReportPdf,
  preloadPdfReader,
  releaseReportPdf,
} from "@/lib/cockpit/report-pdf";

const getDocument = vi.hoisted(() => vi.fn());
const workers = vi.hoisted(() => [] as { destroyed: boolean }[]);

vi.mock("pdfjs-dist/build/pdf", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument,
  PDFWorker: class {
    destroyed = false;
    constructor() {
      workers.push(this);
    }
    destroy() {
      this.destroyed = true;
    }
  },
}));

describe("loadReportPdf", () => {
  beforeEach(() => {
    getDocument.mockReset();
    getDocument.mockReturnValue({
      promise: Promise.resolve({ numPages: 1, destroy: async () => undefined }),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Uint8Array([1])))
    );
  });

  it("never lets an uploaded PDF run script (CVE-2024-4367)", async () => {
    await loadReportPdf("https://signed/a");
    expect(getDocument.mock.calls[0]![0]).toMatchObject({
      isEvalSupported: false,
    });
    expect(getDocument.mock.calls[0]![0]).not.toHaveProperty("password");
  });

  it("opens the file again when a password is given", async () => {
    await loadReportPdf("https://signed/b");
    await loadReportPdf("https://signed/b");
    expect(getDocument).toHaveBeenCalledTimes(1);
    await loadReportPdf("https://signed/b", "secret");
    expect(getDocument).toHaveBeenCalledTimes(2);
    expect(getDocument.mock.calls[1]![0]).toMatchObject({ password: "secret" });
  });

  it("uses the worker started ahead of time, and one per PDF", async () => {
    await preloadPdfReader();
    await preloadPdfReader();
    const spare = workers[workers.length - 1];
    await loadReportPdf("https://signed/c");
    expect(getDocument.mock.calls[0]![0].worker).toBe(spare);
    await loadReportPdf("https://signed/d");
    expect(getDocument.mock.calls[1]![0].worker).not.toBe(spare);
    // The PDF that was left is closed, worker and all.
    await vi.waitFor(() => expect(spare!.destroyed).toBe(true));
  });

  it("closes the open PDF only for its own link", async () => {
    await loadReportPdf("https://signed/e");
    const { worker } = getDocument.mock.calls[0]![0];
    releaseReportPdf("https://signed/other");
    await loadReportPdf("https://signed/e");
    expect(getDocument).toHaveBeenCalledTimes(1);
    releaseReportPdf("https://signed/e");
    await vi.waitFor(() => expect(worker.destroyed).toBe(true));
  });

  it("stops the worker of a PDF that never opens", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    getDocument.mockReturnValueOnce({ promise: new Promise(() => undefined) });
    void loadReportPdf("https://signed/stuck");
    await vi.waitFor(() => expect(getDocument).toHaveBeenCalled());
    const { worker } = getDocument.mock.calls[0]![0];
    releaseReportPdf("https://signed/stuck");
    vi.advanceTimersByTime(2100);
    expect(worker.destroyed).toBe(true);
    vi.useRealTimers();
  });

  it("tells a password problem from any other", () => {
    const locked = new Error("No password given");
    locked.name = "PasswordException";
    expect(isPdfPasswordError(locked)).toBe(true);
    expect(isPdfPasswordError(new Error("fetch"))).toBe(false);
  });
});
