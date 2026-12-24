"use client";

/**
 * What a patient sees from the button in the prescription message: the same A4
 * pages as the PDF, drawn on the page. The token in the address is the only key.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Download } from "lucide-react";
import { ViewerPdfPage } from "@/components/cockpit/rx/media/AttachmentViewerPage";
import { HandoutIcon } from "@/components/handouts/HandoutIcon";
import { getPublicPrescription, type PublicPrescriptionData } from "@/lib/api";
import { loadReportPdf, releaseReportPdf, type PdfPage } from "@/lib/cockpit/report-pdf";
import type { HandoutKind } from "@/types/handout";

interface Sheet {
  page: PdfPage;
  ratio: number;
  /** For screen readers, because the page itself is a picture. */
  text: string;
}

type State =
  | { phase: "loading" }
  | {
      phase: "ready";
      sheets: Sheet[];
      pdfUrl: string;
      files: NonNullable<PublicPrescriptionData["advice_handouts"]>;
    }
  | { phase: "expired" | "unknown" }
  /** `pdfUrl` when the prescription is there but this browser could not draw it. */
  | { phase: "error"; pdfUrl: string | null };

const MESSAGES = {
  expired: {
    title: "This link has expired",
    text: "If your email has the PDF attached, you can still open that. Otherwise, ask your clinic to send the prescription again.",
  },
  unknown: {
    title: "This link does not work",
    text: "Please open it again from your message, or ask your clinic to send the prescription again.",
  },
  error: {
    title: "The prescription could not be shown",
    text: "Please check your internet connection and try again.",
  },
} as const;

const BUTTON =
  "inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2";

function fileKind(fileType: string): HandoutKind {
  if (fileType === "application/pdf") return "pdf";
  if (fileType.startsWith("image/")) return "image";
  if (fileType.startsWith("video/")) return "video";
  return "link";
}

/** The same file, saved instead of opened. */
function saveUrl(pdfUrl: string): string {
  const url = new URL(pdfUrl);
  url.searchParams.set("download", "prescription.pdf");
  return url.toString();
}

async function readSheets(pdfUrl: string): Promise<Sheet[]> {
  const doc = await loadReportPdf(pdfUrl);
  return Promise.all(
    Array.from({ length: doc.numPages }, async (_, index) => {
      const page = await doc.getPage(index + 1);
      const { width, height } = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const text = items.map((item) => ("str" in item ? item.str : "")).join(" ");
      return { page, ratio: width / height, text };
    }),
  );
}

export function SharedPrescriptionPage({ id, token }: { id: string; token: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [width, setWidth] = useState<number | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    let cancelled = false;
    let pdfUrl: string | null = null;
    setState({ phase: "loading" });

    void (async () => {
      try {
        const { data } = await getPublicPrescription(id, token);
        if (cancelled) return;
        pdfUrl = data.signed_pdf_url;
        if (!pdfUrl) throw new Error("No PDF");
        const sheets = await readSheets(pdfUrl);
        if (cancelled) return;
        setState({ phase: "ready", sheets, pdfUrl, files: data.advice_handouts ?? [] });
      } catch (error) {
        if (cancelled) return;
        const status = (error as { status?: number }).status;
        if (status === 410) setState({ phase: "expired" });
        else if (status === 400 || status === 401 || status === 404) setState({ phase: "unknown" });
        else setState({ phase: "error", pdfUrl });
      }
    })();

    return () => {
      cancelled = true;
      if (pdfUrl) releaseReportPdf(pdfUrl);
    };
  }, [id, token, attempt]);

  const measure = useCallback((column: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!column) return;
    setWidth(column.clientWidth);
    observer.current = new ResizeObserver(() => setWidth(column.clientWidth));
    observer.current.observe(column);
  }, []);

  if (state.phase === "loading") {
    return (
      <main className="min-h-screen bg-slate-200 px-2 py-4 sm:py-10">
        <div
          role="status"
          aria-label="Opening your prescription"
          className="mx-auto aspect-[210/297] w-full max-w-[820px] animate-pulse bg-white shadow-md"
        />
      </main>
    );
  }

  if (state.phase !== "ready") {
    const message = MESSAGES[state.phase];
    return (
      <main className="min-h-screen bg-slate-200 px-4 py-12 text-gray-900">
        <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow-md">
          <h1 className="text-lg font-semibold">{message.title}</h1>
          <p className="mt-2 text-sm text-gray-600">{message.text}</p>
          {state.phase === "error" ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
              <button type="button" className={BUTTON} onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
              {state.pdfUrl ? (
                <a href={state.pdfUrl} className="text-sm font-medium text-blue-700 underline">
                  Open the PDF
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-200 px-2 py-4 text-gray-900 sm:py-10">
      <h1 className="sr-only">Your prescription</h1>
      <div ref={measure} className="mx-auto w-full max-w-[820px] space-y-4">
        {state.sheets.map(({ page, ratio, text }, index) => (
          <div key={index} className="shadow-md">
            <ViewerPdfPage
              page={page}
              pageIndex={index}
              ratio={ratio}
              rotation={0}
              width={width}
              text={null}
              matches={[]}
              activeMatch={null}
              oversample={2}
            />
            <p className="sr-only">{text}</p>
          </div>
        ))}

        {state.files.length > 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-md" aria-labelledby="files-title">
            <h2 id="files-title" className="px-2 font-semibold">
              Files from your doctor
            </h2>
            <ul className="mt-1">
              {state.files.map((file) => (
                <li key={file.id}>
                  <a
                    href={file.download_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg p-2 py-3 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <HandoutIcon
                      kind={fileKind(file.file_type)}
                      className="h-5 w-5 shrink-0 text-gray-500"
                    />
                    <span className="min-w-0 flex-1 break-words">{file.label}</span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-gray-400" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="py-2 text-center">
          <a href={saveUrl(state.pdfUrl)} className={BUTTON}>
            <Download className="h-4 w-4" aria-hidden />
            Save PDF
          </a>
        </div>
      </div>
    </main>
  );
}
