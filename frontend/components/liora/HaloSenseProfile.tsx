"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  clearHaloSenseProfile,
  getHaloSenseProfile,
  HALO_SENSE_CITY_LIMIT,
  HALO_SENSE_CLAIM_COUNT,
  HALO_SENSE_CLAIM_LIMIT,
  HALO_SENSE_LANGUAGE_COUNT,
  HALO_SENSE_LANGUAGE_LIMIT,
  patchHaloSenseProfile,
  type HaloSenseProfile as HaloSenseProfileData,
} from "@/lib/liora/api";
import { HALO_SENSE_NAME } from "@/lib/liora/name";

interface HaloSenseProfileProps {
  token: string;
  active: boolean;
  onBack: () => void;
  onOpenPage: (pageKey: string) => void;
}

const PRACTICE_INFO = "/dashboard/settings/practice-setup/practice-info";

function sameLine(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function HaloSenseProfile({ token, active, onBack, onOpenPage }: HaloSenseProfileProps) {
  const [profile, setProfile] = useState<HaloSenseProfileData | null>(null);
  const [city, setCity] = useState("");
  const [languages, setLanguages] = useState<string[]>([]);
  const [languageDraft, setLanguageDraft] = useState("");
  const [claims, setClaims] = useState<string[]>([]);
  const [claimDraft, setClaimDraft] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!active || loaded) return;
    let cancelled = false;
    getHaloSenseProfile(token)
      .then((res) => {
        if (cancelled) return;
        setProfile(res.data);
        setCity(res.data.city ?? "");
        setLanguages(res.data.languages);
        setClaims(res.data.claims);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not load this.`);
      });
    return () => {
      cancelled = true;
    };
  }, [active, loaded, token]);

  async function save(body: { city?: string | null; languages?: string[]; claims?: string[] }, next?: () => void) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await patchHaloSenseProfile(token, body);
      setProfile(res.data);
      setCity(res.data.city ?? "");
      setLanguages(res.data.languages);
      setClaims(res.data.claims);
      next?.();
      setNotice("Saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not save this.`);
    } finally {
      setBusy(false);
    }
  }

  function addLanguage() {
    const line = languageDraft.trim();
    if (!line || languages.length >= HALO_SENSE_LANGUAGE_COUNT || languages.some((item) => sameLine(item, line))) return;
    void save({ languages: [...languages, line] }, () => setLanguageDraft(""));
  }

  function addClaim() {
    const line = claimDraft.trim();
    if (!line || claims.length >= HALO_SENSE_CLAIM_COUNT || claims.some((item) => sameLine(item, line))) return;
    void save({ claims: [...claims, line] }, () => setClaimDraft(""));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-sm">
      <div>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          Back to chat
        </Button>
        <h2 className="mt-2 text-sm font-semibold text-foreground">What {HALO_SENSE_NAME} knows about you</h2>
        <p className="mt-1 text-muted-foreground">
          {HALO_SENSE_NAME} uses this only when a skill needs it. Chats are not saved.
        </p>
      </div>

      <section>
        <h3 className="font-medium text-foreground">Specialty</h3>
        <p className="mt-1 text-foreground">{profile?.specialty ?? "No specialty yet."}</p>
        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => onOpenPage(PRACTICE_INFO)}>
          Practice setup → Practice info
        </Button>
      </section>

      <section>
        <h3 className="font-medium text-foreground">City</h3>
        {city.trim().length === 0 ? <p className="mt-1 text-muted-foreground">No city yet.</p> : null}
        <label htmlFor="halo-sense-city" className="sr-only">
          City
        </label>
        <input
          id="halo-sense-city"
          value={city}
          maxLength={HALO_SENSE_CITY_LIMIT}
          onChange={(event) => setCity(event.target.value)}
          className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {city.length} of {HALO_SENSE_CITY_LIMIT}
        </p>
        <Button type="button" size="sm" className="mt-2" disabled={busy} onClick={() => void save({ city: city.trim() || null })}>
          Save city
        </Button>
      </section>

      <section>
        <h3 className="font-medium text-foreground">Languages</h3>
        {languages.length === 0 ? <p className="mt-1 text-muted-foreground">No languages yet.</p> : null}
        <ul className="mt-1">
          {languages.map((language) => (
            <li key={language} className="flex items-center justify-between gap-2 py-1">
              <span>{language}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => void save({ languages: languages.filter((item) => item !== language) })}
              >
                Remove {language}
              </Button>
            </li>
          ))}
        </ul>
        <label htmlFor="halo-sense-language" className="sr-only">
          Add a language
        </label>
        <input
          id="halo-sense-language"
          value={languageDraft}
          maxLength={HALO_SENSE_LANGUAGE_LIMIT}
          onChange={(event) => setLanguageDraft(event.target.value)}
          className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {languages.length} of {HALO_SENSE_LANGUAGE_COUNT}. {languageDraft.length} of {HALO_SENSE_LANGUAGE_LIMIT} on this line.
        </p>
        <Button
          type="button"
          size="sm"
          className="mt-2"
          disabled={busy || languageDraft.trim().length === 0 || languages.length >= HALO_SENSE_LANGUAGE_COUNT}
          onClick={addLanguage}
        >
          Add language
        </Button>
      </section>

      <section>
        <h3 className="font-medium text-foreground">Claims you will not make</h3>
        {claims.length === 0 ? <p className="mt-1 text-muted-foreground">No claims yet.</p> : null}
        <ul className="mt-1">
          {claims.map((claim) => (
            <li key={claim} className="flex items-center justify-between gap-2 py-1">
              <span>{claim}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => void save({ claims: claims.filter((item) => item !== claim) })}
              >
                Remove {claim}
              </Button>
            </li>
          ))}
        </ul>
        <label htmlFor="halo-sense-claim" className="sr-only">
          Add a claim
        </label>
        <input
          id="halo-sense-claim"
          value={claimDraft}
          maxLength={HALO_SENSE_CLAIM_LIMIT}
          onChange={(event) => setClaimDraft(event.target.value)}
          className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {claims.length} of {HALO_SENSE_CLAIM_COUNT}. {claimDraft.length} of {HALO_SENSE_CLAIM_LIMIT} on this line.
        </p>
        <Button
          type="button"
          size="sm"
          className="mt-2"
          disabled={busy || claimDraft.trim().length === 0 || claims.length >= HALO_SENSE_CLAIM_COUNT}
          onClick={addClaim}
        >
          Add claim
        </Button>
      </section>

      <section>
        {confirmClear ? (
          <div>
            <p>Clear city, languages, and claims? Specialty stays in Practice info.</p>
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setNotice(null);
                  clearHaloSenseProfile(token)
                    .then((res) => {
                      setProfile(res.data);
                      setCity("");
                      setLanguages([]);
                      setClaims([]);
                      setLanguageDraft("");
                      setClaimDraft("");
                      setConfirmClear(false);
                      setNotice("Cleared.");
                    })
                    .catch((error: unknown) => {
                      setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not clear this.`);
                    })
                    .finally(() => setBusy(false));
                }}
              >
                Clear all
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => setConfirmClear(true)}>
            Clear all
          </Button>
        )}
      </section>

      {notice ? <p>{notice}</p> : null}
    </div>
  );
}
