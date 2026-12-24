"use client";

import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { addToSupportRequest } from "@/lib/api/support";
import type { SupportRequest } from "@/types/support";
import { HELP_TEXT_MAX, helpTextClass } from "./HelpForm";
import { HelpThread } from "./HelpThread";
import { kindLabel, STATUS_LABELS, whenText } from "./help-words";

const STATUS_VARIANTS = { sent: "secondary", seen: "info", done: "success" } as const;

function WriteBack({
  token,
  request,
  onChanged,
}: {
  token: string;
  request: SupportRequest;
  onChanged: (request: SupportRequest) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const [state, setState] = useState<"ready" | "sending" | "failed">("ready");

  if (!draft) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-3"
        onClick={() => setDraft({ id: crypto.randomUUID(), text: "" })}
      >
        {request.status === "done" ? "Still not right? Write back" : "Add something"}
      </Button>
    );
  }
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setState("sending");
        try {
          const text = draft.text.trim();
          onChanged(await addToSupportRequest(token, request.id, { id: draft.id, text }));
          setDraft(null);
          setState("ready");
        } catch {
          setState("failed");
        }
      }}
    >
      <label htmlFor={id} className="sr-only">
        Write to the Axolem team
      </label>
      <textarea
        id={id}
        rows={3}
        autoFocus
        maxLength={HELP_TEXT_MAX}
        value={draft.text}
        placeholder="Leave out patient names."
        onChange={(event) => setDraft({ ...draft, text: event.target.value })}
        className={helpTextClass}
      />
      {state === "failed" ? (
        <p role="alert" className="text-sm text-destructive">
          This did not go. Check your internet and try again.
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={draft.text.trim() === "" || state === "sending"}
        >
          {state === "sending" ? "Sending" : "Send"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function HelpRequests({
  token,
  requests,
  failed,
  fresh,
  onTryAgain,
  onChanged,
}: {
  token: string;
  /** Null until the first look. */
  requests: SupportRequest[] | null;
  failed: boolean;
  fresh: ReadonlySet<string>;
  onTryAgain: () => void;
  onChanged: (request: SupportRequest) => void;
}) {
  if (failed) {
    return (
      <div role="alert" className="space-y-2 text-sm">
        <p className="text-destructive">Your requests could not be loaded.</p>
        <Button type="button" variant="outline" size="sm" onClick={onTryAgain}>
          Try again
        </Button>
      </div>
    );
  }
  if (!requests) return <Skeleton className="h-24 w-full" />;
  if (requests.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nothing here yet. What you send us shows here, with our answer.
      </p>
    );
  }
  /** An answer they have not read must not be further down than they can see. */
  const newAnswersFirst = [
    ...requests.filter(({ id }) => fresh.has(id)),
    ...requests.filter(({ id }) => !fresh.has(id)),
  ];
  return (
    <ul className="space-y-3">
      {newAnswersFirst.map((request) => (
        <li key={request.id} className="space-y-2 rounded-md border border-border px-3 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium">{kindLabel(request.kind)}</p>
              <p className="text-xs text-muted-foreground">
                {whenText(request.createdAt)} · {request.screen}
                {request.hasPhoto ? " · with a photo" : ""}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              {fresh.has(request.id) ? <Badge>New answer</Badge> : null}
              <Badge variant={STATUS_VARIANTS[request.status]}>
                {STATUS_LABELS[request.status]}
              </Badge>
            </div>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm">{request.text}</p>
          <HelpThread messages={request.messages} team="Axolem" clinic="You" />
          <WriteBack token={token} request={request} onChanged={onChanged} />
        </li>
      ))}
    </ul>
  );
}
