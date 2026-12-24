"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { kindLabel, urgencyLabel, whenText } from "@/components/help/help-words";
import { listSupportDesk, setDeskBugFixed } from "@/lib/api/support";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import type { DeskBug, DeskRequest } from "@/types/support";
import { type DeskTab, fixingText, inOrder, seenText, tabFor } from "./desk-lists";
import { SupportRequestSheet } from "./SupportRequestSheet";

const TABS: { value: DeskTab; label: string; empty: string }[] = [
  { value: "urgent", label: "Urgent", empty: "Nothing urgent." },
  { value: "messages", label: "Messages", empty: "No questions or complaints." },
  { value: "bugs", label: "Bugs", empty: "No bugs." },
  { value: "ideas", label: "Suggestions", empty: "No suggestions." },
  { value: "done", label: "Done", empty: "Nothing done yet." },
];

/** New crashes and clinics' messages come in while the page is open. */
const REFRESH_MS = 60_000;

function RequestRow({ request, onOpen }: { request: DeskRequest; onOpen: () => void }) {
  const isNew = request.status === "sent";
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span
          aria-hidden
          className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", isNew && "bg-primary")}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className={cn(isNew ? "font-semibold" : "font-medium")}>
              {request.practice ?? "A clinic with no name yet"}
            </span>
            <span className="text-muted-foreground">
              {request.fromDesk ? "Front desk" : "Doctor"}
            </span>
            {request.urgency === "normal" ? (
              <Badge variant="secondary">{kindLabel(request.kind)}</Badge>
            ) : (
              <Badge variant={request.urgency === "stuck" ? "warning" : "destructive"}>
                {urgencyLabel(request.urgency)}
              </Badge>
            )}
            {isNew ? <span className="sr-only">New</span> : null}
          </span>
          <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{request.text}</span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">{whenText(request.askedAt)}</span>
      </button>
    </li>
  );
}

