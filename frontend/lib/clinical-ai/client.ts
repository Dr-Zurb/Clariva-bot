/**
 * Clinical AI HTTP calls. Errors stay generic. Responses are not logged.
 */

import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import { requireApiBaseUrl } from "@/lib/api-base";
import { streamHaloSenseAsk, type HaloSenseAskInput, type HaloSenseStreamEvent } from "@/lib/liora/api";

export type ClinicalNoticeLang = "en" | "hi";

export interface ClinicalNoticeItem {
  id: string;
  en: string;
  hi: string;
}

export interface ClinicalNotice {
  enabled: boolean;
  version: string;
  approval: "pending_owner" | "owner_approved";
  items: ClinicalNoticeItem[];
}

export interface ClinicalStatus {
  enabled: boolean;
  inForce: boolean;
  needsAgreement: boolean;
  agreementVersion: string;
  agreementApproval: "pending_owner" | "owner_approved";
  agreementPoints: string[];
  consentMode: "agreement";
  noticeVersion: string;
  noticeApproval: "pending_owner" | "owner_approved";
  entry: "open" | "switch_off" | "agreement_required";
}

export interface ClinicalConsentRow {
  purpose: "chart" | "teleconsult";
  status: "missing" | "current" | "withdrawn" | "stale";
  capture: "join" | "link" | "qr" | "verbal" | null;
}

async function readData<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error("Clinical AI is not available right now.");
  const body = (await res.json()) as { data?: T };
  if (!body.data) throw new Error("Clinical AI is not available right now.");
  return body.data;
}

function url(path: string): string {
  return `${requireApiBaseUrl()}/api/v1${path}`;
}

export async function fetchClinicalNotice(): Promise<ClinicalNotice> {
  const res = await fetch(url("/public/clinical-ai/notice"), { cache: "no-store" });
  return readData<ClinicalNotice>(res);
}

export async function fetchVisitConsentStatus(
  token: string,
  purpose: "chart" | "teleconsult",
): Promise<"missing" | "current" | "withdrawn" | "stale"> {
  const query = new URLSearchParams({ token, purpose });
  const res = await fetch(url(`/public/clinical-ai/consents?${query.toString()}`), {
    cache: "no-store",
  });
  const data = await readData<{ status: "missing" | "current" | "withdrawn" | "stale" }>(res);
  return data.status;
}

export async function grantVisitConsent(
  token: string,
  purpose: "chart" | "teleconsult",
  capture: "join" | "link" | "qr",
  noticeVersion: string,
): Promise<void> {
  const res = await fetch(url("/public/clinical-ai/consents"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, purpose, capture, noticeVersion }),
  });
  await readData(res);
}

export async function withdrawVisitConsent(
  token: string,
  purpose: "chart" | "teleconsult",
): Promise<void> {
  const res = await fetch(url("/public/clinical-ai/consents/withdraw"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, purpose }),
  });
  await readData(res);
}

const STATUS_EVENT = "clinical-ai-status-changed";

/** The visit toolbar listens for this after Agree or Turn off. */
export function notifyClinicalStatusChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(STATUS_EVENT));
}

export function subscribeClinicalStatusChanged(listener: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(STATUS_EVENT, listener);
  return () => window.removeEventListener(STATUS_EVENT, listener);
}

export async function fetchClinicalStatus(token: string): Promise<ClinicalStatus> {
  const res = await authorizedFetch(url("/clinical-ai/status"), { token });
  return readData<ClinicalStatus>(res);
}

export async function agreeClinicalAi(token: string): Promise<void> {
  const res = await authorizedFetch(url("/clinical-ai/agreement"), { method: "POST", token });
  await readData(res);
}

export async function withdrawClinicalAgreement(token: string): Promise<void> {
  const res = await authorizedFetch(url("/clinical-ai/agreement"), { method: "DELETE", token });
  await readData(res);
}

export async function fetchPatientConsents(
  token: string,
  patientId: string,
): Promise<ClinicalConsentRow[]> {
  const query = new URLSearchParams({ patientId });
  const res = await authorizedFetch(url(`/clinical-ai/consents?${query.toString()}`), { token });
  const data = await readData<{ consents: ClinicalConsentRow[] }>(res);
  return data.consents;
}

export async function grantVerbalConsent(
  token: string,
  patientId: string,
  purpose: "chart" | "teleconsult",
  noticeVersion: string,
): Promise<void> {
  const res = await authorizedFetch(url("/clinical-ai/consents"), {
    method: "POST",
    token,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ patientId, purpose, noticeVersion }),
  });
  await readData(res);
}

export async function withdrawPatientConsent(
  token: string,
  patientId: string,
  purpose: "chart" | "teleconsult",
): Promise<void> {
  const res = await authorizedFetch(url("/clinical-ai/consents/withdraw"), {
    method: "POST",
    token,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ patientId, purpose }),
  });
  await readData(res);
}

export interface ChartSenseReply {
  kind: "text" | "changes";
  text: string;
  operations?: unknown[];
  turnType?: string;
  undo?: boolean;
}

export interface ChartSenseAsk {
  question: string;
  appointmentId: string;
  patientId: string;
  draft: string;
  earlier: { role: "doctor" | "assistant"; text: string }[];
}

export async function askChartSense(
  token: string,
  body: ChartSenseAsk,
  signal?: AbortSignal,
): Promise<ChartSenseReply> {
  const res = await authorizedFetch(url("/liora/ask"), {
    method: "POST",
    token,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      question: body.question,
      pageKey: "/dashboard/appointments/:id",
      appointmentId: body.appointmentId,
      patientId: body.patientId,
      draft: body.draft,
      earlier: body.earlier.slice(-6),
    }),
    signal,
  });
  const data = await readData<{ reply: ChartSenseReply }>(res);
  return data.reply;
}

/** Same reader as Today's chat. A non-stream response comes back as "fallback". */
export function streamChartSense(
  token: string,
  body: ChartSenseAsk,
  signal: AbortSignal | undefined,
  onEvent: (event: HaloSenseStreamEvent) => void,
): Promise<"streamed" | "fallback"> {
  const payload: HaloSenseAskInput = {
    question: body.question,
    pageKey: "/dashboard/appointments/:id",
    earlier: body.earlier.slice(-6),
  };
  const visit = payload as HaloSenseAskInput & {
    appointmentId: string;
    patientId: string;
    draft: string;
  };
  visit.appointmentId = body.appointmentId;
  visit.patientId = body.patientId;
  visit.draft = body.draft;
  return streamHaloSenseAsk(token, visit, signal, onEvent);
}

export async function recordChartDecision(
  token: string,
  body: { action: "accept" | "edit" | "reject" | "undo" | "discard"; section: string; count: number },
): Promise<void> {
  const res = await authorizedFetch(url("/clinical-ai/decisions"), {
    method: "POST",
    token,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  await readData(res);
}
