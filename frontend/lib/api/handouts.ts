/**
 * Handout API client.
 *
 * /api/v1/doctors/me/handouts        the doctor's library
 * /api/v1/prescriptions/:id/handouts the guides given at a visit
 * /api/v1/public/handouts/:code      the page behind the QR code (no sign-in)
 */

import type { ApiError, ApiSuccess } from "@/lib/api";
import { requireApiBaseUrl } from "@/lib/api-base";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import { createClient } from "@/lib/supabase/client";
import type {
  DoctorHandout,
  HandoutFolder,
  HandoutLibrary,
  HandoutLinkInfo,
  HandoutSelection,
  HandoutSource,
  PrescriptionHandout,
  PrintableHandout,
  SharedHandouts,
} from "@/types/handout";

const BUCKET = "doctor-handouts";
const LIBRARY = "/api/v1/doctors/me/handouts";

const given = (prescriptionId: string) =>
  `/api/v1/prescriptions/${encodeURIComponent(prescriptionId)}/handouts`;

async function readData<T>(res: Response): Promise<T> {
  const json = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiError | null;
  if (!res.ok || !json || json.success !== true) {
    const message = json && json.success === false ? json.error.message : "Something went wrong";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return json.data;
}

async function call<T>(
  token: string,
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
  body?: unknown,
): Promise<T> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}${path}`, {
    method,
    token,
    cache: "no-store",
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  return readData<T>(res);
}

/** Puts a chosen file in storage first. A link goes through as it is. */
async function sendSource(token: string, source: HandoutSource) {
  if (source.type === "link") return source;
  const fileType = source.file.type;
  const upload = await call<{ path: string; token: string }>(
    token,
    `${LIBRARY}/upload-url`,
    "POST",
    { fileType },
  );
  const { error } = await createClient()
    .storage.from(BUCKET)
    .uploadToSignedUrl(upload.path, upload.token, source.file);
  // Supabase has its own limit for the whole project, which can be under ours.
  if (error && "statusCode" in error && error.statusCode === "413") {
    throw new Error(
      fileType.startsWith("video/")
        ? "This video is too large to upload. Put it on YouTube as Unlisted and add its link."
        : "This file is too large to upload.",
    );
  }
  if (error) throw new Error("The file could not be uploaded. Please try again.");
  return { type: "file", filePath: upload.path, fileType };
}

export async function fetchHandoutLinkInfo(token: string, url: string): Promise<HandoutLinkInfo> {
  return (await call<{ link: HandoutLinkInfo }>(token, `${LIBRARY}/link-info`, "POST", { url }))
    .link;
}

export async function fetchHandoutLibrary(token: string): Promise<HandoutLibrary> {
  return call<HandoutLibrary>(token, LIBRARY);
}

/** `folderId` null is the top level. */
export async function createHandout(
  token: string,
  place: { title: string; folderId: string | null },
  source: HandoutSource,
): Promise<DoctorHandout> {
  const body = { ...place, source: await sendSource(token, source) };
  return (await call<{ handout: DoctorHandout }>(token, LIBRARY, "POST", body)).handout;
}

export async function renameHandout(token: string, id: string, title: string): Promise<void> {
  await call(token, `${LIBRARY}/${id}`, "PATCH", { title });
}

export async function createHandoutFolder(
  token: string,
  name: string,
  parentId: string | null,
): Promise<HandoutFolder> {
  const body = { name, parentId };
  return (await call<{ folder: HandoutFolder }>(token, `${LIBRARY}/folders`, "POST", body)).folder;
}

export async function renameHandoutFolder(token: string, id: string, name: string): Promise<void> {
  await call(token, `${LIBRARY}/folders/${id}`, "PATCH", { name });
}

export async function moveHandouts(
  token: string,
  chosen: HandoutSelection,
  toFolderId: string | null,
): Promise<void> {
  await call(token, `${LIBRARY}/move`, "POST", { ...chosen, toFolderId });
}

export async function replaceHandout(
  token: string,
  id: string,
  source: HandoutSource,
): Promise<DoctorHandout> {
  const body = { source: await sendSource(token, source) };
  return (
    await call<{ handout: DoctorHandout }>(token, `${LIBRARY}/${id}/replace`, "POST", body)
  ).handout;
}

/** To the trash. What is there already can be hidden from patients this way too. */
export async function removeHandouts(
  token: string,
  chosen: HandoutSelection,
  hideFromPatients: boolean,
): Promise<void> {
  await call(token, `${LIBRARY}/remove`, "POST", { ...chosen, hideFromPatients });
}

export async function restoreHandouts(token: string, chosen: HandoutSelection): Promise<void> {
  await call(token, `${LIBRARY}/restore`, "POST", chosen);
}

export async function fetchHandoutOpenUrl(token: string, id: string): Promise<string> {
  return (await call<{ url: string }>(token, `${LIBRARY}/${id}/open-url`)).url;
}

export async function fetchPrescriptionHandouts(
  token: string,
  prescriptionId: string,
): Promise<PrescriptionHandout[]> {
  return (await call<{ handouts: PrescriptionHandout[] }>(token, given(prescriptionId))).handouts;
}

/** The guides of the visit that can go on paper, with their number of pages. */
export async function fetchPrintableHandouts(
  token: string,
  prescriptionId: string,
): Promise<PrintableHandout[]> {
  return (
    await call<{ handouts: PrintableHandout[] }>(token, `${given(prescriptionId)}/printable`)
  ).handouts;
}

/** The chosen guides as one PDF, without the prescription. */
export async function fetchHandoutsPdf(
  token: string,
  prescriptionId: string,
  handoutIds: readonly string[],
): Promise<Blob> {
  const res = await authorizedFetch(
    `${requireApiBaseUrl()}${given(prescriptionId)}/pdf?ids=${handoutIds.join(",")}`,
    { token, cache: "no-store" },
  );
  if (!res.ok) return readData<never>(res);
  return res.blob();
}

export async function giveHandouts(
  token: string,
  prescriptionId: string,
  handoutIds: readonly string[],
): Promise<void> {
  await call(token, given(prescriptionId), "POST", { handoutIds });
}

export async function takeBackHandout(
  token: string,
  prescriptionId: string,
  handoutId: string,
): Promise<void> {
  await call(token, `${given(prescriptionId)}/${handoutId}`, "DELETE");
}

/** The file as it was when the doctor gave it. */
export async function fetchGivenHandoutOpenUrl(
  token: string,
  prescriptionId: string,
  handoutId: string,
): Promise<string> {
  return (
    await call<{ url: string }>(token, `${given(prescriptionId)}/${handoutId}/open-url`)
  ).url;
}

export async function fetchSharedHandouts(code: string): Promise<SharedHandouts> {
  const res = await fetch(
    `${requireApiBaseUrl()}/api/v1/public/handouts/${encodeURIComponent(code)}`,
    { cache: "no-store", credentials: "omit" },
  );
  return readData<SharedHandouts>(res);
}

/** Opens the newest file. The server makes a fresh link each time. */
export function sharedHandoutUrl(code: string, handoutId: string): string {
  return `${requireApiBaseUrl()}/api/v1/public/handouts/${encodeURIComponent(code)}/${handoutId}/open`;
}
