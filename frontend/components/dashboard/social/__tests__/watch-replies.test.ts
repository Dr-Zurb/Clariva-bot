import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchReviewReplies } from "../social-cards";

const createClient = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => createClient(),
}));

const CARD = "11111111-1111-4111-8111-111111111111";

function fakeClient() {
  let handler: (payload: { new?: { card_id?: string; writer?: string; text?: string } }) => void =
    () => undefined;
  const channel = {
    on: vi.fn(
      (
        _event: string,
        filter: { filter?: string },
        next: (payload: { new?: { card_id?: string; writer?: string; text?: string } }) => void
      ) => {
        expect(filter.filter).toBe("writer=eq.editor");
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
    hear: (payload: { new?: { card_id?: string; writer?: string; text?: string } }) => handler(payload),
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
}

describe("watchReviewReplies", () => {
  beforeEach(() => {
    createClient.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sets the login before joining and ignores your own line and the words", async () => {
    const live = fakeClient();
    const seen: unknown[] = [];
    const stop = watchReviewReplies("doctor", (reply) => seen.push(reply), { token: "sheet" });
    await flush();
    const setAuthOrder = live.client.realtime.setAuth.mock.invocationCallOrder[0] ?? 0;
    const channelOrder = live.client.channel.mock.invocationCallOrder[0] ?? 0;
    expect(setAuthOrder).toBeGreaterThan(0);
    expect(setAuthOrder).toBeLessThan(channelOrder);
    live.hear({ new: { card_id: CARD, writer: "editor", text: "room two" } });
    live.hear({ new: { card_id: CARD, writer: "doctor", text: "mine" } });
    expect(seen).toEqual([{ cardId: CARD, writer: "editor" }]);
    expect(JSON.stringify(seen)).not.toContain("room two");
    stop();
  });
});
