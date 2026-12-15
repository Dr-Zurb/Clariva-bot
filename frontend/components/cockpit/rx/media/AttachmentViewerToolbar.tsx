"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  MoveHorizontal,
  Printer,
  RotateCw,
  Scan,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { MAX_ZOOM, MIN_ZOOM } from "@/lib/cockpit/attachment-viewer";
import { cn } from "@/lib/utils";

const FIELD_CLASS =
  "h-8 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ToolButton({
  label,
  hint = label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  /** Tooltip, when it says more than the label. */
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <IconTooltip label={hint} side="bottom">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn("h-8 w-8", pressed && "bg-accent text-accent-foreground")}
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        aria-pressed={pressed}
      >
        {children}
      </Button>
    </IconTooltip>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-border" />;
}

export interface AttachmentViewerToolbarProps {
  disabled: boolean;
  zoom: number;
  fitsPage: boolean;
  pageIndex: number;
  pageCount: number;
  canFind: boolean;
  findOpen: boolean;
  busy: "print" | "download" | null;
  onZoomStep: (direction: 1 | -1) => void;
  onFitWidth: () => void;
  onFitPage: () => void;
  onRotate: () => void;
  onGoToPage: (pageIndex: number) => void;
  onToggleFind: () => void;
  onDownload: () => void;
  onPrint: () => void;
}

export function AttachmentViewerToolbar({
  disabled,
  zoom,
  fitsPage,
  pageIndex,
  pageCount,
  canFind,
  findOpen,
  busy,
  onZoomStep,
  onFitWidth,
  onFitPage,
  onRotate,
  onGoToPage,
  onToggleFind,
  onDownload,
  onPrint,
}: AttachmentViewerToolbarProps) {
  const percent = `${Math.round(zoom * 100)}%`;
  return (
    <IconTooltipGroup>
      <div
        role="toolbar"
        aria-label="Viewing tools"
        className="flex flex-wrap items-center gap-0.5 rounded-md border border-border/70 px-1 py-0.5"
      >
        <ToolButton
          label="Zoom out"
          hint="Zoom out (−)"
          onClick={() => onZoomStep(-1)}
          disabled={disabled || zoom <= MIN_ZOOM}
        >
          <ZoomOut aria-hidden />
        </ToolButton>
        <span
          className="w-11 text-center text-xs tabular-nums text-foreground"
          aria-live="polite"
          aria-label={`Zoom ${percent}`}
          data-testid="attachment-viewer-zoom"
        >
          {percent}
        </span>
        <ToolButton
          label="Zoom in"
          hint="Zoom in (+)"
          onClick={() => onZoomStep(1)}
          disabled={disabled || zoom >= MAX_ZOOM}
        >
          <ZoomIn aria-hidden />
        </ToolButton>
        <ToolButton
          label="Fit width"
          hint="Fit width (0)"
          onClick={onFitWidth}
          disabled={disabled}
          pressed={!fitsPage && zoom === 1}
        >
          <MoveHorizontal aria-hidden />
        </ToolButton>
        <ToolButton
          label="Fit page"
          hint="Fit whole page"
          onClick={onFitPage}
          disabled={disabled}
          pressed={fitsPage}
        >
          <Scan aria-hidden />
        </ToolButton>
        <ToolButton
          label="Rotate"
          hint="Rotate (R)"
          onClick={onRotate}
          disabled={disabled}
        >
          <RotateCw aria-hidden />
        </ToolButton>
        {pageCount > 1 ? (
          <>
            <Divider />
            <PageField
              pageIndex={pageIndex}
              pageCount={pageCount}
              onGoToPage={onGoToPage}
            />
          </>
        ) : null}
        <span className="ml-auto flex items-center gap-0.5">
          {canFind ? (
            <ToolButton
              label="Find in file"
              onClick={onToggleFind}
              disabled={disabled}
              pressed={findOpen}
            >
              <Search aria-hidden />
            </ToolButton>
          ) : null}
          <ToolButton
            label="Download"
            onClick={onDownload}
            disabled={busy !== null}
          >
            {busy === "download" ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Download aria-hidden />
            )}
          </ToolButton>
          <ToolButton
            label="Print"
            onClick={onPrint}
            disabled={disabled || busy !== null}
          >
            {busy === "print" ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Printer aria-hidden />
            )}
          </ToolButton>
        </span>
      </div>
    </IconTooltipGroup>
  );
}

