"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CHART_COMBOBOX_INPUT_CLASS } from "@/components/ehr/chart/chart-chip-styles";
import { cn } from "@/lib/utils";

export interface ChartCatalogOption {
  value: string;
  label: string;
  /** Secondary line, such as the generic beside a brand the patient typed. */
  hint?: string;
}

/** A row above the catalog: something this doctor uses often, or saved. */
export interface ChartCatalogExtraOption {
  id: string;
  label: string;
  /** Muted text after the label, cut short when it does not fit. */
  detail?: string;
  /** Small pill on the right. */
  badge?: string;
  /** The catalog row this stands for. That row is then left out below. */
  catalogValue?: string;
  /** Shows a × that removes the suggestion. */
  clearable?: boolean;
  /** Enter skips this row until the doctor moves to it, so typing never picks it. */
  pickOnly?: boolean;
}

const NO_EXTRA_OPTIONS: readonly ChartCatalogExtraOption[] = [];

export type ChartCatalogCommit =
  | { kind: "catalog"; value: string; label: string }
  | { kind: "custom"; text: string };

type ComboboxRow =
  | { kind: "extra"; option: ChartCatalogExtraOption }
  | { kind: "catalog"; value: string; label: string; hint?: string }
  | { kind: "custom"; text: string };

function buildRows(
  extras: readonly ChartCatalogExtraOption[],
  filtered: ChartCatalogOption[],
  query: string,
  resolveCatalog: (query: string) => string | undefined,
  allowCustom: boolean,
): ComboboxRow[] {
  const trimmed = query.trim();
  const catalogMatch = trimmed ? resolveCatalog(trimmed) : undefined;
  const rows: ComboboxRow[] = extras.map((option) => ({ kind: "extra", option }));
  const offered = new Set(extras.map((option) => option.catalogValue));
  for (const opt of filtered) {
    if (offered.has(opt.value)) continue;
    rows.push({
      kind: "catalog",
      value: opt.value,
      label: opt.label,
      ...(opt.hint ? { hint: opt.hint } : {}),
    });
  }
  if (allowCustom && trimmed && !catalogMatch) {
    rows.push({ kind: "custom", text: trimmed });
  }
  return rows;
}

/**
 * Enter takes the row the doctor typed in full, so "cbc" is never pre-empted by
 * a template that only starts with "CBC". A short name is weaker than that: "anc"
 * takes the doctor's own "ANC Package" over Absolute neutrophil count. Otherwise
 * it takes the first row. Rows marked `pickOnly` are never the default.
 */
function defaultRowIndex(
  rows: readonly ComboboxRow[],
  typed: string,
  exactValue: string | undefined,
  exactOnly: boolean,
): number {
  const first = rows.findIndex((row) => row.kind !== "extra" || !row.option.pickOnly);
  if (!exactValue || (!exactOnly && rows[first]?.kind !== "extra")) return first;
  const idx = rows.findIndex((row) =>
    row.kind === "extra"
      ? row.option.catalogValue === exactValue
      : row.kind === "catalog" && row.value === exactValue,
  );
  if (idx < 0) return exactOnly ? idx : first;
  const query = typed.toLowerCase();
  const labelAt = (i: number) => {
    const row = rows[i];
    if (row?.kind === "extra") return row.option.label.toLowerCase();
    return row?.kind === "catalog" ? row.label.toLowerCase() : "";
  };
  const onlyShortName = labelAt(idx) !== query;
  const ownRowFits = rows[first]?.kind === "extra" && labelAt(first).startsWith(query);
  return onlyShortName && ownRowFits ? first : idx;
}

export interface ChartCatalogComboboxProps {
  inputId: string;
  testId?: string;
  placeholder: string;
  /** Accessible name when no visible label is wired via htmlFor. */
  ariaLabel?: string;
  disabled?: boolean;
  /** Catalog entries still available to pick (typically excludes already-added). */
  catalogOptions: ChartCatalogOption[];
  filterCatalog: (options: ChartCatalogOption[], query: string) => ChartCatalogOption[];
  resolveCatalog: (query: string) => string | undefined;
  customLabel?: (text: string) => string;
  /**
   * For a box that only finds things and never adds the typed words themselves.
   * Shown in the list when nothing fits. Enter then does nothing.
   */
  noMatchText?: string;
  onCommit: (payload: ChartCatalogCommit) => void;
  /** Rows shown above the catalog for the current text. The caller does the matching. */
  extraOptions?: readonly ChartCatalogExtraOption[];
  onSelectExtra?: (id: string) => void;
  onClearExtra?: (id: string) => void;
  /**
   * When the typed name is a catalog row the caller has left out because it is
   * already picked, Enter reports that row instead of taking a similar one.
   */
  exactMatchOnEnter?: boolean;
  /** Fired as the patient types, so a remote catalog can replace `catalogOptions`. */
  onQueryChange?: (query: string) => void;
  /**
   * When true (e.g. AI / near-miss suggest panel is open), close the list and
   * forward Enter / Escape to the overlay instead of committing from the input.
   */
  suggestOverlayActive?: boolean;
  onSuggestEnter?: () => void;
  onSuggestEscape?: () => void;
  /** When true, focus the input (e.g. parent + Add clicked). */
  focusRequest?: boolean;
  onFocusRequestHandled?: () => void;
}

