/**
 * Opens uploaded report PDFs in the browser with pdf.js. The bytes come from a
 * signed link and are not sent anywhere else. PHI-safe: nothing is logged.
 */

export interface PdfViewport {
  width: number;
  height: number;
  convertToViewportPoint(x: number, y: number): number[];
}

export interface PdfTextItem {
  str: string;
  /** PDF text matrix: [a, b, c, d, x, y]. */
  transform: number[];
  width: number;
  height: number;
  hasEOL: boolean;
}

export interface PdfPage {
  /** The page's own turn, in degrees. */
  rotate: number;
  getViewport(opts: { scale: number; rotation?: number }): PdfViewport;
  getTextContent(): Promise<{ items: (PdfTextItem | { type: string })[] }>;
  render(opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
  }): { cancel: () => void; promise: Promise<void> };
}

export interface PdfDoc {
  numPages: number;
  getPage(n: number): Promise<PdfPage>;
  destroy(): Promise<void>;
}

interface PdfWorker {
  destroy(): void;
}

type PdfjsApi = {
  GlobalWorkerOptions: { workerSrc: string };
  PDFWorker: new () => PdfWorker;
  getDocument: (src: Record<string, unknown>) => { promise: Promise<PdfDoc> };
};

interface OpenPdf {
  url: string;
  key: string;
  doc: Promise<PdfDoc>;
  worker: PdfWorker | null;
}

/** How long a closing PDF gets to tidy up before its worker is stopped. */
const CLOSE_GRACE_MS = 2000;

let current: OpenPdf | null = null;
/**
 * A worker started ahead of time, so opening a PDF does not wait for it. Each
 * PDF still gets its own: a corrupt file can hang only its own worker.
 */
let spareWorker: PdfWorker | null = null;

async function loadPdfjs(): Promise<PdfjsApi> {
  const mod = (await import("pdfjs-dist/build/pdf")) as PdfjsApi & {
    default?: PdfjsApi;
  };
  const pdfjs =
    typeof mod.getDocument === "function" ? mod : (mod.default as PdfjsApi);
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.js";
  return pdfjs;
}

/** Gets the PDF reader ready before it is needed. Safe to call many times. */
export async function preloadPdfReader(): Promise<void> {
  const pdfjs = await loadPdfjs();
  spareWorker ??= new pdfjs.PDFWorker();
}

function close(pdf: OpenPdf): void {
  const stop = () => pdf.worker?.destroy();
  const timer = setTimeout(stop, CLOSE_GRACE_MS);
  void pdf.doc
    .then((doc) => doc.destroy())
    .catch(() => undefined)
    .then(() => {
      clearTimeout(timer);
      stop();
    });
}

/** Lets go of the open PDF if it came from this link. */
export function releaseReportPdf(url: string): void {
  if (current?.url !== url) return;
  close(current);
  current = null;
}

/** Opens a PDF from its link. One document is kept open at a time. */
export function loadReportPdf(url: string, password?: string): Promise<PdfDoc> {
  const key = JSON.stringify([url, password ?? null]);
  if (current?.key === key) return current.doc;
  if (current) close(current);

  const pdf: OpenPdf = { url, key, worker: null, doc: undefined as never };
  pdf.doc = (async () => {
    const [pdfjs, response] = await Promise.all([loadPdfjs(), fetch(url)]);
    if (!response.ok) throw new Error("fetch");
    const data = new Uint8Array(await response.arrayBuffer());
    pdf.worker = spareWorker ?? new pdfjs.PDFWorker();
    spareWorker = null;
    const doc = await pdfjs.getDocument({
      data,
      worker: pdf.worker,
      ...(password ? { password } : {}),
      // Patients upload these files. Without this a crafted font can run
      // script in the doctor's session (CVE-2024-4367, pdf.js before 4.2).
      isEvalSupported: false,
      standardFontDataUrl: "/pdfjs/standard_fonts/",
    }).promise;
    // Ready for the next file.
    spareWorker ??= new pdfjs.PDFWorker();
    return doc;
  })();
  pdf.doc.catch(() => {
    pdf.worker?.destroy();
    if (current === pdf) current = null;
  });
  current = pdf;
  return pdf.doc;
}

/** True when the PDF did not open because it wants a password. */
export function isPdfPasswordError(err: unknown): boolean {
  return err instanceof Error && err.name === "PasswordException";
}
