/**
 * Bot check for sign-in (Cloudflare Turnstile).
 *
 * Supabase does the enforcing: with its CAPTCHA switch on, it refuses to send a
 * code or accept a password without a token from here. This file only fetches
 * the token. When no token can be had (script blocked, no network, wrong setup)
 * callers go on without one and let Supabase decide, so the site keeps working
 * while that switch is off.
 *
 * Off unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 */

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Longest wait when Cloudflare asks nothing of the person. */
const QUIET_WAIT_MS = 15_000;
/** Longest wait once the person has a box to tick. */
const TICK_WAIT_MS = 120_000;
/** Below this the normal box does not fit. */
const NORMAL_BOX_WIDTH_PX = 300;

type TurnstileOptions = {
  sitekey: string;
  action: string;
  theme: "light" | "dark";
  size: "flexible" | "compact";
  appearance: "interaction-only";
  "response-field": boolean;
  "retry-interval": number;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": (code?: string) => boolean;
  "unsupported-callback": () => void;
  "before-interactive-callback": () => void;
  "after-interactive-callback": () => void;
};

export type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string | undefined;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Public key, or null when the bot check is off. */
export function getBotCheckSiteKey(): string | null {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
}

let loaderPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const tag = document.createElement("script");
    const fail = () => {
      loaderPromise = null; // the next try loads it again
      tag.remove();
      reject(new Error("Turnstile did not load."));
    };
    tag.src = SCRIPT_SRC;
    tag.async = true;
    tag.onload = () =>
      window.turnstile ? resolve(window.turnstile) : fail();
    tag.onerror = fail;
    document.head.appendChild(tag);
  });
  return loaderPromise;
}

export type BotCheckController = {
  /** Run the check ahead of time, so a token is ready when it is needed. */
  start: () => void;
  /** A fresh single-use token, or undefined when none can be had. Never throws. */
  getToken: () => Promise<string | undefined>;
  dispose: () => void;
};

export function createBotCheck(input: {
  container: HTMLElement;
  siteKey: string;
  theme: "light" | "dark";
  onNeedsTick: (needsTick: boolean) => void;
}): BotCheckController {
  let api: TurnstileApi | null = null;
  let widgetId: string | null = null;
  let starting = false;
  let disposed = false;
  let token: string | null = null;
  /** The last token was handed out, or the last run failed: run again. */
  let needsReset = false;
  let needsTick = false;
  let errors = 0;
  let waiting: ((token?: string) => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function settle(value?: string) {
    clearTimeout(timer);
    const resolve = waiting;
    waiting = null;
    resolve?.(value);
  }

  function armTimer() {
    clearTimeout(timer);
    if (!waiting) return;
    timer = setTimeout(
      () => settle(undefined),
      needsTick ? TICK_WAIT_MS : QUIET_WAIT_MS
    );
  }

  function setNeedsTick(next: boolean) {
    if (disposed || needsTick === next) return;
    needsTick = next;
    input.onNeedsTick(next);
    armTimer();
  }

  function giveUp() {
    needsReset = true;
    settle(undefined);
  }

  function start() {
    if (starting || widgetId || disposed) return;
    starting = true;
    loadTurnstile()
      .then((loaded) => {
        if (disposed) return;
        api = loaded;
        widgetId =
          loaded.render(input.container, {
            sitekey: input.siteKey,
            action: "sign_in",
            theme: input.theme,
            size:
              input.container.clientWidth >= NORMAL_BOX_WIDTH_PX
                ? "flexible"
                : "compact",
            appearance: "interaction-only",
            "response-field": false,
            "retry-interval": 2_000,
            callback: (fresh) => {
              errors = 0;
              setNeedsTick(false);
              if (waiting) {
                needsReset = true;
                settle(fresh);
              } else {
                needsReset = false;
                token = fresh;
              }
            },
            "expired-callback": () => {
              token = null; // Turnstile fetches the next one by itself
            },
            "error-callback": (code) => {
              errors += 1;
              // 110xxx is a wrong key or address: trying again cannot help.
              if (String(code ?? "").startsWith("110") || errors >= 2) giveUp();
              return true;
            },
            "unsupported-callback": giveUp,
            "before-interactive-callback": () => setNeedsTick(true),
            "after-interactive-callback": () => setNeedsTick(false),
          }) ?? null;
        if (!widgetId) giveUp();
      })
      .catch(() => settle(undefined))
      .finally(() => {
        starting = false;
      });
  }

  function getToken(): Promise<string | undefined> {
    if (disposed) return Promise.resolve(undefined);
    if (token) {
      const ready = token;
      token = null;
      needsReset = true;
      return Promise.resolve(ready);
    }
    settle(undefined); // one caller at a time
    return new Promise((resolve) => {
      waiting = resolve;
      armTimer();
      if (!api || !widgetId) {
        start();
      } else if (needsReset) {
        needsReset = false;
        errors = 0;
        api.reset(widgetId);
      }
    });
  }

  function dispose() {
    disposed = true;
    settle(undefined);
    if (api && widgetId) api.remove(widgetId);
    widgetId = null;
  }

  return { start, getToken, dispose };
}
