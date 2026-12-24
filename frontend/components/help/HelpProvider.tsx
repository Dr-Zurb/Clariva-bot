"use client";

/**
 * Help on every screen of the doctor and the front desk: the form, and the answers.
 * It works without AxoAid (SU-2 in docs/Work/Product plans/liora/v4.md). What is
 * half written stays while the panel is shut and when the screen changes.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listSupportRequests, readSupportReplies } from "@/lib/api/support";
import { rememberedUrgentPhone, rememberUrgentPhone } from "@/lib/support/urgent-phone";
import { screenName } from "@/lib/support/where";
import type { SupportRequest, SupportRequestList } from "@/types/support";
import { HelpContext } from "./help-context";
import { emptyDraft, HelpForm, type HelpDraft } from "./HelpForm";
import { HelpRequests } from "./HelpRequests";

/** In the address of the link we email with an answer. */
const HASH = "#help";
const LOOK_AGAIN_AFTER_MS = 5 * 60 * 1000;

export function HelpProvider({ token, children }: { token: string; children: ReactNode }) {
  const pathname = usePathname();
  const latestToken = useRef(token);
  latestToken.current = token;

  const [tab, setTab] = useState<"ask" | "mine" | null>(null);
  const [list, setList] = useState<SupportRequestList | null>(null);
  const [failed, setFailed] = useState(false);
  /** Answers that were new when the list was opened. They stay marked until it shuts. */
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [draft, setDraft] = useState<HelpDraft>(emptyDraft);
  const [urgentPhone, setUrgentPhone] = useState<string | null>(null);
  const lookedAt = useRef(0);

  const signedIn = token !== "";
  const unread = list?.requests.some((request) => request.unread) ?? false;

  const show = useCallback((next: SupportRequestList) => {
    setList(next);
    setFailed(false);
    setUrgentPhone(next.urgentPhone);
    rememberUrgentPhone(next.urgentPhone);
  }, []);

  const look = useCallback(async () => {
    lookedAt.current = Date.now();
    try {
      show(await listSupportRequests(latestToken.current));
    } catch {
      setFailed(true);
    }
  }, [show]);

  /** Shows the answers, which is also what makes them read. */
  const showMine = useCallback(async () => {
    setTab("mine");
    lookedAt.current = Date.now();
    try {
      const before = await listSupportRequests(latestToken.current);
      const unreadNow = before.requests.filter((request) => request.unread);
      setFresh((now) => new Set([...Array.from(now), ...unreadNow.map(({ id }) => id)]));
      show(unreadNow.length ? await readSupportReplies(latestToken.current) : before);
    } catch {
      setFailed(true);
    }
  }, [show]);

  const open = useCallback(() => {
    // The screen they were on when they began, not the one they send it from.
    setDraft((now) => (now.text === "" ? { ...now, screen: screenName(pathname) } : now));
    if (unread) void showMine();
    else {
      setTab("ask");
      void look();
    }
  }, [look, pathname, showMine, unread]);

  useEffect(() => setUrgentPhone(rememberedUrgentPhone()), []);

  useEffect(() => {
    if (!signedIn) return;
    void look();
    const onFocus = () => {
      if (Date.now() - lookedAt.current > LOOK_AGAIN_AFTER_MS) void look();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [look, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    const openFromLink = () => {
      if (window.location.hash !== HASH) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      void showMine();
    };
    openFromLink();
    window.addEventListener("hashchange", openFromLink);
    return () => window.removeEventListener("hashchange", openFromLink);
  }, [showMine, signedIn]);

  const put = useCallback((request: SupportRequest) => {
    setList((now) => ({
      urgentPhone: now?.urgentPhone ?? null,
      requests: [request, ...(now?.requests ?? []).filter(({ id }) => id !== request.id)],
    }));
  }, []);

  const value = useMemo(() => ({ unread, open }), [open, unread]);

  return (
    <HelpContext.Provider value={value}>
      {children}
      <Sheet
        open={tab !== null}
        onOpenChange={(isOpen) => {
          if (isOpen) return;
          setTab(null);
          setFresh(new Set());
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border px-5 py-4 text-left">
            <SheetTitle>Help</SheetTitle>
            <SheetDescription>
              A person at Axolem reads every message. We aim to answer the same day.
            </SheetDescription>
          </SheetHeader>
          <Tabs
            value={tab ?? "ask"}
            onValueChange={(next) => (next === "mine" ? void showMine() : setTab("ask"))}
            className="flex min-h-0 flex-1 flex-col"
          >
            <TabsList className="mx-5 mt-4 grid grid-cols-2">
              <TabsTrigger value="ask">Ask for help</TabsTrigger>
              <TabsTrigger value="mine">My requests</TabsTrigger>
            </TabsList>
            <TabsContent value="ask" className="m-0 min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <HelpForm
                token={token}
                draft={draft}
                onDraft={setDraft}
                urgentPhone={urgentPhone}
                onSent={put}
                onStartAgain={() => setDraft({ ...emptyDraft(), screen: screenName(pathname) })}
                onSeeRequests={() => void showMine()}
              />
            </TabsContent>
            <TabsContent value="mine" className="m-0 min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <HelpRequests
                token={token}
                requests={list?.requests ?? null}
                failed={failed}
                fresh={fresh}
                onTryAgain={() => void showMine()}
                onChanged={put}
              />
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
    </HelpContext.Provider>
  );
}