function PageField({
  pageIndex,
  pageCount,
  onGoToPage,
}: {
  pageIndex: number;
  pageCount: number;
  onGoToPage: (pageIndex: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    const page = Number.parseInt(draft ?? "", 10);
    setDraft(null);
    if (Number.isFinite(page)) {
      onGoToPage(Math.min(pageCount, Math.max(1, page)) - 1);
    }
  };

  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <input
        inputMode="numeric"
        value={draft ?? String(pageIndex + 1)}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, ""))}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
        }}
        aria-label="Go to page"
        className={cn(FIELD_CLASS, "h-7 w-10 px-1 text-center tabular-nums")}
      />
      <span className="whitespace-nowrap tabular-nums">of {pageCount}</span>
    </span>
  );
}

export function AttachmentViewerFindBar({
  query,
  /** Null while the file's words are being read. */
  hasText,
  activeIndex,
  matchCount,
  onQueryChange,
  onStep,
  onClose,
}: {
  query: string;
  hasText: boolean | null;
  activeIndex: number;
  matchCount: number;
  onQueryChange: (query: string) => void;
  onStep: (direction: 1 | -1) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const status =
    hasText === null
      ? "Reading…"
      : !hasText
        ? "This file is a picture, so it has no words to find."
        : !query.trim()
          ? ""
          : matchCount === 0
            ? "Not found"
            : `${activeIndex + 1} of ${matchCount}`;

  return (
    <IconTooltipGroup>
      <div
        role="search"
        className="flex flex-wrap items-center gap-1"
        data-testid="attachment-viewer-find"
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onStep(event.shiftKey ? -1 : 1);
          }}
          placeholder="Find a test or word"
          aria-label="Find in file"
          autoComplete="off"
          spellCheck={false}
          className={cn(FIELD_CLASS, "w-56 max-w-full")}
        />
        <ToolButton
          label="Previous match"
          hint="Previous match (Shift + Enter)"
          onClick={() => onStep(-1)}
          disabled={matchCount === 0}
        >
          <ChevronUp aria-hidden />
        </ToolButton>
        <ToolButton
          label="Next match"
          hint="Next match (Enter)"
          onClick={() => onStep(1)}
          disabled={matchCount === 0}
        >
          <ChevronDown aria-hidden />
        </ToolButton>
        <ToolButton label="Close find" onClick={onClose}>
          <X aria-hidden />
        </ToolButton>
        <span aria-live="polite" className="text-xs text-muted-foreground">
          {status}
        </span>
      </div>
    </IconTooltipGroup>
  );
}

/** Asks for a locked PDF's password. It stays in this popup and is never saved. */
export function AttachmentViewerPasswordForm({
  wrong,
  busy,
  onSubmit,
}: {
  wrong: boolean;
  busy: boolean;
  onSubmit: (password: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      className="mx-auto flex max-w-sm flex-col gap-2 px-3 py-10"
      onSubmit={(event) => {
        event.preventDefault();
        // Keep the submit out of the prescription form behind the popup.
        event.stopPropagation();
        if (value) onSubmit(value);
      }}
    >
      <label className="text-sm text-foreground">
        This PDF needs a password.
        <input
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={wrong}
          className={cn(FIELD_CLASS, "mt-2 block w-full")}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Labs often print it on the bill or in their message. It is not saved.
      </p>
      {wrong ? (
        <p role="alert" className="text-xs text-destructive">
          That password did not open the file.
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={!value || busy}>
        {busy ? "Opening…" : "Open"}
      </Button>
    </form>
  );
}
