/** My notes API client: /api/v1/doctors/me/own-notes. Never log a title or a line. */

import type { ApiError, ApiSuccess } from "@/lib/api";
import { requireApiBaseUrl } from "@/lib/api-base";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import type {
  NewNotePage,
  NoteLine,
  NotePage,
  NotePageChange,
  NotePageSummary,
} from "@/types/own-note";

async function call<T>(
  token: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const file = body instanceof Blob;
  const res = await authorizedFetch(`${requireApiBaseUrl()}/api/v1/doctors/me/own-notes${path}`, {
    method,
    token,
    cache: "no-store",
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": file ? body.type : "application/json" },
          body: file ? body : JSON.stringify(body),
        }),
  });
  const json = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiError | null;
  if (!res.ok || !json || json.success !== true) {
    const message = json && json.success === false ? json.error.message : "Something went wrong";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return json.data;
}

const onePage = async (answer: Promise<{ page: NotePage }>): Promise<NotePage> =>
  (await answer).page;

/** Today's page, made if needed, and the list of all pages. */
export const openOwnNotes = (token: string, today: string) =>
  call<{ pages: NotePageSummary[]; today: NotePage }>(token, "POST", "/open", { today });

export const readNotePage = (token: string, id: string) =>
  onePage(call(token, "GET", `/pages/${id}`));

/** The page needs a name or a line on it. */
export const createNotePage = (token: string, page: NewNotePage) =>
  onePage(call(token, "POST", "/pages", page));

export const saveNotePage = (token: string, id: string, change: NotePageChange) =>
  onePage(call(token, "PATCH", `/pages/${id}`, change));

/** Puts lines at the end of a page. */
export const appendNoteLines = (token: string, id: string, lines: NoteLine[]) =>
  onePage(call(token, "POST", `/pages/${id}/lines`, { lines }));

/** Sending the same picture again is safe. */
export async function saveNotePicture(token: string, id: string, file: Blob): Promise<void> {
  await call(token, "PUT", `/pictures/${id}`, file);
}

/** A link to look at the picture. It works for an hour. */
export const linkToNotePicture = async (token: string, id: string): Promise<string> =>
  (await call<{ url: string }>(token, "GET", `/pictures/${id}`)).url;

export async function deleteNotePage(token: string, id: string): Promise<void> {
  await call(token, "DELETE", `/pages/${id}`);
}
