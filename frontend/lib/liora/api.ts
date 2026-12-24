/**
 * AxoAid calls. Shapes match CONTRACTS.md.
 * Nothing typed here is written to storage or the console.
 */

import { requireApiBaseUrl } from "@/lib/api-base";
import type { ApiError, ApiSuccess } from "@/lib/api";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import type { QuestionsLeft } from "@/lib/liora/limits";

export interface HaloSenseStatus {
  enabled: boolean;
  agreed: boolean;
  agreementVersion: string;
  asksLeft: number;
  asksLimit: number;
  /** A free doctor's questions left in total. Null for a paying doctor. */
  freeLeft: number | null;
  freeLimit: number;
  resetsAt: string | null;
  earlierLimit: number;
}

export interface HaloSenseReply {
  kind: "text" | "draft" | "link" | "titles";
  text: string;
  draft?: string;
  hook?: string;
  checks?: string[];
  pageKey?: string;
  pageName?: string;
  titles?: string[];
  /** One line the doctor may keep. Nothing is saved until they press Yes. */
  note?: string;
  /** How to rate this reply. Keys only. Omitted when the model was not called. */
  rate?: { id: string; skill: string; model: string; pageKind: string };
}

export interface HaloSenseAskResult extends QuestionsLeft {
  reply: HaloSenseReply;
  resetsAt: string;
  sentAs?: string;
}

export interface HaloSenseAskInput {
  question: string;
  pageKey: string;
  pageSummary?: string;
  earlier?: { role: "doctor" | "assistant"; text: string }[];
  /** Titles already in Ideas. */
  titles?: string[];
  /** Titles already shown in this chat, newest list first. At most 40. */
  shown?: string[];
}

function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    (value as { success: boolean }).success === false
  );
}

async function lioraRequest<T>(
  path: string,
  token: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<ApiSuccess<T>> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    token,
    signal: init.signal,
    cache: "no-store",
  });
  const text = await res.text();
  let parsed: unknown = {};
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = {};
    }
  }
  if (!res.ok || isApiError(parsed)) {
    const message = isApiError(parsed) ? parsed.error.message : "AxoAid is not available right now.";
    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return parsed as ApiSuccess<T>;
}

export function getHaloSenseStatus(token: string): Promise<ApiSuccess<HaloSenseStatus>> {
  return lioraRequest("/api/v1/liora/status", token);
}

export function agreeHaloSense(token: string): Promise<ApiSuccess<{ agreed: true; agreementVersion: string }>> {
  return lioraRequest("/api/v1/liora/agreement", token, { method: "POST" });
}

export function withdrawHaloSense(token: string): Promise<ApiSuccess<{ agreed: false }>> {
  return lioraRequest("/api/v1/liora/agreement", token, { method: "DELETE" });
}

export interface HaloSenseTitles {
  titles: string[];
  asksLeft: number;
  resetsAt: string;
  capped?: boolean;
}

export function suggestHaloSenseTitles(
  token: string,
  body: { count: number; steer?: string; titles?: string[] },
): Promise<ApiSuccess<HaloSenseTitles>> {
  return lioraRequest("/api/v1/liora/idea-titles", token, { method: "POST", body });
}

export function askHaloSense(
  token: string,
  body: HaloSenseAskInput,
  signal?: AbortSignal,
): Promise<ApiSuccess<HaloSenseAskResult>> {
  return lioraRequest("/api/v1/liora/ask", token, { method: "POST", body, signal });
}

export interface HaloSenseProfile {
  specialty: string | null;
  city: string | null;
  languages: string[];
  claims: string[];
}

export interface HaloSenseProfilePatch {
  city?: string | null;
  languages?: string[];
  claims?: string[];
}

export const HALO_SENSE_CITY_LIMIT = 80;
export const HALO_SENSE_LANGUAGE_LIMIT = 40;
export const HALO_SENSE_LANGUAGE_COUNT = 8;
export const HALO_SENSE_CLAIM_LIMIT = 160;
export const HALO_SENSE_CLAIM_COUNT = 12;

export function getHaloSenseProfile(token: string): Promise<ApiSuccess<HaloSenseProfile>> {
  return lioraRequest("/api/v1/liora/profile", token);
}

