"use client";

import {
  KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { ComplaintMasterRow } from "@/types/complaint-master";
import { searchComplaints } from "@/lib/api/complaint-master";
import { useDropdownAnchor } from "@/components/cockpit/rx/subjective/use-dropdown-anchor";
import { RX_FIELD_INPUT_CLASS } from "@/components/cockpit/rx/sections/field-styles";
import { cn } from "@/lib/utils";

export type ComplaintCommitPayload =
  /** A suggestion was picked. `rawText` is what was typed for it, so details
   *  typed next to it ("severe knee pa 3 days") are not lost. */
  | { source: "master"; complaint: ComplaintMasterRow; rawText: string }
  /** Enter: the typed words. `oneCard` (Shift+Enter) keeps the line together. */
  | { source: "freeText"; name: string; oneCard?: boolean };

export interface ComplaintAutocompleteExtraOption {
  id: string;
  label: string;
  badge?: string;
  /** Muted text after the label. */
  detail?: string;
  /** A saved template. It has no × because it is not a habit to clear. */
  pickOnly?: boolean;
}

export interface ComplaintAutocompleteProps {
  value: string;
  onChange: (text: string) => void;
  /** What to look up when it is not the whole line: "cou" in "fever, cou". */
  searchText?: string;
  onSelect?: (complaint: ComplaintMasterRow) => void;
  /** Rapid capture: Enter adds the typed words and clears the box. */
  onCommit?: (payload: ComplaintCommitPayload) => void;
  /** Without `onCommit`: the doctor pressed Enter or left the box. */
  onFinish?: () => void;
  /** Habit / combo rows rendered above catalog names. */
  extraOptions?: readonly ComplaintAutocompleteExtraOption[];
  onSelectExtra?: (id: string) => void;
  /** Clears a habit row without committing it. */
  onClearExtra?: (id: string) => void;
  token: string;
  inputId: string;
  placeholder?: string;
  /** Accessible name for the combobox when no external label is wired. */
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  limit?: number;
  debounceMs?: number;
  inputRef?: (el: HTMLInputElement | null) => void;
}

const MIN_QUERY_LEN = 2;
const DEFAULT_LIMIT = 10;
const DEFAULT_DEBOUNCE_MS = 100;
const EMPTY_EXTRA_OPTIONS: ComplaintAutocompleteExtraOption[] = [];
const CACHE_MAX = 64;

const searchCache = new Map<string, ComplaintMasterRow[]>();

function cacheKey(q: string): string {
  return q.trim().toLowerCase();
}

function cacheGet(q: string): ComplaintMasterRow[] | undefined {
  return searchCache.get(cacheKey(q));
}

function cacheSet(q: string, rows: ComplaintMasterRow[]): void {
  const key = cacheKey(q);
  if (searchCache.size >= CACHE_MAX) {
    const first = searchCache.keys().next().value;
    if (first !== undefined) searchCache.delete(first);
  }
  searchCache.set(key, rows);
}

function formatCategoryLabel(category: string): string {
  const trimmed = category.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

async function fetchComplaintResults(
  token: string,
  query: string,
  limit: number,
): Promise<ComplaintMasterRow[]> {
  const cached = cacheGet(query);
  if (cached) return cached;

  const res = await searchComplaints(token, query, { limit });
  const rows = res.data.results;
  cacheSet(query, rows);
  return rows;
}

/**
 * Complaint text box with suggestions.
 *
 * What the doctor types is what gets added. Nothing is highlighted until they
 * press an arrow key, so Enter never swaps their words for a list name.
 */
export function ComplaintAutocomplete({
  value,
  onChange,
  searchText,
  onSelect,
  onCommit,
  onFinish,
  extraOptions = EMPTY_EXTRA_OPTIONS,
  onSelectExtra,
  onClearExtra,
  token,
  inputId,
  placeholder = "e.g. Headache",
  ariaLabel,
  disabled,
  className,
  limit = DEFAULT_LIMIT,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  inputRef,
}: ComplaintAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [loading, setLoading] = useState(false);
  const fetchIdRef = useRef(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);
  const inputRefInternal = useRef<HTMLInputElement | null>(null);
  const listboxId = `${useId()}-listbox`;

  // Keep the keyboard-highlighted option visible inside the scrollable listbox.
  useEffect(() => {
    if (activeIdx < 0) return;
    optionRefs.current[activeIdx]?.scrollIntoView({ block: "nearest" });
  }, [activeIdx]);

  const query = (searchText ?? value).trim();
  const shouldFetch = useMemo(() => query.length >= MIN_QUERY_LEN, [query]);
  const extraItems = extraOptions;
  const extraCount = extraItems.length;
  const [results, setResults] = useState<ComplaintMasterRow[]>([]);
  const itemCount = extraCount + results.length;

  useEffect(() => {
    const myId = ++fetchIdRef.current;
    setLoading(false);
    if (!shouldFetch) {
      setResults([]);
      setOpen(false);
      return;
    }

    const cached = cacheGet(query);
    // Without a saved answer, drop the hits of the previous words meanwhile.
    setResults(cached ?? []);
    if (cached) return;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const rows = await fetchComplaintResults(token, query, limit);
        if (myId !== fetchIdRef.current) return;
        setResults(rows);
      } catch {
        if (myId !== fetchIdRef.current) return;
      } finally {
        if (myId === fetchIdRef.current) setLoading(false);
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, shouldFetch, token, limit, debounceMs]);

  // New words, new list: a highlight must never stay on a row that has changed.
  useEffect(() => {
    setActiveIdx(-1);
  }, [query, extraCount]);

  useEffect(() => {
    if (shouldFetch && extraCount > 0) setOpen(true);
  }, [shouldFetch, extraCount]);

  const showDropdown =
    open &&
    shouldFetch &&
    (itemCount > 0 || loading);

  const listStyle = useDropdownAnchor(inputRefInternal, showDropdown);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapperRef.current?.contains(target)) return;
      if (listboxRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const finishCommit = useCallback(() => {
    onChange("");
    setActiveIdx(-1);
    setOpen(false);
    inputRefInternal.current?.focus();
  }, [onChange]);

  const commitExtra = useCallback(
    (id: string) => {
      // Last, so the parent can leave text in the box.
      finishCommit();
      onSelectExtra?.(id);
    },
    [onSelectExtra, finishCommit],
  );

  const commitSelection = useCallback(
    (complaint: ComplaintMasterRow) => {
      if (onCommit) {
        onCommit({ source: "master", complaint, rawText: query });
        finishCommit();
        return;
      }
      onChange(complaint.name);
      onSelect?.(complaint);
      setOpen(false);
      setActiveIdx(-1);
      inputRefInternal.current?.focus();
    },
    [onChange, onSelect, onCommit, finishCommit, query],
  );

  const commitTyped = (oneCard: boolean) => {
    const typed = value.trim();
    if (!typed || !onCommit) return;
    onCommit({ source: "freeText", name: typed, ...(oneCard ? { oneCard } : {}) });
    finishCommit();
  };

  const pickOption = (idx: number) => {
    const extra = extraItems[idx];
    if (extra) commitExtra(extra.id);
    else commitSelection(results[idx - extraCount]!);
  };

  const closeList = () => {
    setOpen(false);
    setActiveIdx(-1);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // A Hindi keyboard uses Enter to accept a word; that Enter is not ours.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;

    switch (e.key) {
      case "Enter":
        e.preventDefault();
        if (showDropdown && activeIdx >= 0 && !e.shiftKey) {
          pickOption(activeIdx);
        } else if (onCommit) {
          commitTyped(e.shiftKey);
        } else {
          closeList();
          onFinish?.();
        }
        break;
      case "ArrowDown":
        if (itemCount === 0) break;
        e.preventDefault();
        setActiveIdx(showDropdown ? Math.min(activeIdx + 1, itemCount - 1) : 0);
        setOpen(true);
        break;
      case "ArrowUp":
        if (!showDropdown) break;
        e.preventDefault();
        // Above the first row: back to the typed words.
        setActiveIdx(Math.max(activeIdx - 1, -1));
        break;
      case "Escape":
        if (!showDropdown) break;
        e.preventDefault();
        closeList();
        break;
      case "Tab":
        closeList();
        break;
    }
  };

  const listbox = listStyle ? (
    <ul
      ref={listboxRef}
      id={listboxId}
      role="listbox"
      style={listStyle}
      className="max-h-52 overflow-auto rounded-lg border border-border/80 bg-card py-1 shadow-md"
      data-testid={extraCount > 0 ? "complaint-combo-list" : undefined}
    >
      {loading && itemCount === 0 ? (
        <li className="px-2.5 py-1.5 text-xs text-muted-foreground">Searching…</li>
      ) : null}
      {extraItems.map((extra, idx) => {
          const active = idx === activeIdx;
          return (
            <li
              key={extra.id}
              id={`${listboxId}-option-${idx}`}
              ref={(el) => {
                optionRefs.current[idx] = el;
              }}
              role="option"
              aria-selected={active}
              data-testid={
                extra.pickOnly ? "complaint-template-option" : "complaint-combo-option"
              }
              onMouseDown={(e) => {
                e.preventDefault();
                commitExtra(extra.id);
              }}
              className={`flex cursor-pointer items-center gap-2 border-l-2 px-2 py-1.5 text-sm transition-colors ${
                active
                  ? "border-l-primary bg-primary/15 font-medium text-foreground"
                  : "border-l-transparent text-foreground/90 hover:bg-muted/50"
              }`}
            >
              <span className="min-w-0 flex-1 truncate leading-tight">
                {extra.label}
                {extra.detail ? (
                  <span className="text-muted-foreground"> · {extra.detail}</span>
                ) : null}
              </span>
              {extra.badge ? (
                <span
                  data-testid={
                    extra.pickOnly
                      ? "complaint-template-badge"
                      : "complaint-combo-most-frequent"
                  }
                  className="shrink-0 rounded-full border border-border px-1.5 py-0 text-[10px] text-muted-foreground"
                >
                  {extra.badge}
                </span>
              ) : null}
              {onClearExtra && !extra.pickOnly ? (
                <button
                  type="button"
                  aria-label="Clear this suggestion"
                  data-testid="complaint-combo-clear"
                  className="shrink-0 rounded px-1 text-[12px] leading-none text-muted-foreground hover:bg-muted hover:text-foreground"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onClearExtra(extra.id);
                  }}
                >
                  ×
                </button>
              ) : null}
            </li>
          );
        })}
      {extraCount > 0 && results.length > 0 ? (
        <li role="presentation" className="my-0.5 border-t border-border/60" />
      ) : null}
      {results.map((complaint, catalogIdx) => {
          const idx = extraCount + catalogIdx;
          const active = idx === activeIdx;
          const categoryLabel = formatCategoryLabel(complaint.category);
          return (
            <li
              key={complaint.id}
              id={`${listboxId}-option-${idx}`}
              ref={(el) => {
                optionRefs.current[idx] = el;
              }}
              role="option"
              aria-selected={active}
              onMouseDown={(e) => {
                e.preventDefault();
                commitSelection(complaint);
              }}
              className={`cursor-pointer border-l-2 px-2 py-1.5 text-sm transition-colors ${
                active
                  ? "border-l-primary bg-primary/15 font-medium text-foreground"
                  : "border-l-transparent text-foreground/90 hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-medium leading-tight">
                  {complaint.name}
                </span>
                {categoryLabel ? (
                  <span className="shrink-0 rounded bg-muted/70 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {categoryLabel}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      {itemCount > 0 && onCommit ? (
        <li
          className="border-t border-border/60 px-2.5 py-1 text-[11px] text-muted-foreground"
          aria-hidden
        >
          {activeIdx >= 0
            ? "Enter adds this one · Shift+Enter adds what you typed"
            : "Enter adds what you typed · ↑↓ to pick from the list"}
        </li>
      ) : null}
    </ul>
  ) : null;

  return (
    <div ref={wrapperRef} className={className ?? ""}>
      <input
        ref={(el) => {
          inputRefInternal.current = el;
          inputRef?.(el);
        }}
        id={inputId}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-activedescendant={
          showDropdown && activeIdx >= 0 ? `${listboxId}-option-${activeIdx}` : undefined
        }
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (shouldFetch) setOpen(true);
        }}
        onClick={() => {
          if (!disabled && shouldFetch) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        onBlur={onFinish}
        placeholder={placeholder}
        className={cn(
          RX_FIELD_INPUT_CLASS,
          "mt-0 transition-[border-radius,box-shadow]",
          showDropdown &&
            "rounded-b-none border-primary/30 border-b-transparent shadow-sm",
        )}
        maxLength={200}
        disabled={disabled}
      />
      {typeof document !== "undefined" && listbox
        ? createPortal(listbox, document.body)
        : null}
    </div>
  );
}
