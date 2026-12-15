import type { Rotation } from "@/lib/cockpit/attachment-viewer";

/** Long enough for the print dialog to finish reading the picture. */
const KEEPALIVE_MS = 60_000;

async function turnedBlob(blob: Blob, rotation: Rotation): Promise<Blob> {
  if (rotation === 0) return blob;
  const bitmap = await createImageBitmap(blob);
  const sideways = rotation % 180 !== 0;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? bitmap.height : bitmap.width;
  canvas.height = sideways ? bitmap.width : bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return blob;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  bitmap.close();
  return new Promise((resolve) =>
    canvas.toBlob((turned) => resolve(turned ?? blob), "image/jpeg", 0.95)
  );
}

/** Opens the print dialog for one photo on one page, turned the way it is shown. */
export async function printImage(
  url: string,
  rotation: Rotation
): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("fetch");
  const objectUrl = URL.createObjectURL(
    await turnedBlob(await response.blob(), rotation)
  );
  await new Promise<void>((resolve, reject) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.title = "Print photo";
    // Off-screen but not zero-sized: Chrome drops the dialog of a 0×0 frame.
    iframe.style.cssText =
      "position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none";
    iframe.srcdoc = `<!doctype html><style>@page{margin:10mm}html,body{margin:0;height:100%}img{display:block;margin:auto;max-width:100%;max-height:100%}</style><img alt="" src="${objectUrl}">`;
    const remove = () => {
      iframe.remove();
      URL.revokeObjectURL(objectUrl);
    };
    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) {
        remove();
        reject(new Error("print"));
        return;
      }
      win.focus();
      win.print();
      window.setTimeout(remove, KEEPALIVE_MS);
      resolve();
    };
    document.body.appendChild(iframe);
  });
}