export function patchHaloSenseProfile(
  token: string,
  body: HaloSenseProfilePatch,
): Promise<ApiSuccess<HaloSenseProfile>> {
  return lioraRequest("/api/v1/liora/profile", token, { method: "PATCH", body });
}

export function clearHaloSenseProfile(token: string): Promise<ApiSuccess<HaloSenseProfile>> {
  return lioraRequest("/api/v1/liora/profile", token, { method: "DELETE" });
}

export interface HaloSenseNote {
  id: string;
  text: string;
  updatedAt: string;
}

export const HALO_SENSE_NOTE_LIMIT = 160;
export const HALO_SENSE_NOTE_COUNT = 20;

export function listHaloSenseNotes(token: string): Promise<ApiSuccess<{ notes: HaloSenseNote[] }>> {
  return lioraRequest("/api/v1/liora/notes", token);
}

export function addHaloSenseNote(token: string, text: string): Promise<ApiSuccess<{ note: HaloSenseNote }>> {
  return lioraRequest("/api/v1/liora/notes", token, { method: "POST", body: { text } });
}

export function editHaloSenseNote(
  token: string,
  id: string,
  text: string,
): Promise<ApiSuccess<{ note: HaloSenseNote }>> {
  return lioraRequest(`/api/v1/liora/notes/${id}`, token, { method: "PATCH", body: { text } });
}

export function deleteHaloSenseNote(token: string, id: string): Promise<ApiSuccess<{ deleted: true }>> {
  return lioraRequest(`/api/v1/liora/notes/${id}`, token, { method: "DELETE" });
}

export interface HaloSenseRatingBody {
  id: string;
  skill: string;
  model: string;
  pageKind: string;
  rating: "up" | "down";
}

export function setHaloSenseRating(
  token: string,
  body: HaloSenseRatingBody,
): Promise<ApiSuccess<{ rating: HaloSenseRatingBody & { ratedAt: string } }>> {
  return lioraRequest("/api/v1/liora/ratings", token, { method: "POST", body });
}

export function clearHaloSenseRating(token: string, id: string): Promise<ApiSuccess<{ cleared: true }>> {
  return lioraRequest(`/api/v1/liora/ratings/${id}`, token, { method: "DELETE" });
}

export function clearHaloSenseNotes(token: string): Promise<ApiSuccess<{ cleared: true }>> {
  return lioraRequest("/api/v1/liora/notes", token, { method: "DELETE" });
}

export type HaloSenseStreamEvent =
  | { event: "start"; sentAs?: string }
  | { event: "text"; text: string }
  | { event: "reply"; reply: HaloSenseReply; replaced?: boolean }
  | ({ event: "end"; resetsAt: string } & QuestionsLeft)
  | ({ event: "error"; message: string; status: number; resetsAt?: string } & Partial<QuestionsLeft>);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** One complete server-sent block. A partial block stays in `rest`. */
export function takeHaloSenseEvents(buffer: string): { events: HaloSenseStreamEvent[]; rest: string } {
  const parts = buffer.split(/\n\n/);
  const rest = parts.pop() ?? "";
  const events: HaloSenseStreamEvent[] = [];
  for (const part of parts) {
    const event = parseHaloSenseBlock(part);
    if (event) events.push(event);
  }
  return { events, rest };
}

function parseHaloSenseBlock(block: string): HaloSenseStreamEvent | null {
  let name = "";
  const data: string[] = [];
  for (const line of block.split(/\n/)) {
    if (line.startsWith("event:")) name = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
  }
  if (!name || data.length === 0) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(data.join("\n")) as unknown;
  } catch {
    return null;
  }
  return normalizeHaloSenseEvent(name, payload);
}

function freeLeftIn(payload: Record<string, unknown>): Pick<QuestionsLeft, "freeLeft"> {
  return typeof payload.freeLeft === "number" ? { freeLeft: payload.freeLeft } : {};
}

