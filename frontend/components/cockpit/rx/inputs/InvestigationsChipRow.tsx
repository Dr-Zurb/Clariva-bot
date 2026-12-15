"use client";

/**
 * Investigations orders — one row per test, panel, scan (INV-D9), or package
 * (INV-D12). Controlled via flat `value` / `onChange`; a package, or a panel or
 * X-ray with picked members, encodes as `Title: a, b, c` so PDF/SMS stay in the
 * TEXT column (INV-D8). A panel inside a package encodes as `CBC (Hb, TLC)`.
 *
 * The search box offers the doctor's most-ordered tests (× clears one) and their
 * saved templates above the catalog. A template lands as one package that comes
 * off whole or one test at a time. Nothing done here writes back to a template.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ChartCatalogCombobox,
  type ChartCatalogOption,
} from "@/components/ehr/chart/ChartCatalogCombobox";
import { ChartQuickAddChips } from "@/components/ehr/chart/ChartQuickAddChips";
import {
  InvestigationOrderChecklist,
  isExpandableOrder,
} from "@/components/cockpit/rx/inputs/InvestigationOrderChecklist";
import { InvestigationPackageRow } from "@/components/cockpit/rx/inputs/InvestigationPackageRow";
import {
  INVESTIGATION_ROW_CLASS,
  INVESTIGATION_ROW_OPEN_CLASS,
  InvestigationRowHeader,
} from "@/components/cockpit/rx/inputs/InvestigationRowHeader";
import {
  InvestigationSuggestPanel,
  type InvestigationSuggestStatus,
} from "@/components/cockpit/rx/inputs/InvestigationSuggestPanel";
import { RX_FIELD_LABEL_CLASS } from "@/components/cockpit/rx/sections/field-styles";
import { useDoctorInvestigationHabits } from "@/hooks/useDoctorInvestigationHabits";
import { countTemplateUse, useSectionTemplates } from "@/hooks/useSectionTemplates";
import {
  INVESTIGATIONS_TEMPLATE_SCOPE,
  investigationsAddNotice,
} from "@/lib/cockpit/apply-investigations-template";
import {
  addInvestigationSetToFlat,
  createCustomBasket,
  createImagingBasket,
  createPanelBasket,
  filterInvestigationOrderCatalog,
  findOrderCatalogEntryByLabel,
  findOrderCatalogEntryByValue,
  findRowWithOrder,
  INVESTIGATION_ORDER_CATALOG,
  INVESTIGATION_QUICK_PICK_ENTRIES,
  isBasketCustomized,
  isNamedSet,
  mapResolvedTermsToCatalog,
  MAX_INVESTIGATION_ORDERS,
  occupiedKeysFromOrders,
  orderToPackageMember,
  parseInvestigationOrdersFromFlat,
  resolveInvestigationOrderCatalog,
  serializeInvestigationOrdersToFlat,
  suggestInvestigationOrders,
  type InvestigationOrderCatalogEntry,
} from "@/lib/cockpit/investigation-order-catalog";
import {
  matchInvestigationSuggestions,
  type InvestigationSuggestion,
} from "@/lib/cockpit/investigation-suggestions";
import { resolveInvestigationWithAI } from "@/lib/api/investigation-parse";
import type { InvestigationOrder } from "@/types/prescription";
import type { DoctorRxTemplate } from "@/types/rx-template";
import { cn } from "@/lib/utils";

const MAX_ORDERS = MAX_INVESTIGATION_ORDERS;

export interface InvestigationsChipRowProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  hideLabel?: boolean;
  showQuickPicks?: boolean;
  token?: string;
  /** The Rx pad adds it and says so with Undo. Without this, the box adds it. */
  onPickTemplate?: (template: DoctorRxTemplate) => void;
}

