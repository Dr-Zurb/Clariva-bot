/**
 * What the Investigations search box offers above the catalog: the tests this
 * doctor orders most, and the sets they saved as templates (INV-D12).
 */

import type { ChartCatalogExtraOption } from "@/components/ehr/chart/ChartCatalogCombobox";
import type { DoctorInvestigationHabit } from "@/lib/api/doctor-investigation-habits";
import {
  findOrderCatalogEntryByValue,
  occupiedKeysFromOrders,
  orderCatalogEntryTerms,
  parseInvestigationOrdersFromFlat,
  splitNamedSets,
} from "@/lib/cockpit/investigation-order-catalog";
import {
  normalizeSuggestionText,
  previewTemplateItems,
  suggestionMatchQuality,
  TEMPLATE_SUGGESTION_CAP,
  TEMPLATE_SUGGESTION_MIN_QUERY,
} from "@/lib/cockpit/section-template-suggestions";
import type { InvestigationOrder } from "@/types/prescription";
import type { DoctorRxTemplate } from "@/types/rx-template";

export const INVESTIGATION_HABIT_DISPLAY_CAP = 3;

export type InvestigationSuggestion = ChartCatalogExtraOption &
  (
    | { source: "habit"; habit: DoctorInvestigationHabit }
    | { source: "template"; template: DoctorRxTemplate }
  );

function templateTests(template: DoctorRxTemplate): string[] {
  return splitNamedSets(
    parseInvestigationOrdersFromFlat(template.investigations ?? ""),
  ).map((order) => order.label);
}

export function matchInvestigationSuggestions({
  query,
  habits,
  templates,
  orders,
}: {
  query: string;
  /** Most used first, as the API returns them. */
  habits: readonly DoctorInvestigationHabit[];
  templates: readonly DoctorRxTemplate[];
  /** Orders already on the prescription. Their habits are not offered again. */
  orders: readonly InvestigationOrder[];
}): InvestigationSuggestion[] {
  const q = normalizeSuggestionText(query);
  if (q.length < TEMPLATE_SUGGESTION_MIN_QUERY) return [];

  const listed = occupiedKeysFromOrders(orders);
  const scored: { suggestion: InvestigationSuggestion; quality: number }[] = [];

  let habitCount = 0;
  for (const habit of habits) {
    if (habitCount >= INVESTIGATION_HABIT_DISPLAY_CAP) break;
    if (listed.has(habit.key)) continue;
    const entry =
      habit.kind === "custom" ? undefined : findOrderCatalogEntryByValue(habit.key);
    const quality = suggestionMatchQuality(
      entry ? orderCatalogEntryTerms(entry) : [habit.label],
      q,
    );
    if (quality === 0) continue;
    scored.push({
      quality,
      suggestion: {
        source: "habit",
        habit,
        id: `habit:${habit.key}`,
        label: entry?.label ?? habit.label,
        // Habits arrive most used first, so the first match is the top one.
        badge: habitCount === 0 ? "Most frequent" : undefined,
        catalogValue: entry?.value,
        clearable: true,
      },
    });
    habitCount += 1;
  }

  let templateCount = 0;
  for (const template of templates) {
    if (templateCount >= TEMPLATE_SUGGESTION_CAP) break;
    const quality = suggestionMatchQuality([template.name], q);
    if (quality === 0) continue;
    const tests = templateTests(template);
    if (tests.length === 0) continue;
    scored.push({
      quality,
      suggestion: {
        source: "template",
        template,
        id: `template:${template.id}`,
        label: template.name.trim(),
        detail: previewTemplateItems(tests),
        badge: `Template · ${tests.length} test${tests.length === 1 ? "" : "s"}`,
      },
    });
    templateCount += 1;
  }

  // Closest name first. The sort is stable, so equal matches keep habits first.
  return scored
    .sort((a, b) => b.quality - a.quality)
    .map(({ suggestion }) => suggestion);
}
