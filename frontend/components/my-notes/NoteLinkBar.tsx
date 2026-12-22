"use client";

import { useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { ExternalLink, Pencil, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hrefFrom, readableHref } from "@/lib/my-notes/links";
import { cn } from "@/lib/utils";

const BAR = "flex min-h-11 items-center gap-1 border-t border-border bg-muted/50 px-2 sm:min-h-9";
const SMALL_BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7";

/** Makes a link of the selected words. With none selected, the address is written in. */
function putLink(editor: Editor, href: string, isNew: boolean): void {
  if (isNew && editor.state.selection.empty) {
    const marks = [{ type: "link", attrs: { href } }];
    editor.commands.insertContent({ type: "text", text: readableHref(href), marks });
  } else editor.chain().extendMarkRange("link").setLink({ href }).run();
}

interface NoteLinkBarProps {
  editor: Editor;
  /** The address is being typed. */
  editing: boolean;
  onEditing: (editing: boolean) => void;
}

/** Sits above the buttons: the address of the link the cursor is in, or a place to type one. */
export function NoteLinkBar({ editor, editing, onEditing }: NoteLinkBarProps) {
  const href = useEditorState({
    editor,
    // Not for a longer selection that only has a link somewhere in it.
    selector: ({ editor: now }) =>
      now.isActive("link") ? (now.getAttributes("link").href as string) : null,
  });
  const finish = () => {
    onEditing(false);
    editor.view.focus();
  };

  if (editing) {
    return (
      <AddressBox
        start={href ?? ""}
        onCancel={finish}
        onSave={(address) => {
          putLink(editor, address, href === null);
          finish();
        }}
      />
    );
  }
  if (!href) return null;
  return (
    <div className={BAR} role="group" aria-label="Link">
      <span className="min-w-0 flex-1 truncate px-1.5 text-xs text-muted-foreground">
        {readableHref(href)}
      </span>
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={SMALL_BUTTON}>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        Open
      </a>
      <button
        type="button"
        aria-label="Change link"
        title="Change link"
        onClick={() => onEditing(true)}
        className={SMALL_BUTTON}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Remove link"
        title="Remove link"
        onClick={() => {
          editor.chain().extendMarkRange("link").unsetLink().run();
          finish();
        }}
        className={SMALL_BUTTON}
      >
        <Unlink className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}

interface AddressBoxProps {
  start: string;
  onSave: (href: string) => void;
  onCancel: () => void;
}

function AddressBox({ start, onSave, onCancel }: AddressBoxProps) {
  const [address, setAddress] = useState(start);
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="border-t border-border bg-muted/50 px-2 py-1"
      onSubmit={(event) => {
        event.preventDefault();
        const href = hrefFrom(address);
        if (href) onSave(href);
        else setWrong(true);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // Only this closes, not the whole pad.
        event.stopPropagation();
        onCancel();
      }}
    >
      <div className="flex items-center gap-1.5">
        <input
          autoFocus
          value={address}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Web address"
          aria-invalid={wrong}
          placeholder="Paste or type a web address"
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setAddress(event.target.value);
            setWrong(false);
          }}
          className={cn(
            "h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-base focus:outline-none focus:ring-2 focus:ring-ring sm:h-7 sm:text-sm",
            wrong && "border-destructive",
          )}
        />
        <Button type="submit" size="sm" className="h-9 sm:h-7">
          {start ? "Save" : "Add link"}
        </Button>
        <button type="button" onClick={onCancel} className={SMALL_BUTTON}>
          Cancel
        </button>
      </div>
      {wrong ? (
        <p role="alert" className="px-1 pt-1 text-xs text-destructive">
          That is not a web address. It looks like example.com/page.
        </p>
      ) : null}
    </form>
  );
}
