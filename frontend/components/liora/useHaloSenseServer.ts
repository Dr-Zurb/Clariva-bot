"use client";

import { useEffect, useState } from "react";

import { getHaloSenseStatus } from "@/lib/liora/api";

/**
 * The server switch. Hidden until the status call says she is on.
 * A failed call stays off. The question is never logged.
 */
export function useHaloSenseServer(token: string, browserOn: boolean): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    if (!browserOn || !token) {
      setEnabled(false);
      return;
    }
    let cancelled = false;
    getHaloSenseStatus(token)
      .then((res) => {
        if (!cancelled) setEnabled(res.data.enabled);
      })
      .catch(() => {
        if (!cancelled) setEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, browserOn]);

  return enabled;
}
