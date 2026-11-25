import { Fragment, type ReactNode } from "react";

/**
 * Light formatting for a Halo Sense reply. React elements only.
 * A library was not added: the set is small, and an HTML string is never built,
 * so a reply cannot become an image, a script, or a link.
 * Doctor messages, drafts, hooks, and notes stay plain text at the call site.
 */

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ul" | "ol"; items: string[] };

function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let lines: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;

  function flushLines() {
    if (lines.length === 0) return;
    blocks.push({ kind: "p", lines });
    lines = [];
  }

  function flushList() {
    if (!list) return;
    blocks.push(list);
    list = null;
  }

  for (const line of text.split("\n")) {
    if (line.trim().length === 0) {
      flushLines();
      flushList();
      continue;
    }
    const bullet = /^(?:-|\*) (.*)$/.exec(line);
    const numbered = /^(\d+)\. (.*)$/.exec(line);
    if (bullet) {
      flushLines();
      if (list?.kind !== "ul") {
        flushList();
        list = { kind: "ul", items: [] };
      }
      list.items.push(bullet[1] ?? "");
      continue;
    }
    if (numbered) {
      flushLines();
      if (list?.kind !== "ol") {
        flushList();
        list = { kind: "ol", items: [] };
      }
      list.items.push(numbered[2] ?? "");
      continue;
    }
    flushList();
    lines.push(line);
  }
  flushLines();
  flushList();
  return blocks;
}

/** `**bold**` and `*italics*` on one line. An unclosed marker stays as typed. */
function inlineNodes(line: string, key: string): ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let plain = "";
  let i = 0;

  function pushPlain() {
    if (plain.length === 0) return;
    nodes.push(plain);
    plain = "";
  }

  while (i < line.length) {
    if (line.startsWith("**", i)) {
      const end = line.indexOf("**", i + 2);
      if (end === -1) {
        plain += "**";
        i += 2;
        continue;
      }
      pushPlain();
      nodes.push(
        <strong key={`${key}-b-${i}`}>{inlineNodes(line.slice(i + 2, end), `${key}-b-${i}`)}</strong>,
      );
      i = end + 2;
      continue;
    }
    if (line.startsWith("*", i)) {
      const end = line.indexOf("*", i + 1);
      if (end === -1) {
        plain += "*";
        i += 1;
        continue;
      }
      pushPlain();
      nodes.push(<em key={`${key}-i-${i}`}>{inlineNodes(line.slice(i + 1, end), `${key}-i-${i}`)}</em>);
      i = end + 1;
      continue;
    }
    plain += line[i];
    i += 1;
  }
  pushPlain();
  return nodes;
}

export function HaloSenseReplyText({ text }: { text: string }) {
  const blocks = blocksOf(text);
  if (blocks.length === 0) return null;
  return (
    <div className="space-y-2 break-words text-foreground">
      {blocks.map((block, index) => {
        if (block.kind === "p") {
          return (
            <p key={index} className="whitespace-pre-wrap">
              {block.lines.map((line, lineIndex) => (
                <Fragment key={lineIndex}>
                  {lineIndex > 0 ? "\n" : null}
                  {inlineNodes(line, `p${index}-${lineIndex}`)}
                </Fragment>
              ))}
            </p>
          );
        }
        const ListTag = block.kind === "ul" ? "ul" : "ol";
        const listClass = block.kind === "ul" ? "list-disc space-y-1 pl-4" : "list-decimal space-y-1 pl-4";
        return (
          <ListTag key={index} className={listClass}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{inlineNodes(item, `${block.kind}${index}-${itemIndex}`)}</li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}
