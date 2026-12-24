"use client";

import { useEffect, useId, useState } from "react";
import { Check, ImagePlus, Loader2, Phone, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { saveSupportPhoto, sendSupportRequest } from "@/lib/api/support";
import { shrinkPicture } from "@/lib/shrink-picture";
import { APP_VERSION, deviceName } from "@/lib/support/where";
import type { SupportKind, SupportRequest, SupportUrgency } from "@/types/support";
import { CONTACT_EMAIL, DO_NOW, KINDS, URGENCIES } from "./help-words";

export const HELP_TEXT_MAX = 4000;

export interface HelpDraft {
  id: string;
  kind: SupportKind | null;
  urgency: SupportUrgency | null;
  text: string;
  photo: Blob | null;
  screen: string;
  /** The words are with us. "photo-failed": the photo is not. */
  sent: "no" | "yes" | "photo-failed";
}

export const emptyDraft = (): HelpDraft => ({
  id: crypto.randomUUID(),
  kind: null,
  urgency: null,
  text: "",
  photo: null,
  screen: "",
  sent: "no",
});

export const helpTextClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

function Choices<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{title}</legend>
      <RadioGroup
        value={value ?? ""}
        onValueChange={(next) => onChange(next as T)}
        className="gap-0 overflow-hidden rounded-md border border-border"
      >
        {options.map((option) => (
          <label
            key={option.value}
            htmlFor={`${id}-${option.value}`}
            className="flex cursor-pointer items-center gap-2.5 border-b border-border px-3 py-2.5 text-sm last:border-b-0 hover:bg-muted/50 has-[[data-state=checked]]:bg-primary/5"
          >
            <RadioGroupItem id={`${id}-${option.value}`} value={option.value} />
            {option.label}
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

function PhotoPicker({
  photo,
  onPhoto,
}: {
  photo: Blob | null;
  onPhoto: (photo: Blob | null) => void;
}) {
  const id = useId();
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    if (!photo) return setUrl(null);
    const made = URL.createObjectURL(photo);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [photo]);

  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      onPhoto((await shrinkPicture(file)).blob);
      setProblem(false);
    } catch {
      setProblem(true);
    }
  }

  return (
    <div>
      {url ? (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture that is only on this screen */}
          <img
            src={url}
            alt="The photo you added"
            className="h-16 w-24 rounded border border-border object-cover"
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => onPhoto(null)}>
            <X aria-hidden /> Remove photo
          </Button>
        </div>
      ) : (
        <>
          <input
            id={id}
            type="file"
            accept="image/*"
            className="peer sr-only"
            onChange={(event) => {
              void pick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <label
            htmlFor={id}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted/50 peer-focus-visible:ring-2 peer-focus-visible:ring-ring"
          >
            <ImagePlus className="h-4 w-4" aria-hidden /> Add a photo (optional)
          </label>
        </>
      )}
      <p className="mt-1.5 text-xs text-muted-foreground">
        Cover patient names and phone numbers first.
      </p>
      {problem ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          That file could not be opened as a photo. Try another one.
        </p>
      ) : null}
    </div>
  );
}

function DoNow({ urgency, phone }: { urgency: SupportUrgency; phone: string | null }) {
  const advice = DO_NOW[urgency];
  if (!advice) return null;
  return (
    <div
      role="status"
      className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm"
    >
      <p className="flex gap-2">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
        <span>{advice}</span>
      </p>
      {phone ? (
        <a
          href={`tel:${phone.replace(/ /g, "")}`}
          className="mt-2 inline-flex items-center gap-2 font-medium text-primary underline-offset-2 hover:underline"
        >
          <Phone className="h-4 w-4" aria-hidden /> Call us: {phone}
        </a>
      ) : null}
    </div>
  );
}

