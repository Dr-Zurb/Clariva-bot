"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useDashboardLiveFocus } from "@/components/layout/DashboardLiveFocusContext";
import { AgreementTick, TICK_NEEDED } from "@/components/legal/AgreementTick";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  agreeLater,
  agreeToTerms,
  fetchAgreementStatus,
  type AgreementStatus,
} from "@/lib/api/agreements";
import { isCockpitAppointmentPath } from "@/lib/dashboard/cockpit-path";
import { legalDate, PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal/versions";

const LATER_KEY = "axolem.agreement.later";

/** "Later" hides the box until tomorrow on this device. */
function laterToday(): string {
  return `${TERMS_VERSION}|${PRIVACY_VERSION}|${new Date().toDateString()}`;
}

function choseLaterToday(): boolean {
  try {
    return localStorage.getItem(LATER_KEY) === laterToday();
  } catch {
    return false;
  }
}

function isVisitPath(pathname: string | null): boolean {
  return (
    isCockpitAppointmentPath(pathname) || (pathname?.startsWith("/dashboard/consult/") ?? false)
  );
}

/**
 * Asks a doctor who already has an account to agree, once for each version.
 *
 * It stays out of the way of care: it never opens on a visit or during a live
 * consult, and if the server cannot answer it does not open at all. When a
 * save fails, "Later" comes back, so a fault of ours never locks a doctor out.
 */
export function AgreementGate({ token }: { token: string }) {
  const pathname = usePathname();
  const { liveFocus } = useDashboardLiveFocus();
  const [status, setStatus] = useState<AgreementStatus | null>(null);
  const [hidden, setHidden] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchAgreementStatus(token)
      .then((next) => {
        if (!active) return;
        setStatus(next);
        setHidden(next.canChooseLater && choseLaterToday());
      })
      .catch(() => {
        // No answer means no box. The doctor is asked next time.
      });
    return () => {
      active = false;
    };
  }, [token]);

  const open =
    status !== null && !status.agreed && !hidden && !liveFocus && !isVisitPath(pathname);

  async function agree() {
    if (!ticked) {
      setError(TICK_NEEDED);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setStatus(await agreeToTerms(token));
    } catch (err) {
      setSaveFailed(true);
      setError(
        (err as { status?: number }).status === 409 && err instanceof Error
          ? err.message
          : "Could not save this. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function later() {
    try {
      localStorage.setItem(LATER_KEY, laterToday());
    } catch {
      // The box is asked again on the next load.
    }
    setHidden(true);
    // Starts the 14 days. If it fails, they start the next time.
    agreeLater(token).catch(() => undefined);
  }

  return (
    <AlertDialog open={open}>
      <AlertDialogContent onEscapeKeyDown={(event) => event.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Please read and agree</AlertDialogTitle>
          <AlertDialogDescription>
            Our Terms of Service and Privacy Policy were updated on {legalDate(TERMS_VERSION)}. They
            say how we look after your patients&apos; data.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AgreementTick
          id="agreement-gate-tick"
          checked={ticked}
          onChange={(next) => {
            setTicked(next);
            if (next) setError(null);
          }}
          disabled={busy}
          aria-describedby={error ? "agreement-gate-error" : undefined}
        />
        {error ? (
          <p id="agreement-gate-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {status?.laterUntil && status.canChooseLater ? (
          <p className="text-xs text-muted-foreground">
            You can choose Later until {legalDate(status.laterUntil.slice(0, 10))}.
          </p>
        ) : null}

        <AlertDialogFooter>
          {status?.canChooseLater || saveFailed ? (
            <Button
              type="button"
              variant="outline"
              className="mt-2 sm:mt-0"
              onClick={later}
              disabled={busy}
            >
              Later
            </Button>
          ) : null}
          <Button type="button" onClick={() => void agree()} disabled={busy}>
            {busy ? "Saving…" : "Agree and continue"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
