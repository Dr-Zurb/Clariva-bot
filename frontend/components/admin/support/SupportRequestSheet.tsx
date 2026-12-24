"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { HELP_TEXT_MAX, helpTextClass } from "@/components/help/HelpForm";
import { HelpThread } from "@/components/help/HelpThread";
import { kindLabel, STATUS_LABELS, urgencyLabel, whenText } from "@/components/help/help-words";
import {
  answerDeskRequest,
  openDeskRequest,
  setDeskRequestBug,
  setDeskRequestDone,
} from "@/lib/api/support";
import type { DeskBug, DeskRequestDetail } from "@/types/support";

const NEW_BUG = "new";

function Answer({
  busy,
  onSend,
}: {
  busy: boolean;
  onSend: (message: { id: string; text: string }) => Promise<boolean>;
}) {
  const id = useId();
  const [draft, setDraft] = useState(() => ({ id: crypto.randomUUID(), text: "" }));
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onSend({ id: draft.id, text: draft.text.trim() })) {
          setDraft({ id: crypto.randomUUID(), text: "" });
        }
      }}
    >
      <Label htmlFor={id}>Your answer</Label>
      <textarea
        id={id}
        rows={4}
        maxLength={HELP_TEXT_MAX}
        value={draft.text}
        onChange={(event) => setDraft({ ...draft, text: event.target.value })}
        className={helpTextClass}
      />
      <p className="text-xs text-muted-foreground">
        This also goes by email, so leave out anything about a patient.
      </p>
      <Button type="submit" size="sm" disabled={busy || draft.text.trim() === ""}>
        Send answer
      </Button>
    </form>
  );
}

function BugPicker({
  request,
  bugs,
  busy,
  onPick,
}: {
  request: DeskRequestDetail;
  bugs: DeskBug[];
  busy: boolean;
  onPick: (bug: { bugId: string | null } | { title: string; details: string }) => Promise<boolean>;
}) {
  const id = useId();
  const [choice, setChoice] = useState(request.bugId ?? "");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const isNew = choice === NEW_BUG;
  const known = bugs.some((bug) => bug.id === request.bugId);
  const unchanged = choice === (request.bugId ?? "");

  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const ok = await onPick(
          isNew ? { title: title.trim(), details: details.trim() } : { bugId: choice || null },
        );
        if (ok) {
          setTitle("");
          setDetails("");
        }
      }}
    >
      <Label htmlFor={`${id}-bug`}>Which bug is it?</Label>
      <select
        id={`${id}-bug`}
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
        className={helpTextClass}
      >
        <option value="">Not a bug, or not sure yet</option>
        <option value={NEW_BUG}>A new bug…</option>
        {request.bugId && !known ? <option value={request.bugId}>A bug marked fixed</option> : null}
        {bugs.map((bug) => (
          <option key={bug.id} value={bug.id}>
            {bug.title}
          </option>
        ))}
      </select>
      {isNew ? (
        <>
          <Label htmlFor={`${id}-title`} className="block pt-2">Name it in a few words</Label>
          <Input
            id={`${id}-title`}
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Label htmlFor={`${id}-details`} className="block pt-2">What goes wrong, in your own words</Label>
          <textarea
            id={`${id}-details`}
            rows={3}
            maxLength={2000}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            className={helpTextClass}
          />
          <p className="text-xs text-muted-foreground">
            You will copy this to get it fixed, so name no patient and no clinic.
          </p>
        </>
      ) : null}
      {unchanged ? null : (
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={busy || (isNew && title.trim() === "")}
        >
          {isNew ? "Save as a bug" : "Save"}
        </Button>
      )}
    </form>
  );
}

export function SupportRequestSheet({
  token,
  requestId,
  bugs,
  onClose,
  onChanged,
}: {
  token: string;
  requestId: string | null;
  bugs: DeskBug[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [request, setRequest] = useState<DeskRequestDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** True when it worked. */
  const run = useCallback(
    async (work: () => Promise<DeskRequestDetail>): Promise<boolean> => {
      setBusy(true);
      setProblem(null);
      try {
        setRequest(await work());
        onChanged();
        return true;
      } catch (error) {
        setProblem((error as Error).message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    // The parent gives a new function each time it draws.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (requestId) void run(() => openDeskRequest(token, requestId));
    // A refreshed sign-in is no reason to open the request again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  return (
    <Sheet open={requestId !== null} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent className="w-full space-y-5 overflow-y-auto sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle>
            {request ? (request.practice ?? "A clinic with no name yet") : "Help request"}
          </SheetTitle>
          <SheetDescription>
            {request
              ? `${request.fromDesk ? "Front desk" : "Doctor"}${request.email ? `, ${request.email}` : ""}`
              : "Opening it"}
          </SheetDescription>
        </SheetHeader>
        {!request && !problem ? <Skeleton className="h-40 w-full" /> : null}
        {request ? (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">{kindLabel(request.kind)}</Badge>
                {request.urgency === "normal" ? null : (
                  <Badge variant={request.urgency === "stuck" ? "warning" : "destructive"}>
                    {urgencyLabel(request.urgency)}
                  </Badge>
                )}
                <Badge variant="outline">{STATUS_LABELS[request.status]}</Badge>
              </div>
              {request.urgency === "other_clinic" ? (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm">
                  This may be a data incident. Some have to be reported within 6 hours. Follow the
                  steps in SECURITY.md now.
                </p>
              ) : null}
              <p className="whitespace-pre-wrap break-words text-sm">{request.text}</p>
              <p className="text-xs text-muted-foreground">
                {whenText(request.createdAt)} · {request.screen} · {request.device} · version{" "}
                {request.version}
              </p>
              {request.photoUrl ? (
                <a href={request.photoUrl} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a private link that runs out */}
                  <img
                    src={request.photoUrl}
                    alt="The photo they added"
                    className="max-h-72 rounded-md border border-border"
                  />
                </a>
              ) : request.hasPhoto ? (
                <p className="text-sm text-muted-foreground">
                  The photo could not be loaded. Open this again.
                </p>
              ) : null}
            </div>
            <HelpThread
              messages={request.messages}
              team="You"
              clinic={request.fromDesk ? "Front desk" : "Doctor"}
            />
          </>
        ) : null}
        {problem ? (
          <div role="alert" className="space-y-2 text-sm text-destructive">
            <p>{problem}</p>
            {!request && requestId ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void run(() => openDeskRequest(token, requestId))}
              >
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}
        {request ? (
          <>
            <Answer
              busy={busy}
              onSend={(message) => run(() => answerDeskRequest(token, request.id, message))}
            />
            {request.kind === "problem" ? (
              <BugPicker
                key={request.bugId ?? "none"}
                request={request}
                bugs={bugs}
                busy={busy}
                onPick={(bug) => run(() => setDeskRequestBug(token, request.id, bug))}
              />
            ) : null}
            <div className="border-t border-border pt-4">
              <Button
                type="button"
                variant={request.status === "done" ? "outline" : "default"}
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    setDeskRequestDone(token, request.id, request.status !== "done"),
                  )
                }
              >
                {request.status === "done" ? "Open it again" : "Done"}
              </Button>
              {request.status === "done" ? null : (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  They see Done. If they need an answer, send it first.
                </p>
              )}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
