import { describe, expect, it } from "vitest";
import { cardFileIssue, socialFileIssue } from "@/components/dashboard/social/social-cards";

const video = (megabytes: number) => {
  const file = new File(["x"], "reel.mp4", { type: "video/mp4" });
  Object.defineProperty(file, "size", { value: megabytes * 1024 * 1024 });
  return file;
};

describe("Social video size", () => {
  it("takes 50 MB, the most the Supabase project takes, and no more", () => {
    expect(socialFileIssue(video(50))).toBeNull();
    expect(cardFileIssue(video(50), "reel")).toBeNull();
    expect(socialFileIssue(video(51))).toBe("Video is over 50 MB");
    expect(cardFileIssue(video(51), "reel")).toBe("Video is over 50 MB");
  });
});
