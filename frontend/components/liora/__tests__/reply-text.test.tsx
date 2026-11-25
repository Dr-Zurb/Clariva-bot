import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HaloSenseReplyText } from "@/components/liora/reply-text";

describe("Halo Sense reply text", () => {
  it("keeps a single line break and splits paragraphs on a blank line", () => {
    const { container } = render(<HaloSenseReplyText text={"One\nTwo\n\nThree"} />);
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]?.textContent).toBe("One\nTwo");
    expect(paragraphs[1]?.textContent).toBe("Three");
    expect(container.querySelector("br")).toBeNull();
  });

  it("renders bold and italics, and leaves an unclosed marker as typed", () => {
    const { container } = render(<HaloSenseReplyText text={"See **fees** and *hours*\n**not closed"} />);
    expect(container.querySelector("strong")?.textContent).toBe("fees");
    expect(container.querySelector("em")?.textContent).toBe("hours");
    expect(container.textContent).toContain("**not closed");
    expect(container.querySelectorAll("strong")).toHaveLength(1);
  });

  it("renders bulleted and numbered lists, including bold inside an item", () => {
    const { container } = render(
      <HaloSenseReplyText text={"- Morning\n* **Evening**\n\n1. Fees\n2. Water"} />,
    );
    const bullets = container.querySelector("ul");
    const numbers = container.querySelector("ol");
    expect(bullets?.querySelectorAll("li")).toHaveLength(2);
    expect(bullets?.querySelector("strong")?.textContent).toBe("Evening");
    expect(Array.from(numbers?.querySelectorAll("li") ?? []).map((item) => item.textContent)).toEqual([
      "Fees",
      "Water",
    ]);
  });

  it("shows HTML, a script, a heading, and a fence as text", () => {
    const raw = "<img src=x onerror=alert(1)>\n<script>alert(1)</script>\n# Title\n```js\ncode";
    const { container } = render(<HaloSenseReplyText text={raw} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("h1")).toBeNull();
    expect(container.textContent).toContain("<img src=x onerror=alert(1)>");
    expect(container.textContent).toContain("<script>alert(1)</script>");
    expect(container.textContent).toContain("# Title");
    expect(container.textContent).toContain("```js");
  });
});
