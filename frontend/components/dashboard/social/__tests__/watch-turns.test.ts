import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchSocialCardTurns } from "../social-cards";

const createClient = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => createClient(),
}));

const CARD = "11111111-1111-4111-8111-111111111111";

type StatusHandler = (status: string) => void;

function fakeClient(options?: {
  token?: string | null;
  sessionError?: boolean;
  authError?: boolean;
  onSubscribe?: (report: StatusHandler) => void;
}) {
  const order: string[] = [];
  let report: StatusHandler = () => undefined;
  const channel = {
    on: vi.fn(
      (
        _event: string,
        filter: { event?: string; filter?: string; table?: string },
        handler: () => void
      ) => {
        order.push("listen");
        if (filter.table === "social_card_timeline") channel.rounds = handler;
        else if (filter.table === "social_card_changes") channel.changes = handler;
        else if (filter.table === "social_card_reads") channel.read = handler;
        else if (filter.event === "UPDATE") channel.update = handler;
        else channel.insert = handler;
        expect(filter.filter).toBe(`card_id=eq.${CARD}`);
        return channel;
      }
    ),
    subscribe: vi.fn((cb: StatusHandler) => {
      order.push("subscribe");
      report = cb;
      if (options?.onSubscribe) options.onSubscribe(cb);
      else cb("SUBSCRIBED");
      return channel;
    }),
    insert: null as (() => void) | null,
    update: null as (() => void) | null,
    read: null as (() => void) | null,
    changes: null as (() => void) | null,
    rounds: null as (() => void) | null,
  };
  const removeChannel = vi.fn(async () => "ok" as const);
  const client = {
    channel: vi.fn(() => {
      order.push("channel");
      return channel;
    }),
    removeChannel,
    auth: {
      getSession: vi.fn(async () => {
        order.push("session");
        if (options?.sessionError) throw new Error("session");
        return { data: { session: options?.token ? { access_token: options.token } : null } };
      }),
    },
    realtime: {
      setAuth: vi.fn(async (token: string) => {
        order.push(`auth:${token}`);
        if (options?.authError) throw new Error("auth");
      }),
    },
  };
  createClient.mockReturnValue(client);
  return {
    order,
    channel,
    removeChannel,
    report: () => report,
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
}

describe("watchSocialCardTurns", () => {
  beforeEach(() => {
    createClient.mockReset();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sets the login before it subscribes, and wakes on a new line", async () => {
    const wakes: Array<string | undefined> = [];
    const fake = fakeClient({ token: "session-jwt" });
    const stop = watchSocialCardTurns(
      CARD,
      (reason) => {
        wakes.push(reason);
      },
      { token: "sheet-jwt" }
    );
    await flush();
    expect(fake.order.indexOf("auth:session-jwt")).toBeGreaterThan(-1);
    expect(fake.order.indexOf("auth:session-jwt")).toBeLessThan(fake.order.indexOf("subscribe"));
    expect(wakes).toEqual([undefined]);
    fake.channel.insert?.();
    expect(wakes).toEqual([undefined, undefined]);
    fake.channel.update?.();
    expect(wakes).toEqual([undefined, undefined, "marks"]);
    fake.channel.read?.();
    expect(wakes).toEqual([undefined, undefined, "marks", undefined]);
    fake.channel.changes?.();
    expect(wakes).toEqual([undefined, undefined, "marks", undefined, "changes"]);
    fake.channel.rounds?.();
    expect(wakes).toEqual([undefined, undefined, "marks", undefined, "changes", "rounds"]);
    stop();
    expect(fake.removeChannel).toHaveBeenCalled();
  });

  it("uses the sheet login when the browser session is not ready", async () => {
    const fake = fakeClient({ token: null });
    const stop = watchSocialCardTurns(CARD, () => undefined, { token: "sheet-jwt" });
    await flush();
    expect(fake.order).toContain("auth:sheet-jwt");
    expect(fake.order.indexOf("auth:sheet-jwt")).toBeLessThan(fake.order.indexOf("subscribe"));
    stop();
  });

  it("does not subscribe without a login, and says live is off", async () => {
    const statuses: string[] = [];
    const fake = fakeClient({ token: null });
    const stop = watchSocialCardTurns(CARD, () => undefined, {
      onStatus: (status) => statuses.push(status),
    });
    await flush();
    expect(fake.order).not.toContain("channel");
    expect(statuses.at(-1)).toBe("off");
    stop();
  });

  it("joins again after an error, and waits longer the next time", async () => {
    vi.useFakeTimers();
    const fake = fakeClient({
      token: "session-jwt",
      onSubscribe: (report) => report("CHANNEL_ERROR"),
    });
    const stop = watchSocialCardTurns(CARD, () => undefined, { token: "sheet-jwt" });
    await flush();
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(3);
    stop();
  });

  it("does not join again after the sheet closes during the wait", async () => {
    vi.useFakeTimers();
    const fake = fakeClient({
      token: "session-jwt",
      onSubscribe: (report) => report("TIMED_OUT"),
    });
    const stop = watchSocialCardTurns(CARD, () => undefined);
    await flush();
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);
    stop();
    await vi.advanceTimersByTimeAsync(30_000);
    await flush();
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);
  });

  it("does not subscribe for an id that is not a card", () => {
    const stop = watchSocialCardTurns("9", () => undefined);
    expect(createClient).not.toHaveBeenCalled();
    stop();
  });
});