export function InvestigationsChipRow({
  value,
  onChange,
  disabled = false,
  hideLabel = false,
  showQuickPicks = true,
  token,
  onPickTemplate,
}: InvestigationsChipRowProps): JSX.Element {
  const inputId = useId();
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [suggestTyped, setSuggestTyped] = useState<string | null>(null);
  const [suggestRows, setSuggestRows] = useState<InvestigationOrderCatalogEntry[]>(
    [],
  );
  const [suggestStatus, setSuggestStatus] =
    useState<InvestigationSuggestStatus>("ready");
  const aiAbortRef = useRef<AbortController | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const { habits, clearHabit } = useDoctorInvestigationHabits(token);
  const templates = useSectionTemplates(token, INVESTIGATIONS_TEMPLATE_SCOPE);

  const orders = useMemo(() => parseInvestigationOrdersFromFlat(value), [value]);
  const occupiedKeys = useMemo(() => occupiedKeysFromOrders(orders), [orders]);

  const suggestions = useMemo(
    () => matchInvestigationSuggestions({ query, habits, templates, orders }),
    [habits, orders, query, templates],
  );

  const editingOrder =
    orders.find((o) => o.id === editingOrderId && isExpandableOrder(o)) ?? null;

  useEffect(() => () => aiAbortRef.current?.abort(), []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const commitOrders = useCallback(
    (next: InvestigationOrder[]) => {
      onChange(serializeInvestigationOrdersToFlat(next.slice(0, MAX_ORDERS)));
    },
    [onChange],
  );

  const clearSuggest = useCallback(() => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setSuggestTyped(null);
    setSuggestRows([]);
    setSuggestStatus("ready");
  }, []);

  const replaceOrderAt = useCallback(
    (index: number, next: InvestigationOrder) => {
      commitOrders(orders.map((o, i) => (i === index ? next : o)));
    },
    [commitOrders, orders],
  );

  /** Says where a test already is, so it is not asked for twice. */
  const noticeIfListed = useCallback(
    (order: InvestigationOrder): boolean => {
      const row = findRowWithOrder(order, orders);
      if (!row) return false;
      setNotice(
        row.id === order.id
          ? `${row.label} is already listed`
          : `${order.label} is already in “${row.label}”`,
      );
      return true;
    },
    [orders],
  );

  const addToPackage = useCallback(
    (index: number, test: InvestigationOrder) => {
      const pack = orders[index];
      if (!pack || noticeIfListed(test)) return;
      const members = pack.members ?? [];
      if (members.length >= MAX_ORDERS) {
        setNotice(`“${pack.label}” is full at ${MAX_ORDERS} tests`);
        return;
      }
      replaceOrderAt(index, { ...pack, members: [...members, orderToPackageMember(test)] });
    },
    [noticeIfListed, orders, replaceOrderAt],
  );

  const upsertOrder = useCallback(
    (order: InvestigationOrder) => {
      if (noticeIfListed(order)) return;
      // Drop singles covered by a new panel basket's template members.
      let next = orders;
      if (order.kind === "panel") {
        const memberKeys = new Set(
          (order.members ?? []).map((m) => `${m.kind}:${m.id}`),
        );
        next = orders.filter((o) => {
          if (o.kind === "panel") return true;
          return !memberKeys.has(`${o.kind}:${o.id}`);
        });
      }
      commitOrders([...next, order]);
    },
    [commitOrders, noticeIfListed, orders],
  );

  const removeOrderAt = useCallback(
    (index: number) => {
      if (disabled) return;
      const removed = orders[index];
      if (removed?.id === editingOrderId) setEditingOrderId(null);
      commitOrders(orders.filter((_, i) => i !== index));
    },
    [commitOrders, disabled, editingOrderId, orders],
  );

  const commitCatalogEntry = useCallback(
    (entry: InvestigationOrderCatalogEntry) => {
      clearSuggest();
      if (entry.kind === "panel") {
        const basket = createPanelBasket(entry.id);
        if (!basket) return;
        upsertOrder(basket);
        return;
      }
      if (entry.kind === "imaging") {
        const basket = createImagingBasket(entry.id);
        if (!basket) return;
        upsertOrder(basket);
        return;
      }
      upsertOrder({ id: entry.id, label: entry.label, kind: entry.kind });
    },
    [clearSuggest, upsertOrder],
  );

  const applyTemplate = useCallback(
    (template: DoctorRxTemplate) => {
      const result = addInvestigationSetToFlat(
        value,
        template.name,
        template.investigations ?? "",
      );
      if (result.added > 0) onChange(result.value);
      setNotice(investigationsAddNotice(template.name.trim(), result));
    },
    [onChange, value],
  );

  const pickSuggestion = useCallback(
    (suggestion: InvestigationSuggestion | undefined) => {
      if (!suggestion) return;
      if (suggestion.source === "template") {
        clearSuggest();
        (onPickTemplate ?? applyTemplate)(suggestion.template);
        if (token) countTemplateUse(token, suggestion.template);
        return;
      }
      const entry = suggestion.catalogValue
        ? findOrderCatalogEntryByValue(suggestion.catalogValue)
        : undefined;
      if (entry) commitCatalogEntry(entry);
      else upsertOrder(createCustomBasket(suggestion.label));
    },
    [applyTemplate, clearSuggest, commitCatalogEntry, onPickTemplate, token, upsertOrder],
  );

  const clearSuggestion = useCallback(
    (suggestion: InvestigationSuggestion | undefined) => {
      if (suggestion?.source !== "habit") return;
      clearHabit(suggestion.habit.key).catch(() => {
        setNotice(`Could not clear “${suggestion.label}”. Try again.`);
      });
    },
    [clearHabit],
  );

  const keepSuggestAsTyped = useCallback(() => {
    const typed = suggestTyped;
    clearSuggest();
    if (!typed?.trim()) return;
    upsertOrder(createCustomBasket(typed));
  }, [clearSuggest, suggestTyped, upsertOrder]);

  const confirmSuggestDefault = useCallback(() => {
    if (suggestStatus === "ready" && suggestRows.length > 0) {
      commitCatalogEntry(suggestRows[0]!);
      return;
    }
    // Loading / error / empty → keep typed text as custom (Enter = safe default).
    keepSuggestAsTyped();
  }, [commitCatalogEntry, keepSuggestAsTyped, suggestRows, suggestStatus]);

  const dismissSuggest = useCallback(() => {
    clearSuggest();
  }, [clearSuggest]);

  const openOrAddFromCatalogValue = useCallback(
    (catalogValue: string) => {
      const entry = findOrderCatalogEntryByValue(catalogValue);
      if (!entry) return;
      commitCatalogEntry(entry);
    },
    [commitCatalogEntry],
  );

  const handleQuickAddLabel = useCallback(
    (label: string) => {
      const entry = findOrderCatalogEntryByLabel(label);
      if (entry) {
        commitCatalogEntry(entry);
        return;
      }
      clearSuggest();
      upsertOrder(createCustomBasket(label));
    },
    [clearSuggest, commitCatalogEntry, upsertOrder],
  );

  const runAiResolve = useCallback(
    (trimmed: string) => {
      if (!token) {
        upsertOrder(createCustomBasket(trimmed));
        return;
      }

      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;
      setSuggestTyped(trimmed);
      setSuggestRows([]);
      setSuggestStatus("loading");

      /** Empty / error → commit as custom (medications autogate fail-soft). */
      const degradeToTyped = () => {
        aiAbortRef.current = null;
        setSuggestTyped(null);
        setSuggestRows([]);
        setSuggestStatus("ready");
        upsertOrder(createCustomBasket(trimmed));
      };

      resolveInvestigationWithAI(token, {
        text: trimmed,
        tier: "default",
        signal: controller.signal,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          const terms = res.data.candidates.map((c) => c.term);
          const mapped = mapResolvedTermsToCatalog(terms, occupiedKeys);
          if (mapped.length === 0) {
            degradeToTyped();
            return;
          }
          setSuggestRows(mapped);
          setSuggestStatus("ready");
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          degradeToTyped();
        });
    },
    [occupiedKeys, token, upsertOrder],
  );

  const handleCustomCommit = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || disabled) return;

      const exact = resolveInvestigationOrderCatalog(trimmed);
      if (exact) {
        openOrAddFromCatalogValue(exact);
        return;
      }

      const nearMisses = suggestInvestigationOrders(trimmed, occupiedKeys, 5);
      if (nearMisses.length > 0) {
        setSuggestTyped(trimmed);
        setSuggestRows(nearMisses);
        setSuggestStatus("ready");
        return;
      }

      runAiResolve(trimmed);
    },
    [
      disabled,
      occupiedKeys,
      openOrAddFromCatalogValue,
      runAiResolve,
    ],
  );

  const catalogOptions = useMemo((): ChartCatalogOption[] => {
    return INVESTIGATION_ORDER_CATALOG.filter(
      (entry) => !occupiedKeys.has(`${entry.kind}:${entry.id}`),
    ).map((entry) => ({ value: entry.value, label: entry.label }));
  }, [occupiedKeys]);

  const quickAddLabels = useMemo(
    () =>
      INVESTIGATION_QUICK_PICK_ENTRIES.filter((entry) => {
        if (entry.kind === "panel") {
          return !occupiedKeys.has(`panel:${entry.id}`);
        }
        return !occupiedKeys.has(`${entry.kind}:${entry.id}`);
      }).map((entry) => entry.label),
    [occupiedKeys],
  );

  const atCapacity = orders.length >= MAX_ORDERS;

  return (
    <div
      id="rx-investigations"
      className="space-y-2"
      data-testid="investigations-chip-row"
    >
      {!hideLabel ? (
        <label htmlFor={inputId} className={RX_FIELD_LABEL_CLASS}>
          Investigations
        </label>
      ) : null}

      <div className="space-y-2">
        {!disabled && !atCapacity ? (
          <div className="space-y-1.5">
            <ChartCatalogCombobox
              inputId={inputId}
              testId="investigations-combobox"
              ariaLabel="Investigation name"
              placeholder="Search test, panel, imaging, or template…"
              disabled={atCapacity}
              catalogOptions={catalogOptions}
              filterCatalog={filterInvestigationOrderCatalog}
              resolveCatalog={resolveInvestigationOrderCatalog}
              onQueryChange={setQuery}
              extraOptions={suggestions}
              onSelectExtra={(id) =>
                pickSuggestion(suggestions.find((row) => row.id === id))
              }
              onClearExtra={(id) =>
                clearSuggestion(suggestions.find((row) => row.id === id))
              }
              exactMatchOnEnter
              customLabel={(text) => `Add "${text}"`}
              suggestOverlayActive={suggestTyped !== null}
              onSuggestEnter={confirmSuggestDefault}
              onSuggestEscape={() => {
                if (suggestStatus === "ready" && suggestRows.length > 0) {
                  keepSuggestAsTyped();
                  return;
                }
                dismissSuggest();
              }}
              onCommit={(payload) => {
                if (payload.kind === "catalog") {
                  openOrAddFromCatalogValue(payload.value);
                  return;
                }
                handleCustomCommit(payload.text);
              }}
            />
            {notice ? (
              <p
                className="text-[11px] text-muted-foreground"
                data-testid="investigations-notice"
                role="status"
              >
                {notice}
              </p>
            ) : null}
            {suggestTyped !== null ? (
              <InvestigationSuggestPanel
                suggestions={suggestRows}
                typedText={suggestTyped}
                status={suggestStatus}
                onAccept={(entry) => {
                  commitCatalogEntry(entry);
                }}
                onKeepAsTyped={keepSuggestAsTyped}
                onDismiss={dismissSuggest}
              />
            ) : null}
            {showQuickPicks ? (
              <ChartQuickAddChips
                labels={quickAddLabels}
                disabled={atCapacity}
                groupLabel="Common orders"
                testId="plan-investigation-quick-picks"
                onAdd={handleQuickAddLabel}
              />
            ) : null}
          </div>
        ) : null}

        {orders.length > 0 ? (
          <ul
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 sm:gap-x-2 sm:gap-y-1.5"
            data-testid="investigations-chip-list"
          >
            {orders.map((order, index) => {
              const remove = disabled ? undefined : () => removeOrderAt(index);
              if (isNamedSet(order)) {
                return (
                  <InvestigationPackageRow
                    key={`${order.kind}:${order.id}`}
                    order={order}
                    disabled={disabled}
                    onChange={(next) => replaceOrderAt(index, next)}
                    onRemove={() => removeOrderAt(index)}
                    onAddTest={(test) => addToPackage(index, test)}
                  />
                );
              }
              const isExpanded = order.id === editingOrder?.id;
              const memberCount = order.members?.length ?? 0;
              return (
                <li
                  key={`${order.kind}:${order.id}:${index}`}
                  className={cn(
                    INVESTIGATION_ROW_CLASS,
                    isExpanded && INVESTIGATION_ROW_OPEN_CLASS,
                  )}
                >
                  <InvestigationRowHeader
                    id={order.id}
                    label={order.label}
                    count={memberCount || (isBasketCustomized(order) ? "edited" : null)}
                    expandable={!disabled && isExpandableOrder(order)}
                    expanded={isExpanded}
                    onToggle={() => setEditingOrderId(isExpanded ? null : order.id)}
                    onRemove={remove}
                  />
                </li>
              );
            })}
          </ul>
        ) : null}

        {editingOrder && !disabled ? (
          <InvestigationOrderChecklist
            order={editingOrder}
            onChange={(next) => replaceOrderAt(orders.indexOf(editingOrder), next)}
            onClose={() => setEditingOrderId(null)}
          />
        ) : null}
      </div>
    </div>
  );
}
