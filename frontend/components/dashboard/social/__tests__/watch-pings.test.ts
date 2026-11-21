import { beforeEach, describe, expect, it, vi } from "vitest";
import { watchSocialCardPings } from "../social-cards";

const createClient = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => createClient(),
}));

const CARD = "11111111-1111-4111-8111-111111111111";

function fakeClient() {
  let handler: (payload: { new?: { card_id?: string; kind?: string; text?: string; path?: string } }) => void =
    () => undefined;
  const channel = {
    on: vi.fn(
      (
        _event: string,
        filter: { table?: string; filter?: string },
        next: (payload: { new?: { card_id?: string; kind?: string; text?: string; path?: string } }) => void
      ) => {
        expect(filter.table).toBe("social_card_pings");
        expect(filter.filter).toBe(`card_id=eq.${CARD}`);
        handler = next;
        return channel;
      }
    ),
    subscribe: vi.fn((cb: (status: string) => void) => {
      cb("SUBSCRIBED");
      return channel;
    }),
  };
  const client = {
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(async () => "ok"),
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { access_token: "session-token" } } })),
    },
    realtime: {
      setAuth: vi.fn(async () => undefined),
    },
  };
  createClient.mockReturnValue(client);
  return {
    client,
    hear: (payload: { new?: { card_id?: string; kind?: string; text?: string; path?: string } }) => handler(payload),
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
}

describe("watchSocialCardPings", () => {
  beforeEach(() => {
    createClient.mockReset();
  });

  it("sets the login before joining and ignores the words and the path", async () => {
    const live = fakeClient();
    const seen: unknown[] = [];
    const stop = watchSocialCardPings(CARD, (ping) => seen.push(ping), { token: "sheet" });
    await flush();
    const setAuthOrder = live.client.realtime.setAuth.mock.invocationCallOrder[0] ?? 0;
    const channelOrder = live.client.channel.mock.invocationCallOrder[0] ?? 0;
    expect(setAuthOrder).toBeGreaterThan(0);
    expect(setAuthOrder).toBeLessThan(channelOrder);
    live.hear({
      new: { card_id: CARD, kind: "file", text: "room two", path: "secret/cut.mp4" },
    });
    live.hear({ new: { card_id: CARD, kind: "title", text: "Fever reel" } });
    expect(seen).toEqual([{ cardId: CARD, kind: "file" }]);
    expect(JSON.stringify(seen)).not.toContain("room two");
    expect(JSON.stringify(seen)).not.toContain("secret/cut.mp4");
    stop();
  });

  it("does not subscribe for a bad id", () => {
    watchSocialCardPings("9", () => undefined);
    expect(createClient).not.toHaveBeenCalled();
  });
});
