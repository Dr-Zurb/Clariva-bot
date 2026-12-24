/** What a help request and a crash say about where they came from, and what they leave out. */

import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ sendAppCrash: vi.fn() }));
vi.mock("@/lib/api/support", () => api);

import { crashOf, reportCrash } from "../report-crash";
import { deviceName, isClinicScreen, screenName } from "../where";

const ID = "3f6c1f7e-9a51-4b1e-8c77-0f0f0f0f0f0f";
/** The rules the server holds a crash to (backend support-controller). */
const SCREEN = /^[\p{L}\d &:→'().,/-]{1,80}$/u;
const PLACE = /^(digest:[\w@]{1,40}|_next\/[\w./()[\]%@-]+:\d{1,7}:\d{1,7})$/;

const crash = (name: string, message: string, stack: string) =>
  Object.assign(new Error(message), { name, stack: `${name}: ${message}\n${stack}` });

beforeEach(() => {
  api.sendAppCrash.mockReset();
  api.sendAppCrash.mockResolvedValue(undefined);
});

describe("the screen", () => {
  it("is a name from our own list, with no id in it", () => {
    for (const path of [
      "/dashboard",
      `/dashboard/patients/${ID}`,
      `/dashboard/appointments/${ID}`,
      "/dashboard/settings/practice-setup/services",
      "/dashboard/nowhere",
      "/desk",
      "/desk/today",
      `/desk/visit/${ID}`,
      null,
    ]) {
      const name = screenName(path);
      expect(name).toMatch(SCREEN);
      expect(name).not.toContain(ID.slice(0, 8));
    }
    expect(screenName("/desk/today")).toBe("Front desk: Today");
  });

  it("does not count the patients' pages", () => {
    expect(["/dashboard", "/dashboard/x", "/desk"].every(isClinicScreen)).toBe(true);
    expect(["/r/abc", "/book", "/dashboards", "/admin", null].some(isClinicScreen)).toBe(false);
  });
});

describe("the device", () => {
  const size = { width: 1440, height: 900 };
  it.each([
    ["Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/140.0 Safari/537.36", "Chrome on Windows"],
    ["Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0", "Edge on Windows"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1", "Safari on Mac"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18 like Mac OS X) CriOS/140 Safari/604", "Chrome on iPhone"],
    ["Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36", "Chrome on Android"],
    ["something else", "A browser on a computer"],
  ])("%s", (agent, name) => {
    expect(deviceName(agent, size)).toBe(`${name}, 1440 × 900`);
  });
});

describe("a crash", () => {
  const FRAME = `    at a (https://axolem.com/_next/static/chunks/app/dashboard/page-1a2b.js?v=2:1:234)`;

  it("leaves out the message, the address and everything else in the stack", () => {
    const error = crash("TypeError", "Asha Rao 9876543210 is undefined", FRAME);
    const sent = crashOf(error, `/dashboard/patients/${ID}`);
    expect(sent).toMatchObject({
      kind: "TypeError",
      place: "_next/static/chunks/app/dashboard/page-1a2b.js:1:234",
    });
    expect(sent.place).toMatch(PLACE);
    expect(JSON.stringify(sent)).not.toMatch(/Asha|98765|axolem\.com|3f6c1f7e/);
  });

  it("does not take a message for the kind or the place", () => {
    expect(crashOf(crash("Asha Rao", "x", ""), "/desk")).toMatchObject({
      kind: "Error",
      place: null,
    });
    const digest = Object.assign(new Error("x"), { digest: "1234567" });
    expect(crashOf(digest, "/desk")).toMatchObject({ kind: "ServerError", place: "digest:1234567" });
    const words = Object.assign(new Error("x"), { digest: "Asha Rao 98765" });
    expect(crashOf(words, "/desk").place).toBeNull();
  });

  it("is sent once, and again only if it did not get there", async () => {
    const error = crash("TypeError", "x", FRAME);
    api.sendAppCrash.mockRejectedValueOnce(new Error("offline"));
    expect(await reportCrash("token", error, "/desk")).toBe(false);
    expect(await reportCrash("token", error, "/desk")).toBe(true);
    expect(await reportCrash("token", error, "/desk")).toBe(true);
    expect(api.sendAppCrash).toHaveBeenCalledTimes(2);
  });
});
