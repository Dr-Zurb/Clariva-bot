"use client";

import { useEffect, useState } from "react";

import {
  agreeClinicalAi,
  fetchClinicalStatus,
  fetchPatientConsents,
  grantVerbalConsent,
  notifyClinicalStatusChanged,
  withdrawClinicalAgreement,
  withdrawPatientConsent,
  type ClinicalConsentRow,
  type ClinicalStatus,
} from "@/lib/clinical-ai/client";
import { isClinicalAiEnabled } from "@/lib/clinical-ai/enabled";

const PURPOSES = ["chart", "teleconsult"] as const;

export interface ClinicalAiRecordBarProps {
  token?: string;
  patientId?: string | null;
}

export function ClinicalAiRecordBar({ token, patientId }: ClinicalAiRecordBarProps): JSX.Element | null {
  const [status, setStatus] = useState<ClinicalStatus | null>(null);
  const [consents, setConsents] = useState<ClinicalConsentRow[]>([]);
  const [hidden, setHidden] = useState(true);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isClinicalAiEnabled() || !token) {
      setHidden(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const next = await fetchClinicalStatus(token);
        if (cancelled) return;
        if (!next.enabled) {
          setHidden(true);
          return;
        }
        setStatus(next);
        setHidden(false);
        if (patientId) {
          const rows = await fetchPatientConsents(token, patientId);
          if (!cancelled) setConsents(rows);
        }
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, patientId]);

  if (!isClinicalAiEnabled() || !token) return null;
  if (hidden || !status) {
    return error ? (
      <p className="mb-3 text-sm text-red-700" role="alert">Clinical AI is not available right now.</p>
    ) : null;
  }

  const chart = consents.find((row) => row.purpose === "chart");
  const paused = chart?.status === "withdrawn";

  async function refresh(): Promise<void> {
    const next = await fetchClinicalStatus(token as string);
    setStatus(next);
    if (patientId) setConsents(await fetchPatientConsents(token as string, patientId));
    notifyClinicalStatusChanged();
  }

  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setError(false);
    try {
      await action();
      await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-3 rounded-lg border border-gray-200 bg-white p-3" aria-labelledby="clinical-ai-record-title">
      <h2 id="clinical-ai-record-title" className="text-sm font-semibold text-gray-900">Clinical AI</h2>
      {status.agreementApproval === "pending_owner" ? (
        <p className="mt-1 text-xs text-gray-500">Agreement and notice wording are waiting for approval.</p>
      ) : null}
      {status.needsAgreement ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">
          {status.agreementPoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      ) : null}
      {status.inForce && patientId ? (
        <p className="mt-2 text-sm text-gray-800">
          {paused ? "Clinical AI is paused for this patient." : chart?.status === "current" ? "This patient has agreed." : "Patient consent is not recorded yet. Chart parsing still runs."}
        </p>
      ) : null}
      {error ? <p className="mt-2 text-sm text-red-700" role="alert">Clinical AI is not available right now.</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {status.needsAgreement ? (
          <button
            type="button"
            className="rounded bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
            disabled={busy}
            onClick={() => void run(() => agreeClinicalAi(token))}
          >
            Agree
          </button>
        ) : null}
        {status.inForce ? (
          <button
            type="button"
            className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-800 disabled:opacity-60"
            disabled={busy}
            onClick={() => void run(() => withdrawClinicalAgreement(token))}
          >
            Turn off
          </button>
        ) : null}
        {status.inForce && patientId ? (
          <>
            <button
              type="button"
              className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-800 disabled:opacity-60"
              disabled={busy}
              onClick={() => void run(async () => {
                for (const purpose of PURPOSES) {
                  await grantVerbalConsent(token, patientId, purpose, status.noticeVersion);
                }
              })}
            >
              Patient agreed in the room
            </button>
            <button
              type="button"
              className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-800 disabled:opacity-60"
              disabled={busy}
              onClick={() => void run(async () => {
                for (const purpose of PURPOSES) {
                  await withdrawPatientConsent(token, patientId, purpose);
                }
              })}
            >
              Stop clinical AI for this patient
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