export function HelpForm({
  token,
  draft,
  onDraft,
  urgentPhone,
  onSent,
  onStartAgain,
  onSeeRequests,
}: {
  token: string;
  draft: HelpDraft;
  onDraft: (change: (draft: HelpDraft) => HelpDraft) => void;
  urgentPhone: string | null;
  onSent: (request: SupportRequest) => void;
  onStartAgain: () => void;
  onSeeRequests: () => void;
}) {
  const textId = useId();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const change = (part: Partial<HelpDraft>) => onDraft((now) => ({ ...now, ...part }));
  const kind = KINDS.find(({ value }) => value === draft.kind);
  const urgency = draft.kind === "problem" ? draft.urgency : "normal";
  /** A photo would carry the other clinic's patients. */
  const photo = urgency === "other_clinic" ? null : draft.photo;
  const ready = draft.kind !== null && urgency !== null && draft.text.trim() !== "";

  async function sendPhoto(): Promise<void> {
    if (!photo) return change({ sent: "yes" });
    try {
      await saveSupportPhoto(token, draft.id, photo);
      change({ sent: "yes" });
    } catch {
      change({ sent: "photo-failed" });
    }
  }

  async function send() {
    if (!ready || sending) return;
    setSending(true);
    setProblem(null);
    try {
      const request = await sendSupportRequest(token, {
        id: draft.id,
        kind: draft.kind!,
        urgency: urgency!,
        text: draft.text.trim(),
        screen: draft.screen,
        device: deviceName(),
        version: APP_VERSION,
      });
      onSent({ ...request, hasPhoto: photo !== null });
      await sendPhoto();
    } catch (error) {
      const status = (error as { status?: number }).status;
      setProblem(
        status === 429
          ? (error as Error).message
          : `This did not go. Check your internet and try again. If it still fails, email ${CONTACT_EMAIL}.`,
      );
    } finally {
      setSending(false);
    }
  }

  if (draft.sent !== "no") {
    return (
      <div className="space-y-4">
        <div role="status" className="rounded-md border border-border bg-muted/40 px-4 py-4">
          <p className="flex items-center gap-2 font-medium">
            <Check className="h-4 w-4 text-success" aria-hidden /> Sent to the Axolem team
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            The answer comes here and to your email.
          </p>
        </div>
        {urgency ? <DoNow urgency={urgency} phone={urgentPhone} /> : null}
        {draft.sent === "photo-failed" ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
            The photo did not go. Your message did.
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sending}
              onClick={async () => {
                setSending(true);
                await sendPhoto();
                setSending(false);
              }}
            >
              Send the photo again
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onSeeRequests}>
            See my requests
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onStartAgain}>
            Ask something else
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <Choices
        title="What is it about?"
        options={KINDS}
        value={draft.kind}
        onChange={(value) => change({ kind: value })}
      />
      {draft.kind === "problem" ? (
        <Choices
          title="How bad is it?"
          options={URGENCIES}
          value={draft.urgency}
          onChange={(value) => change({ urgency: value })}
        />
      ) : null}
      {urgency ? <DoNow urgency={urgency} phone={urgentPhone} /> : null}
      {kind ? (
        <>
          <div>
            <Label htmlFor={textId}>{kind.ask}</Label>
            <textarea
              id={textId}
              rows={5}
              maxLength={HELP_TEXT_MAX}
              value={draft.text}
              onChange={(event) => change({ text: event.target.value })}
              className={`mt-1.5 ${helpTextClass}`}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Leave out patient names. &ldquo;The 10:30 visit today&rdquo; is enough.
            </p>
          </div>
          {urgency === "other_clinic" ? null : (
            <PhotoPicker photo={draft.photo} onPhoto={(next) => change({ photo: next })} />
          )}
        </>
      ) : null}
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
      {kind ? (
        <div className="space-y-2">
          <Button type="submit" className="w-full" disabled={!ready || sending}>
            {sending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {sending ? "Sending" : "Send"}
          </Button>
          <p className="text-xs text-muted-foreground">
            We also get the screen you were on ({draft.screen}) and your device.
          </p>
        </div>
      ) : null}
    </form>
  );
}