function BugCard({
  bug,
  requests,
  onOpen,
  onFixed,
}: {
  bug: DeskBug;
  requests: DeskRequest[];
  onOpen: (id: string) => void;
  onFixed: () => void;
}) {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");

  async function copy() {
    try {
      await navigator.clipboard.writeText(fixingText(bug));
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied("no"), 2500);
  }

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-sm font-medium">{bug.title}</p>
          <p className="text-xs text-muted-foreground">
            {seenText(bug)}
            {bug.lastSeenAt ? `, last ${whenText(bug.lastSeenAt)}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
            {copied === "yes" ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied === "no" ? "Copy for fixing" : copied === "yes" ? "Copied" : "Could not copy"}
          </Button>
          <Button type="button" size="sm" variant={bug.fixed ? "outline" : "default"} onClick={onFixed}>
            {bug.fixed ? "Not fixed after all" : "Mark fixed"}
          </Button>
        </div>
      </div>
      {bug.details ? (
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
          {bug.details}
        </p>
      ) : null}
      {requests.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {requests.map((request) => (
            <li key={request.id}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 text-xs"
                onClick={() => onOpen(request.id)}
              >
                {request.practice ?? "A clinic with no name yet"}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section>
      {title ? <h2 className="mb-2 text-sm font-medium">{title}</h2> : null}
      <ul className="divide-y divide-border/60 rounded-lg border border-border/60 bg-card">
        {children}
      </ul>
    </section>
  );
}

export function SupportDeskClient({
  token,
  initialRequestId,
}: {
  token: string;
  initialRequestId: string | null;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<DeskTab>("urgent");
  const [openId, setOpenId] = useState<string | null>(initialRequestId);
  const [fixing, setFixing] = useState<DeskBug | null>(null);

  const open = useQuery({
    queryKey: queryKeys.admin.support("open"),
    queryFn: () => listSupportDesk(token, "open"),
    refetchInterval: REFRESH_MS,
  });
  const done = useQuery({
    queryKey: queryKeys.admin.support("done"),
    queryFn: () => listSupportDesk(token, "done"),
    enabled: tab === "done",
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.support() });
  const setFixed = useMutation({
    mutationFn: ({ id, fixed }: { id: string; fixed: boolean }) =>
      setDeskBugFixed(token, id, fixed),
    onSuccess: () => {
      setFixing(null);
      void refresh();
    },
  });

  const shown = tab === "done" ? done : open;
  const requests = inOrder(open.data?.requests ?? []);
  const bugs = open.data?.bugs ?? [];
  /** A report under a bug shows on the bug's card, unless it is urgent. */
  const inTab = (value: DeskTab) =>
    requests.filter((request) => tabFor(request) === value && !(value === "bugs" && request.bugId));
  const countFor = (value: DeskTab) =>
    value === "done" ? 0 : inTab(value).length + (value === "bugs" ? bugs.length : 0);

  const shownBugs = tab === "done" ? (done.data?.bugs ?? []) : tab === "bugs" ? bugs : [];
  const shownRequests = tab === "done" ? (done.data?.requests ?? []) : inTab(tab);
  const waiting = fixing
    ? requests.filter((request) => request.bugId === fixing.id).length
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Which requests">
        {TABS.map(({ value, label }) => {
          const count = countFor(value);
          return (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={tab === value ? "default" : "ghost"}
              aria-pressed={tab === value}
              className="h-8 rounded-md px-2.5 text-xs"
              onClick={() => setTab(value)}
            >
              {label}
              {count > 0 ? ` (${count})` : ""}
            </Button>
          );
        })}
      </div>

      {shown.isLoading ? <Skeleton className="h-32 w-full" /> : null}
      {shown.isError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm"
        >
          <p className="text-destructive">Could not load the help requests.</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => void shown.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {shown.data && shownBugs.length === 0 && shownRequests.length === 0 ? (
        <p className="rounded-md border border-border px-4 py-8 text-center text-sm text-muted-foreground">
          {TABS.find(({ value }) => value === tab)!.empty}
        </p>
      ) : null}
      {shownRequests.length > 0 ? (
        <Group title={tab === "bugs" ? "New reports" : undefined}>
          {shownRequests.map((request) => (
            <RequestRow
              key={request.id}
              request={request}
              onOpen={() => setOpenId(request.id)}
            />
          ))}
        </Group>
      ) : null}
      {shownBugs.length > 0 ? (
        <Group title={tab === "done" ? "Fixed bugs" : "Bugs to fix"}>
          {shownBugs.map((bug) => (
            <BugCard
              key={bug.id}
              bug={bug}
              requests={requests.filter((request) => request.bugId === bug.id)}
              onOpen={setOpenId}
              onFixed={() => {
                setFixed.reset();
                setFixing(bug);
              }}
            />
          ))}
        </Group>
      ) : null}

      <SupportRequestSheet
        key={openId ?? "none"}
        token={token}
        requestId={openId}
        bugs={bugs}
        onClose={() => setOpenId(null)}
        onChanged={() => void refresh()}
      />

      <AlertDialog open={fixing !== null} onOpenChange={(isOpen) => !isOpen && setFixing(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fixing?.fixed ? "Open this bug again?" : "Is this fixed on the live app?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {fixing?.fixed
                ? "Clinics are not told. Tell them yourself on their request."
                : waiting === 0
                  ? "No clinic is waiting on this one, so nobody is told."
                  : `${waiting} open ${waiting === 1 ? "request" : "requests"} will be marked done, and each person told in the app and by email that it is fixed.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {setFixed.isError ? (
            <p role="alert" className="text-sm text-destructive">
              That did not work. Try again.
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={setFixed.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (fixing) setFixed.mutate({ id: fixing.id, fixed: !fixing.fixed });
              }}
            >
              {fixing?.fixed ? "Open it again" : "Yes, it is fixed"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
