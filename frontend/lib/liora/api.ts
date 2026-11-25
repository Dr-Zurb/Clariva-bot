/**
 * Halo Sense calls. Shapes match CONTRACTS.md.
 * Nothing typed here is written to storage or the console.
 */

import { requireApiBaseUrl } from "@/lib/api-base";
import type { ApiError, ApiSuccess } from "@/lib/api";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";

export interface HaloSenseStatus {
  enabled: boolean;
  agreed: boolean;
  agreementVersion: string;
  asksLeft: number;
  asksLimit: number;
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
}

export interface HaloSenseAskResult {
  reply: HaloSenseReply;
  asksLeft: number;
  resetsAt: string;
  sentAs?: string;
}

export interface HaloSenseAskInput {
  question: string;
  pageKey: string;
  pageSummary?: string;
  earlier?: { role: "doctor" | "assistant"; text: string }[];
  titles?: string[];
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
    const message = isApiError(parsed) ? parsed.error.message : "Halo Sense is not available right now.";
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

export function clearHaloSenseNotes(token: string): Promise<ApiSuccess<{ cleared: true }>> {
  return lioraRequest("/api/v1/liora/notes", token, { method: "DELETE" });
}
