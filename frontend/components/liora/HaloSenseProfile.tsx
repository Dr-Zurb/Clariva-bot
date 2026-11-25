"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  addHaloSenseNote,
  clearHaloSenseNotes,
  clearHaloSenseProfile,
  deleteHaloSenseNote,
  editHaloSenseNote,
  getHaloSenseProfile,
  HALO_SENSE_CITY_LIMIT,
  HALO_SENSE_CLAIM_COUNT,
  HALO_SENSE_CLAIM_LIMIT,
  HALO_SENSE_LANGUAGE_COUNT,
  HALO_SENSE_LANGUAGE_LIMIT,
  HALO_SENSE_NOTE_COUNT,
  HALO_SENSE_NOTE_LIMIT,
  listHaloSenseNotes,
  patchHaloSenseProfile,
  type HaloSenseNote,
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
  const [notes, setNotes] = useState<HaloSenseNote[]>([]);
  const [notesStatus, setNotesStatus] = useState<"loading" | "ready" | "error">("loading");
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notesAttempt, setNotesAttempt] = useState(0);
  const [noteDraft, setNoteDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [confirmClearNotes, setConfirmClearNotes] = useState(false);
  const editInputRef = useRef<HTMLInputElement>(null);
  const returnFocusId = useRef<string | null>(null);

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

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setNotesStatus("loading");
    setNotesError(null);
    listHaloSenseNotes(token)
      .then((res) => {
        if (cancelled) return;
        setNotes(res.data.notes);
        setNotesStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setNotesStatus("error");
        setNotesError(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not load notes.`);
      });
    return () => {
      cancelled = true;
    };
  }, [active, token, notesAttempt]);

  useEffect(() => {
    if (editingId) {
      editInputRef.current?.focus();
      return;
    }
    const id = returnFocusId.current;
    if (!id) return;
    returnFocusId.current = null;
    document.getElementById(`halo-sense-edit-${id}`)?.focus();
  }, [editingId]);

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

  async function addNote() {
    const line = noteDraft.trim();
    if (!line || notes.length >= HALO_SENSE_NOTE_COUNT) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await addHaloSenseNote(token, line);
      setNotes((current) => [res.data.note, ...current.filter((note) => note.id !== res.data.note.id)]);
      setNoteDraft("");
      setNotice("Saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not save this.`);
    } finally {
      setBusy(false);
    }
  }

  async function saveNote() {
    if (!editingId) return;
    const line = editingText.trim();
    if (!line) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await editHaloSenseNote(token, editingId, line);
      setNotes((current) => current.map((note) => (note.id === res.data.note.id ? res.data.note : note)));
      setEditingId(null);
      setEditingText("");
      setNotice("Saved.");
      document.getElementById("halo-sense-note")?.focus();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not save this.`);
    } finally {
      setBusy(false);
    }
  }

  function cancelEdit() {
    returnFocusId.current = editingId;
    setEditingId(null);
    setEditingText("");
  }

  async function removeNote(id: string) {
    setBusy(true);
    setNotice(null);
    try {
      await deleteHaloSenseNote(token, id);
      setNotes((current) => current.filter((note) => note.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setEditingText("");
      }
      setNotice("Deleted.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not delete this.`);
    } finally {
      setBusy(false);
    }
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
        <h3 className="font-medium text-foreground">Notes</h3>
        <p className="mt-1 text-muted-foreground">
          A note is one short line about you or your social work. Nothing about a patient, and nothing about anyone&apos;s health.
        </p>
        {notesStatus === "loading" ? <p className="mt-1 text-muted-foreground">Loading notes.</p> : null}
        {notesStatus === "error" ? (
          <div className="mt-1">
            <p role="alert">{notesError}</p>
            <Button type="button" size="sm" className="mt-2" onClick={() => setNotesAttempt((attempt) => attempt + 1)}>
              Try again
            </Button>
          </div>
        ) : null}
        {notesStatus === "ready" && notes.length === 0 ? <p className="mt-1 text-muted-foreground">No notes yet.</p> : null}
        <ul className="mt-1">
          {notesStatus === "ready"
            ? notes.map((note) => (
                <li key={note.id} className="py-1">
                  {editingId === note.id ? (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void saveNote();
                      }}
                    >
                      <label htmlFor={`halo-sense-note-${note.id}`} className="sr-only">
                        Edit note
                      </label>
                      <input
                        ref={editInputRef}
                        id={`halo-sense-note-${note.id}`}
                        value={editingText}
                        maxLength={HALO_SENSE_NOTE_LIMIT}
                        onChange={(event) => setEditingText(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key !== "Escape") return;
                          event.preventDefault();
                          event.stopPropagation();
                          cancelEdit();
                        }}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                      <div className="mt-2 flex gap-2">
                        <Button type="submit" size="sm" disabled={busy || editingText.trim().length === 0}>
                          Save note
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={cancelEdit}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 basis-full break-words">{note.text}</span>
                      <span className="flex shrink-0 gap-1">
                        <Button
                          id={`halo-sense-edit-${note.id}`}
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          aria-label={`Edit ${note.text}`}
                          onClick={() => {
                            setEditingId(note.id);
                            setEditingText(note.text);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          aria-label={`Delete ${note.text}`}
                          onClick={() => void removeNote(note.id)}
                        >
                          Delete
                        </Button>
                      </span>
                    </div>
                  )}
                </li>
              ))
            : null}
        </ul>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void addNote();
          }}
        >
          <label htmlFor="halo-sense-note" className="sr-only">
            Add a note
          </label>
          <input
            id="halo-sense-note"
            value={noteDraft}
            maxLength={HALO_SENSE_NOTE_LIMIT}
            disabled={notesStatus !== "ready"}
            onChange={(event) => setNoteDraft(event.target.value)}
            className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {notes.length} of {HALO_SENSE_NOTE_COUNT}. {noteDraft.length} of {HALO_SENSE_NOTE_LIMIT} on this line.
          </p>
          <Button
            type="submit"
            size="sm"
            className="mt-2"
            disabled={busy || notesStatus !== "ready" || noteDraft.trim().length === 0 || notes.length >= HALO_SENSE_NOTE_COUNT}
          >
            Add note
          </Button>
        </form>
        {confirmClearNotes ? (
          <div className="mt-3">
            <p>Clear every note?</p>
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setNotice(null);
                  clearHaloSenseNotes(token)
                    .then(() => {
                      setNotes([]);
                      setNoteDraft("");
                      setEditingId(null);
                      setEditingText("");
                      setConfirmClearNotes(false);
                      setNotice("Notes cleared.");
                    })
                    .catch((error: unknown) => {
                      setNotice(error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not clear notes.`);
                    })
                    .finally(() => setBusy(false));
                }}
              >
                Clear notes
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmClearNotes(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={notesStatus !== "ready"}
            onClick={() => setConfirmClearNotes(true)}
          >
            Clear notes
          </Button>
        )}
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

      {notice ? (
        <p role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