export function ChartCatalogCombobox({
  inputId,
  testId,
  placeholder,
  ariaLabel,
  disabled,
  catalogOptions,
  filterCatalog,
  resolveCatalog,
  customLabel = (text) => `Add "${text}"`,
  noMatchText,
  onCommit,
  extraOptions = NO_EXTRA_OPTIONS,
  onSelectExtra,
  onClearExtra,
  exactMatchOnEnter = false,
  onQueryChange,
  suggestOverlayActive = false,
  onSuggestEnter,
  onSuggestEscape,
  focusRequest,
  onFocusRequestHandled,
}: ChartCatalogComboboxProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  /** Null until the doctor moves the highlight, so the default row can follow the text. */
  const [movedTo, setHighlighted] = useState<number | null>(null);
  /** The row last reached with the arrow keys. */
  const [keyRow, setKeyRow] = useState<number | null>(null);

  const allowCustom = noMatchText === undefined;
  const trimmedQuery = query.trim();
  const filteredOptions = useMemo(
    () => filterCatalog(catalogOptions, query),
    [catalogOptions, filterCatalog, query],
  );
  const rows = useMemo(
    () => buildRows(extraOptions, filteredOptions, query, resolveCatalog, allowCustom),
    [allowCustom, extraOptions, filteredOptions, query, resolveCatalog],
  );
  const defaultIndex = useMemo(
    () =>
      defaultRowIndex(
        rows,
        trimmedQuery,
        trimmedQuery ? resolveCatalog(trimmedQuery) : undefined,
        exactMatchOnEnter,
      ),
    [exactMatchOnEnter, resolveCatalog, rows, trimmedQuery],
  );
  const highlighted = Math.min(movedTo ?? defaultIndex, Math.max(0, rows.length - 1));

  useEffect(() => {
    if (!focusRequest) return;
    inputRef.current?.focus();
    setOpen(true);
    onFocusRequestHandled?.();
  }, [focusRequest, onFocusRequestHandled]);

  useEffect(() => {
    if (!suggestOverlayActive) return;
    setOpen(false);
    setQuery("");
    setHighlighted(null);
  }, [suggestOverlayActive]);

  const finishCommit = useCallback(() => {
    setQuery("");
    setHighlighted(null);
    setOpen(false);
    onQueryChange?.("");
  }, [onQueryChange]);

  const commitRow = useCallback(
    (row: ComboboxRow) => {
      if (row.kind === "extra") {
        onSelectExtra?.(row.option.id);
      } else if (row.kind === "catalog") {
        onCommit({ kind: "catalog", value: row.value, label: row.label });
      } else {
        onCommit({ kind: "custom", text: row.text });
      }
      finishCommit();
    },
    [finishCommit, onCommit, onSelectExtra],
  );

  const tryCommitOnEnter = useCallback(
    (shiftKey: boolean) => {
      const trimmed = query.trim();
      // In an empty box Enter only takes a row the doctor moved to, never the first
      // one or one the pointer happens to rest on.
      const movedByKey = open && movedTo !== null && movedTo === keyRow;
      if (!trimmed) {
        const row = movedByKey ? rows[movedTo] : undefined;
        if (row) commitRow(row);
        return;
      }
      if (!allowCustom && rows.length === 0) return;
      if (shiftKey && allowCustom) {
        onCommit({ kind: "custom", text: trimmed });
        finishCommit();
        return;
      }
      if (highlighted >= 0 && highlighted < rows.length) {
        commitRow(rows[highlighted]!);
        return;
      }
      const catalogMatch = resolveCatalog(trimmed);
      if (catalogMatch) {
        const label =
          catalogOptions.find((opt) => opt.value === catalogMatch)?.label ?? catalogMatch;
        onCommit({ kind: "catalog", value: catalogMatch, label });
        finishCommit();
        return;
      }
      onCommit({ kind: "custom", text: trimmed });
      finishCommit();
    },
    [
      allowCustom,
      catalogOptions,
      commitRow,
      finishCommit,
      highlighted,
      keyRow,
      movedTo,
      onCommit,
      open,
      query,
      resolveCatalog,
      rows,
    ],
  );

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const el = containerRef.current;
      if (el && !el.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
        setHighlighted(null);
        onQueryChange?.("");
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onQueryChange, open]);

  /** For the arrow keys. A long list scrolls along; a resting pointer never scrolls it. */
  const moveTo = (index: number) => {
    setHighlighted(index);
    setKeyRow(index);
    listRef.current?.children[index]?.scrollIntoView?.({ block: "nearest" });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (suggestOverlayActive) {
      if (e.key === "Enter") {
        e.preventDefault();
        onSuggestEnter?.();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onSuggestEscape?.();
        return;
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setQuery("");
      setHighlighted(null);
      onQueryChange?.("");
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      tryCommitOnEnter(e.shiftKey);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlighted(null);
        return;
      }
      if (rows.length > 0) moveTo(Math.min(highlighted + 1, rows.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length > 0) moveTo(Math.max(highlighted - 1, 0));
    }
  };

  const showDropdown =
    !suggestOverlayActive && open && (rows.length > 0 || trimmedQuery.length > 0);

  return (
    <div ref={containerRef} className="relative min-w-0">
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={showDropdown}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        disabled={disabled}
        value={query}
        placeholder={placeholder}
        data-testid={testId}
        onChange={(e) => {
          if (suggestOverlayActive) return;
          setQuery(e.target.value);
          onQueryChange?.(e.target.value);
          setOpen(true);
          setHighlighted(null);
        }}
        onFocus={() => {
          if (!disabled && !suggestOverlayActive) setOpen(true);
        }}
        onBlur={(e) => {
          // Tab (or any focus move) to another control closes the list, so it
          // never sits over the fields below (prescribe-pad pad-13). The typed
          // text stays. A click on a list row moves no focus to a control
          // (`relatedTarget` is null), so picking a row still works; a click
          // elsewhere is handled by the outside-mousedown listener.
          const next = e.relatedTarget;
          if (next instanceof Node && !containerRef.current?.contains(next)) {
            setOpen(false);
          }
        }}
        onClick={() => {
          // Input may still be focused after a commit that closed the list;
          // click must reopen even when onFocus does not fire.
          if (!disabled && !suggestOverlayActive) setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          CHART_COMBOBOX_INPUT_CLASS,
          showDropdown && "rounded-b-none border-b-transparent border-primary/30 shadow-sm",
        )}
      />
      {showDropdown && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-50 max-h-52 overflow-auto rounded-b-md border border-t-0 border-border bg-popover py-1 text-xs shadow-lg"
        >
          {rows.length === 0 && noMatchText ? (
            <li
              role="option"
              aria-selected={false}
              aria-disabled="true"
              className="px-3 py-2 text-muted-foreground"
            >
              {noMatchText}
            </li>
          ) : null}
          {rows.map((row, index) => {
            const active = index === highlighted;
            if (row.kind === "extra") {
              const { id, label, detail, badge, clearable, pickOnly } = row.option;
              const last = rows[index + 1]?.kind === "catalog";
              return (
                <li
                  key={`extra-${id}`}
                  role="option"
                  aria-selected={active}
                  data-testid="chart-catalog-extra-option"
                  className={cn(
                    "flex cursor-pointer items-center gap-2 px-3 py-2",
                    last && "border-b border-border/60",
                    active ? "bg-primary/10" : pickOnly && "hover:bg-muted/50",
                  )}
                  onMouseEnter={() => {
                    // A resting pointer must not turn Enter into this template.
                    if (!pickOnly) setHighlighted(index);
                  }}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commitRow(row)}
                >
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {label}
                    {detail ? (
                      <span className="text-muted-foreground"> · {detail}</span>
                    ) : null}
                  </span>
                  {badge ? (
                    <span className="shrink-0 rounded-full border border-border px-1.5 text-[10px] text-muted-foreground">
                      {badge}
                    </span>
                  ) : null}
                  {clearable && onClearExtra ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Clear ${label} from suggestions`}
                      title="Stop suggesting this"
                      data-testid="chart-catalog-extra-clear"
                      className="-my-1.5 -mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded text-sm leading-none text-muted-foreground hover:bg-muted hover:text-foreground"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClearExtra(id);
                      }}
                    >
                      ×
                    </button>
                  ) : null}
                </li>
              );
            }
            const label = row.kind === "catalog" ? row.label : customLabel(row.text);
            const hint = row.kind === "catalog" ? row.hint : undefined;
            return (
              <li
                key={row.kind === "catalog" ? row.value : `custom-${row.text}`}
                role="option"
                aria-selected={active}
                className={cn(
                  "cursor-pointer px-3 py-2",
                  row.kind === "custom" && "border-t border-border/60 italic",
                  active ? "bg-primary/10 text-foreground" : "text-muted-foreground",
                )}
                onMouseEnter={() => setHighlighted(index)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commitRow(row)}
              >
                {hint ? (
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-foreground">{label}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{hint}</span>
                  </span>
                ) : (
                  label
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
