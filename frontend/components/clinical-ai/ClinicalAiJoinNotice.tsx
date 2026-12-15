"use client";

import { useEffect, useState } from "react";

import {
  fetchClinicalNotice,
  fetchVisitConsentStatus,
  grantVisitConsent,
  withdrawVisitConsent,
  type ClinicalNotice,
  type ClinicalNoticeLang,
} from "@/lib/clinical-ai/client";
import { isClinicalAiEnabled } from "@/lib/clinical-ai/enabled";

const PURPOSES = ["chart", "teleconsult"] as const;

export interface ClinicalAiJoinNoticeProps {
  token: string;
  capture: "join" | "link" | "qr";
}

export function ClinicalAiJoinNotice({ token, capture }: ClinicalAiJoinNoticeProps): JSX.Element | null {
  const [notice, setNotice] = useState<ClinicalNotice | null>(null);
  const [lang, setLang] = useState<ClinicalNoticeLang>("en");
  const [status, setStatus] = useState<"loading" | "hidden" | "ask" | "current" | "withdrawn" | "error">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isClinicalAiEnabled() || token.length < 10) {
      setStatus("hidden");
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const loaded = await fetchClinicalNotice();
        if (cancelled) return;
        if (!loaded.enabled) {
          setStatus("hidden");
          return;
        }
        setNotice(loaded);
        const chart = await fetchVisitConsentStatus(token, "chart");
        if (cancelled) return;
        if (chart === "withdrawn") setStatus("withdrawn");
        else if (chart === "current") setStatus("current");
        else setStatus("ask");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (status === "loading" || status === "hidden") return null;
  if (!notice) {
    return (
      <p className="text-sm text-red-700" role="alert">Clinical AI is not available right now.</p>
    );
  }

  async function agree(): Promise<void> {
    if (!notice) return;
    setBusy(true);
    try {
      for (const purpose of PURPOSES) {
        await grantVisitConsent(token, purpose, capture, notice.version);
      }
      setStatus("current");
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(): Promise<void> {
    setBusy(true);
    try {
      for (const purpose of PURPOSES) {
        await withdrawVisitConsent(token, purpose);
      }
      setStatus("withdrawn");
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-lg rounded-lg border border-gray-200 bg-white p-4 text-left shadow-sm" aria-labelledby="clinical-ai-notice-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="clinical-ai-notice-title" className="text-sm font-semibold text-gray-900">
          Clinical AI
        </h2>
        <label className="text-xs text-gray-600">
          Language
          <select
            className="ml-2 rounded border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900"
            value={lang}
            onChange={(event) => setLang(event.target.value as ClinicalNoticeLang)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
      </div>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-700">
        {notice.items.map((item) => (
          <li key={item.id}>{item[lang]}</li>
        ))}
      </ul>
      {status === "error" ? (
        <p className="mt-3 text-sm text-red-700" role="alert">Clinical AI is not available right now.</p>
      ) : null}
      {status === "current" ? (
        <p className="mt-3 text-sm text-gray-800">You have agreed. You can withdraw, and future clinical AI stops.</p>
      ) : null}
      {status === "withdrawn" ? (
        <p className="mt-3 text-sm text-gray-800">Clinical AI is paused. The visit still goes ahead.</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {status === "ask" || status === "withdrawn" ? (
          <button
            type="button"
            className="rounded bg-gray-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            disabled={busy}
            onClick={() => void agree()}
          >
            I agree
          </button>
        ) : null}
        {status === "current" ? (
          <button
            type="button"
            className="rounded border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 disabled:opacity-60"
            disabled={busy}
            onClick={() => void withdraw()}
          >
            Withdraw
          </button>
        ) : null}
      </div>
    </section>
  );
}
