"use client";

import { useEffect, useRef, useState } from "react";
import { fetchHandoutLinkInfo } from "@/lib/api/handouts";
import { HANDOUT_NAME_MAX } from "@/lib/handouts";
import type { HandoutLinkInfo } from "@/types/handout";

const WAIT_MS = 350;
const isYoutube = (url: string): boolean => /\byoutu(\.be|be\.com)\//i.test(url);

/** A link being added. For a YouTube video, its name and picture come by themselves. */
export function useHandoutLink(token: string) {
  const [url, setUrl] = useState("");
  const [title, setTitleText] = useState("");
  const [info, setInfo] = useState<HandoutLinkInfo | null>(null);
  const [looking, setLooking] = useState(false);
  /** A name the doctor typed is never changed. */
  const typed = useRef(false);

  const link = url.trim();
  useEffect(() => {
    setInfo(null);
    setLooking(false);
    if (!typed.current) setTitleText("");
    if (!isYoutube(link)) return;
    let cancelled = false;
    setLooking(true);
    const timer = setTimeout(() => {
      fetchHandoutLinkInfo(token, link)
        .then(
          (found) => {
            if (cancelled) return;
            setInfo(found);
            if (found.title && !typed.current) {
              setTitleText(found.title.slice(0, HANDOUT_NAME_MAX).trim());
            }
          },
          // It is only a help. The link can be saved without it.
          () => undefined,
        )
        .finally(() => {
          if (!cancelled) setLooking(false);
        });
    }, WAIT_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [token, link]);

  return {
    url,
    link,
    title,
    info,
    looking,
    setUrl,
    setTitle(next: string) {
      typed.current = next.trim().length > 0;
      setTitleText(next);
    },
    clear() {
      typed.current = false;
      setUrl("");
      setTitleText("");
    },
  };
}

export type HandoutLinkDraft = ReturnType<typeof useHandoutLink>;
