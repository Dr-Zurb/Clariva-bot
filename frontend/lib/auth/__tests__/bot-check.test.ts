import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TurnstileApi } from "../bot-check";

type Options = Parameters<TurnstileApi["render"]>[1];

const SCRIPT = 'script[src^="https://challenges.cloudflare.com/turnstile/"]';

function fakeTurnstile() {
  const state: { options: Options | null } = { options: null };
  const api = {
    render: vi.fn((_el: HTMLElement, options: Options) => {
      state.options = options;
      return "widget-1";
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api, options: () => state.options! };
}

/** A fresh module each time: the loader remembers the script between calls. */
async function setup() {
  vi.resetModules();
  const { createBotCheck } = await import("../bot-check");
  const onNeedsTick = vi.fn();
  const check = createBotCheck({
    container: document.createElement("div"),
    siteKey: "site-key",
    theme: "light",
    onNeedsTick,
  });
  return { check, onNeedsTick };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

describe("getBotCheckSiteKey", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off when the key is missing or blank", async () => {
    const { getBotCheckSiteKey } = await import("../bot-check");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", undefined);
    expect(getBotCheckSiteKey()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "  ");
    expect(getBotCheckSiteKey()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", " key ");
    expect(getBotCheckSiteKey()).toBe("key");
  });
});

describe("createBotCheck", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    delete window.turnstile;
  });
  afterEach(() => {
    vi.useRealTimers();
    delete window.turnstile;
    document.querySelectorAll(SCRIPT).forEach((s) => s.remove());
  });

  it("hands out a token that was ready, then runs again for the next", async () => {
    const turnstile = fakeTurnstile();
    window.turnstile = turnstile.api;
    const { check } = await setup();
    check.start();
    await flush();
    turnstile.options().callback("first");
    expect(await check.getToken()).toBe("first");
    expect(turnstile.api.reset).not.toHaveBeenCalled();

    const next = check.getToken();
    expect(turnstile.api.reset).toHaveBeenCalledWith("widget-1");
    turnstile.options().callback("second");
    expect(await next).toBe("second");
    expect(turnstile.api.render).toHaveBeenCalledTimes(1);
  });

  it("never reuses a token it handed to a waiting caller", async () => {
    const turnstile = fakeTurnstile();
    window.turnstile = turnstile.api;
    const { check } = await setup();
    const first = check.getToken();
    await flush();
    turnstile.options().callback("first");
    expect(await first).toBe("first");

    const second = check.getToken();
    expect(turnstile.api.reset).toHaveBeenCalledTimes(1);
    turnstile.options().callback("second");
    expect(await second).toBe("second");
  });

  it("does not hand out an expired token", async () => {
    const turnstile = fakeTurnstile();
    window.turnstile = turnstile.api;
    const { check } = await setup();
    check.start();
    await flush();
    turnstile.options().callback("old");
    turnstile.options()["expired-callback"]();
    const next = check.getToken();
    turnstile.options().callback("new");
    expect(await next).toBe("new");
  });

  it("goes on without a token when the script is blocked, and can load it later", async () => {
    const { check } = await setup();
    const blocked = check.getToken();
    document.querySelector(SCRIPT)!.dispatchEvent(new Event("error"));
    expect(await blocked).toBeUndefined();
    await flush();

    const turnstile = fakeTurnstile();
    const retry = check.getToken();
    window.turnstile = turnstile.api;
    document.querySelector(SCRIPT)!.dispatchEvent(new Event("load"));
    await flush();
    turnstile.options().callback("later");
    expect(await retry).toBe("later");
  });

  it("goes on without a token when nothing comes back for 15 seconds", async () => {
    const { check } = await setup();
    const token = check.getToken();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await token).toBeUndefined();
  });

  it("gives a person with a box to tick two minutes, and says so", async () => {
    const turnstile = fakeTurnstile();
    window.turnstile = turnstile.api;
    const { check, onNeedsTick } = await setup();
    const settled = vi.fn();
    const token = check.getToken();
    void token.then(settled);
    await flush();
    turnstile.options()["before-interactive-callback"]();
    expect(onNeedsTick).toHaveBeenLastCalledWith(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(settled).not.toHaveBeenCalled();
    turnstile.options().callback("ticked");
    expect(await token).toBe("ticked");
    expect(onNeedsTick).toHaveBeenLastCalledWith(false);
  });

  it("stops at once on a wrong key or address, but allows one other error", async () => {
    const turnstile = fakeTurnstile();
    window.turnstile = turnstile.api;
    const { check } = await setup();
    const wrongAddress = check.getToken();
    await flush();
    turnstile.options()["error-callback"]("110200");
    expect(await wrongAddress).toBeUndefined();

    const hiccup = check.getToken();
    turnstile.options()["error-callback"]("300030");
    turnstile.options().callback("after-retry");
    expect(await hiccup).toBe("after-retry");
  });

  it("removes the box and frees a waiting caller when the form goes away", async () => {
    const turnstile = fakeTurnstile();
    window.turnstile = turnstile.api;
    const { check } = await setup();
    const token = check.getToken();
    await flush();
    check.dispose();
    expect(await token).toBeUndefined();
    expect(turnstile.api.remove).toHaveBeenCalledWith("widget-1");
    expect(await check.getToken()).toBeUndefined();
  });
});
