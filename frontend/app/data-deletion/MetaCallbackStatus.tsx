"use client";

import { useEffect, useState } from "react";

type Lookup =
  | "loading"
  | "received"
  | "completed"
  | "no_match"
  | "failed"
  | "manual"
  | "unknown"
  | "error";

const KNOWN_STATUSES: ReadonlySet<string> = new Set([
  "received",
  "completed",
  "no_match",
  "failed",
  "manual",
  "unknown",
]);

const NOT_FINISHED =
  "Request received, but we could not finish it automatically. Email founder@axolem.com with this code and we will complete it within 30 days.";

const MESSAGES: Record<Lookup, string> = {
  loading: "Checking status…",
  received:
    "Request received. It will be finished within 30 days. Email founder@axolem.com if you need an update.",
  completed:
    "Done. The Instagram connection tied to that Facebook account is removed, and its access token is deleted.",
  no_match:
    "Request received. No Axolem account was connected to that Facebook account, so there was nothing to remove. If you booked a visit as a patient, use the form below.",
  failed: NOT_FINISHED,
  manual: NOT_FINISHED,
  unknown:
    "We do not recognise this confirmation code. If you just submitted a request, wait a moment and refresh. Otherwise write to founder@axolem.com.",
  error:
    "We could not load the status just now. Your confirmation code is still valid — write to founder@axolem.com if you need a follow-up.",
};

/**
 * Status card for a Meta confirmation code (`?code=` on this page).
 * Fetches `/data-deletion-callback/status`, which reads the status the
 * backend recorded when Meta's request came in.
 */
export function MetaCallbackStatus({ code }: { code: string }) {
  const [lookup, setLookup] = useState<Lookup>("loading");

  useEffect(() => {
    let cancelled = false;
    const url = `/data-deletion-callback/status?code=${encodeURIComponent(code)}`;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error("status lookup failed");
        const body = (await res.json()) as { status?: string };
        if (cancelled) return;
        const status = body.status ?? "";
        setLookup(KNOWN_STATUSES.has(status) ? (status as Lookup) : "unknown");
      })
      .catch(() => {
        if (!cancelled) setLookup("error");
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <section
      data-testid="meta-deletion-status"
      className="mb-8 rounded-lg border border-border bg-muted/40 p-6"
    >
      <h2 className="text-base font-semibold text-foreground">
        Meta deletion request
      </h2>
      <p className="mt-2 text-sm text-foreground/80">
        Confirmation code:{" "}
        <code className="rounded bg-background px-1.5 py-0.5 text-foreground">
          {code}
        </code>
      </p>
      <p className="mt-3 text-sm text-foreground/80">{MESSAGES[lookup]}</p>
    </section>
  );
}
