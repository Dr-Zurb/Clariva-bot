import { describe, expect, it } from "vitest";

import { takeHaloSenseEvents } from "@/lib/liora/api";

describe("Halo Sense event blocks", () => {
  it("reads a split block in order and keeps the tail", () => {
    const first = takeHaloSenseEvents('event: start\ndata: {"sentAs":"A shorter line"}\n\nevent: text\ndata: {"text":"Post ');
    expect(first.events).toEqual([{ event: "start", sentAs: "A shorter line" }]);
    const second = takeHaloSenseEvents(`${first.rest}twice."}\n\nevent: reply\ndata: {"reply":{"kind":"text","text":"Post twice."},"replaced":true}\n\n`);
    expect(second.events.map((event) => event.event)).toEqual(["text", "reply"]);
    expect(second.events[1]).toMatchObject({
      event: "reply",
      replaced: true,
      reply: { kind: "text", text: "Post twice." },
    });
  });
});
