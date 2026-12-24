"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { DoctorNameField } from "@/components/auth/DoctorNameField";
import { AgreementTick, TICK_NEEDED } from "@/components/legal/AgreementTick";
import { SpecialtyCombobox } from "@/components/practice-setup/SpecialtyCombobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeSignupProfile } from "@/lib/auth/complete-signup-profile";
import {
  formatDoctorDisplayName,
  stripDoctorPrefix,
} from "@/lib/auth/doctor-name";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * The second sign-up screen (auth-v2 · av2-04), for email and Google alike.
 * Clinic name and specialty are asked for here because the booking link and
 * the starting exam cards are made from them.
 *
 * Outside `(auth)` on purpose — that layout redirects authed users to
 * `/dashboard`. Stamps `user_metadata.profile_completed` (routing-only).
 */
export default function CompleteProfilePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [practiceName, setPracticeName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active) return;
        if (!user) {
          router.replace("/login");
          return;
        }
        if (user.user_metadata?.profile_completed === true) {
          router.replace("/dashboard");
          return;
        }
        const metaName =
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : typeof user.user_metadata?.name === "string"
              ? user.user_metadata.name
              : "";
        setFullName(stripDoctorPrefix(metaName));
        setEmail(user.email ?? "");
        setReady(true);
      } catch {
        if (active) router.replace("/login");
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  function missing(): string | null {
    if (!fullName.trim()) return "Please enter your full name.";
    if (!specialty.trim()) return "Please choose your specialty.";
    if (!practiceName.trim()) return "Please enter your clinic name.";
    if (!agreed) return TICK_NEEDED;
    return null;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const problem = missing();
    setError(problem);
    if (problem) return;

    setLoading(true);
    const saved = await completeSignupProfile({
      fullName,
      specialty,
      practiceName,
    });
    if (saved.ok) {
      router.push("/dashboard/getting-started");
      router.refresh();
      return;
    }
    setError(saved.message);
    setLoading(false);
    if (saved.signedOut) router.replace("/login");
  }

  async function handleOtherAccount() {
    setLoading(true);
    try {
      await createClient().auth.signOut();
      router.replace("/signup");
      router.refresh();
    } catch {
      setError("Could not sign out. Please try again.");
      setLoading(false);
    }
  }

  if (!ready) {
    return (
      <AuthShell>
        <div className="space-y-3 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Loading…
          </h1>
          <p className="text-sm text-muted-foreground" role="status">
            Preparing your profile.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      footer={
        <p>
          {email ? (
            <>
              Signed in as{" "}
              <span className="break-all text-foreground">{email}</span>.{" "}
            </>
          ) : null}
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
            onClick={() => void handleOtherAccount()}
            disabled={loading}
          >
            Use another account
          </button>
        </p>
      }
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Set up your practice
          </h1>
          <p className="text-sm text-muted-foreground">Step 2 of 2</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <DoctorNameField
            id="profile-full-name"
            value={fullName}
            onChange={setFullName}
            disabled={loading}
            aria-describedby={error ? "profile-error" : undefined}
          />
          <div className="space-y-2">
            <Label htmlFor="profile-specialty">Specialty</Label>
            <SpecialtyCombobox
              id="profile-specialty"
              value={specialty}
              onChange={setSpecialty}
              disabled={loading}
              stacked
            />
            <p className="text-xs text-muted-foreground">
              Sets the exam cards you start with. You can change them later.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-practice">Clinic name</Label>
            <Input
              id="profile-practice"
              type="text"
              autoComplete="organization"
              maxLength={200}
              value={practiceName}
              onChange={(e) => setPracticeName(e.target.value)}
              disabled={loading}
              aria-describedby="profile-practice-hint"
            />
            <p
              id="profile-practice-hint"
              className="text-xs text-muted-foreground"
            >
              Shown on your prescriptions and used in your booking link.
            </p>
            {fullName.trim() && !practiceName.trim() ? (
              <button
                type="button"
                className="text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
                onClick={() =>
                  setPracticeName(formatDoctorDisplayName(fullName))
                }
                disabled={loading}
              >
                No clinic name? Use my name
              </button>
            ) : null}
          </div>
          <AgreementTick
            id="profile-agree"
            checked={agreed}
            onChange={setAgreed}
            disabled={loading}
            aria-describedby={error ? "profile-error" : undefined}
          />
          {error && (
            <p
              id="profile-error"
              role="alert"
              className="text-sm text-destructive"
              aria-live="polite"
            >
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Saving…" : "Finish"}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
