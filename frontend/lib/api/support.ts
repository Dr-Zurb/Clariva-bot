/**
 * Help requests API client: /api/v1/support for a clinic, /api/v1/admin/support for
 * the Axolem team. Never log what was written.
 */

import type { ApiError, ApiSuccess } from "@/lib/api";
import { requireApiBaseUrl } from "@/lib/api-base";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import type {
  AppCrash,
  DeskRequestDetail,
  NewSupportRequest,
  SupportDesk,
  SupportRequest,
  SupportRequestList,
} from "@/types/support";

async function call<T>(
  token: string,
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: unknown,
): Promise<T> {
  const file = body instanceof Blob;
  const res = await authorizedFetch(`${requireApiBaseUrl()}/api/v1${path}`, {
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

export const listSupportRequests = (token: string) =>
  call<SupportRequestList>(token, "GET", "/support/requests");

/** Marks every answer as read, and gives the list again. */
export const readSupportReplies = (token: string) =>
  call<SupportRequestList>(token, "POST", "/support/requests/read");

/** Sending the same id again is safe. */
export const sendSupportRequest = async (token: string, request: NewSupportRequest) =>
  (await call<{ request: SupportRequest }>(token, "POST", "/support/requests", request)).request;

export const addToSupportRequest = async (
  token: string,
  id: string,
  message: { id: string; text: string },
) =>
  (
    await call<{ request: SupportRequest }>(
      token,
      "POST",
      `/support/requests/${id}/messages`,
      message,
    )
  ).request;

export async function saveSupportPhoto(token: string, id: string, photo: Blob): Promise<void> {
  await call(token, "PUT", `/support/requests/${id}/photo`, photo);
}

export async function sendAppCrash(token: string, crash: AppCrash): Promise<void> {
  await call(token, "POST", "/support/crashes", crash);
}

export const listSupportDesk = (token: string, view: "open" | "done") =>
  call<SupportDesk>(token, "GET", `/admin/support?view=${view}`);

const deskRequest = async (
  token: string,
  method: "POST" | "PUT",
  path: string,
  body?: unknown,
): Promise<DeskRequestDetail> =>
  (
    await call<{ request: DeskRequestDetail }>(
      token,
      method,
      `/admin/support/requests/${path}`,
      body,
    )
  ).request;

/** Opening a request is what makes it Seen for the clinic. */
export const openDeskRequest = (token: string, id: string) =>
  deskRequest(token, "POST", `${id}/open`);

export const answerDeskRequest = (
  token: string,
  id: string,
  message: { id: string; text: string },
) => deskRequest(token, "POST", `${id}/messages`, message);

export const setDeskRequestDone = (token: string, id: string, done: boolean) =>
  deskRequest(token, "PUT", `${id}/done`, { done });

export const setDeskRequestBug = (
  token: string,
  id: string,
  bug: { bugId: string | null } | { title: string; details: string },
) => deskRequest(token, "PUT", `${id}/bug`, bug);

/** Fixed: every open request under the bug is told and done. */
export const setDeskBugFixed = (token: string, id: string, fixed: boolean) =>
  call<{ told: number }>(token, "PUT", `/admin/support/bugs/${id}/fixed`, { fixed });
