import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SharedPrescriptionPage } from "@/components/ehr/SharedPrescriptionPage";

const getPublicPrescription = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ getPublicPrescription }));

const pdf = vi.hoisted(() => ({ loadReportPdf: vi.fn(), releaseReportPdf: vi.fn() }));
vi.mock("@/lib/cockpit/report-pdf", () => pdf);

const PDF_URL = "https://files.test/rx.pdf?token=abc";

function answer(files: unknown[] = []) {
  return { data: { signed_pdf_url: PDF_URL, advice_handouts: files } };
}

function pdfWithPages(count: number) {
  return {
    numPages: count,
    getPage: async (n: number) => ({
      rotate: 0,
      getViewport: () => ({ width: 595, height: 842 }),
      getTextContent: async () => ({ items: [{ str: `Text of page ${n}` }] }),
      render: () => ({ cancel: () => undefined, promise: Promise.resolve() }),
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  getPublicPrescription.mockResolvedValue(answer());
  pdf.loadReportPdf.mockResolvedValue(pdfWithPages(2));
});

describe("the page behind the prescription button", () => {
  it("shows every page of the PDF, readable by a screen reader, with a way to save it", async () => {
    render(<SharedPrescriptionPage id="rx-1" token="t-1" />);

    expect(await screen.findByText("Text of page 2")).toBeInTheDocument();
    expect(screen.getAllByTestId("attachment-viewer-page")).toHaveLength(2);
    expect(getPublicPrescription).toHaveBeenCalledWith("rx-1", "t-1");
    expect(pdf.loadReportPdf).toHaveBeenCalledWith(PDF_URL);
    expect(screen.getByRole("link", { name: "Save PDF" })).toHaveAttribute(
      "href",
      `${PDF_URL}&download=prescription.pdf`,
    );
    expect(screen.queryByText("Files from your doctor")).not.toBeInTheDocument();
  });

  it("lists the files given at the visit", async () => {
    getPublicPrescription.mockResolvedValue(
      answer([
        { id: "h1", file_type: "video/mp4", label: "Knee exercises", download_url: "https://files.test/v" },
      ]),
    );
    render(<SharedPrescriptionPage id="rx-1" token="t-1" />);

    expect(await screen.findByRole("link", { name: "Knee exercises" })).toHaveAttribute(
      "href",
      "https://files.test/v",
    );
  });

  it.each([
    [410, "This link has expired"],
    [401, "This link does not work"],
  ])("says what is wrong when the server answers %i", async (status, title) => {
    getPublicPrescription.mockRejectedValue(Object.assign(new Error("no"), { status }));
    render(<SharedPrescriptionPage id="rx-1" token="t-1" />);

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers the PDF and another try when the browser cannot draw it", async () => {
    pdf.loadReportPdf.mockRejectedValueOnce(new Error("old browser"));
    render(<SharedPrescriptionPage id="rx-1" token="t-1" />);

    expect(await screen.findByRole("link", { name: "Open the PDF" })).toHaveAttribute("href", PDF_URL);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Text of page 1")).toBeInTheDocument();
  });

  it("lets go of the PDF when the page closes", async () => {
    const { unmount } = render(<SharedPrescriptionPage id="rx-1" token="t-1" />);
    await screen.findByText("Text of page 1");
    unmount();
    expect(pdf.releaseReportPdf).toHaveBeenCalledWith(PDF_URL);
  });
});
