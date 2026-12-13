"use client";

import {
  createBotCheck,
  getBotCheckSiteKey,
  type BotCheckController,
} from "@/lib/auth/bot-check";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

export type BotCheckHandle = Pick<BotCheckController, "getToken">;

type BotCheckProps = {
  /** Run on page load so sign-in does not wait. Otherwise runs when asked. */
  eager?: boolean;
  /** Set on pages that stay light in dark mode. */
  theme?: "light" | "dark";
};

/**
 * Cloudflare's bot check for forms that send a code or check a password.
 * Takes no space unless Cloudflare wants a box ticked.
 */
export const BotCheck = forwardRef<BotCheckHandle, BotCheckProps>(
  function BotCheck({ eager = false, theme }, ref) {
    const siteKey = getBotCheckSiteKey();
    const containerRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<BotCheckController | null>(null);
    const [needsTick, setNeedsTick] = useState(false);

    useEffect(() => {
      const container = containerRef.current;
      if (!siteKey || !container) return;
      const controller = createBotCheck({
        container,
        siteKey,
        theme:
          theme ??
          (document.documentElement.classList.contains("dark")
            ? "dark"
            : "light"),
        onNeedsTick: setNeedsTick,
      });
      controllerRef.current = controller;
      if (eager) controller.start();
      return () => {
        controllerRef.current = null;
        controller.dispose();
      };
    }, [siteKey, eager, theme]);

    useImperativeHandle(
      ref,
      () => ({
        getToken: async () => controllerRef.current?.getToken(),
      }),
      []
    );

    if (!siteKey) return null;

    return (
      <div className={needsTick ? "space-y-2" : "!mt-0"}>
        <p
          role="status"
          className={needsTick ? "text-sm text-foreground" : "sr-only"}
        >
          {needsTick ? "Tick the box to continue." : ""}
        </p>
        <div ref={containerRef} />
      </div>
    );
  }
);