function normalizeHaloSenseEvent(name: string, payload: unknown): HaloSenseStreamEvent | null {
  if (!isRecord(payload)) return null;
  if (name === "start") {
    return { event: "start", ...(typeof payload.sentAs === "string" ? { sentAs: payload.sentAs } : {}) };
  }
  if (name === "text" && typeof payload.text === "string") return { event: "text", text: payload.text };
  if (name === "reply" && isRecord(payload.reply) && typeof payload.reply.text === "string") {
    const reply = payload.reply as unknown as HaloSenseReply;
    return payload.replaced === true ? { event: "reply", reply, replaced: true } : { event: "reply", reply };
  }
  if (name === "end" && typeof payload.asksLeft === "number" && typeof payload.resetsAt === "string") {
    return { event: "end", asksLeft: payload.asksLeft, ...freeLeftIn(payload), resetsAt: payload.resetsAt };
  }
  if (name === "error" && typeof payload.message === "string" && typeof payload.status === "number") {
    return {
      event: "error",
      message: payload.message,
      status: payload.status,
      ...(typeof payload.asksLeft === "number" && typeof payload.resetsAt === "string"
        ? { asksLeft: payload.asksLeft, ...freeLeftIn(payload), resetsAt: payload.resetsAt }
        : {}),
    };
  }
  return null;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function messageFromResponse(res: Response): Promise<string> {
  const text = await res.text();
  if (text.length === 0) return "AxoAid is not available right now.";
  try {
    const parsed = JSON.parse(text) as unknown;
    if (isApiError(parsed)) return parsed.error.message;
  } catch {
    // Not a JSON error. The words are not useful to show.
  }
  return "AxoAid is not available right now.";
}

function askFromJson(payload: unknown): HaloSenseAskResult | null {
  if (!isRecord(payload) || !isRecord(payload.data) || !isRecord(payload.data.reply)) return null;
  const data = payload.data;
  const reply = data.reply;
  if (typeof reply.text !== "string" || typeof data.asksLeft !== "number" || typeof data.resetsAt !== "string") {
    return null;
  }
  return {
    reply: reply as unknown as HaloSenseReply,
    asksLeft: data.asksLeft,
    ...freeLeftIn(data),
    resetsAt: data.resetsAt,
    ...(typeof data.sentAs === "string" ? { sentAs: data.sentAs } : {}),
  };
}

/**
 * Reads the ask as events. Returns "fallback" only when the request never started,
 * so the panel can ask once the old way. A JSON body is the answer already, not a second ask.
 */
export async function streamHaloSenseAsk(
  token: string,
  body: HaloSenseAskInput,
  signal: AbortSignal | undefined,
  onEvent: (event: HaloSenseStreamEvent) => void,
): Promise<"streamed" | "fallback"> {
  let res: Response;
  try {
    res = await authorizedFetch(`${requireApiBaseUrl()}/api/v1/liora/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(body),
      token,
      signal,
      cache: "no-store",
    });
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    return "fallback";
  }
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("text/event-stream")) {
    if (!res.ok) {
      const message = await messageFromResponse(res);
      const error = new Error(message) as Error & { status?: number };
      error.status = res.status;
      throw error;
    }
    let data: HaloSenseAskResult | null = null;
    try {
      data = askFromJson(JSON.parse(await res.text()) as unknown);
    } catch {
      return "fallback";
    }
    if (!data) return "fallback";
    onEvent({ event: "start", ...(data.sentAs ? { sentAs: data.sentAs } : {}) });
    onEvent({ event: "reply", reply: data.reply });
    onEvent({
      event: "end",
      asksLeft: data.asksLeft,
      ...(data.freeLeft == null ? {} : { freeLeft: data.freeLeft }),
      resetsAt: data.resetsAt,
    });
    return "streamed";
  }
  if (!res.ok || !res.body) {
    const message = await messageFromResponse(res);
    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      buffer += decoder.decode(step.value, { stream: true });
      const taken = takeHaloSenseEvents(buffer);
      buffer = taken.rest;
      for (const event of taken.events) onEvent(event);
    }
    buffer += decoder.decode();
    const tail = takeHaloSenseEvents(`${buffer}\n\n`);
    for (const event of tail.events) onEvent(event);
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    throw error;
  }
  return "streamed";
}
