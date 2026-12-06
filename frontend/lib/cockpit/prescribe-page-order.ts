/**
 * prescribe-pad (pad-07): the Prescribe page's own order and hidden list.
 *
 * The doctor's account holds two lists of tab-qualified names
 * (`prescribe_section_order`, `prescribe_section_hidden`, from pad-01). This
 * file works out, for one visit, which sections the page shows and in what
 * order, and which are left for Manage sections (pad-09).
 *
 * It follows the per-tab files (`*-section-order.ts`, `*-section-visibility.ts`)
 * where the rules are the same. Where the page differs, the rule says so
 * (PA-2, PA-3). The page and the SOAP tabs never read each other's lists (PA-7).
 */

import type { PrescribeSectionName } from "@/types/doctor-settings";
import {
  PRESCRIBE_DEFAULT_SECTIONS,
  PRESCRIBE_EXTRA_SECTIONS,
  isPrescribeSectionAvailable,
  prescribeSectionName,
  type PrescribeSection,
} from "@/lib/cockpit/prescribe-page";

/** The page's two saved lists. Empty order = the PP-3 list (PA-1). */
export interface PrescribePageSettings {
  order: PrescribeSectionName[];
  hidden: PrescribeSectionName[];
}

export const EMPTY_PRESCRIBE_PAGE_SETTINGS: PrescribePageSettings = {
  order: [],
  hidden: [],
};

const PATIENT_BACKGROUND: PrescribeSectionName = "subjective:patient_background";
const ALLERGIES: PrescribeSectionName = "subjective:allergies";
const PAST_SURGICAL: PrescribeSectionName = "subjective:past_surgical";

/** Every built-in section the page can hold, in the order Manage sections lists them. */
export const PRESCRIBE_ALL_SECTIONS: readonly PrescribeSection[] = [
  ...PRESCRIBE_DEFAULT_SECTIONS,
  ...PRESCRIBE_EXTRA_SECTIONS,
];

export interface ResolvePrescribePageNamesInput {
  /** The sections that exist for this visit, in the order Manage sections lists them. */
  available: readonly PrescribeSectionName[];
  /** The page with nothing saved (PP-3), before the no-chart swap. */
  defaultOrder: readonly PrescribeSectionName[];
  hasChart: boolean;
  settings: PrescribePageSettings | null;
  /** Sections that hold something for this visit (PP-13). */
  withContent: ReadonlySet<string>;
}

export interface PrescribePageNames {
  /** What the page shows, top to bottom. */
  shown: PrescribeSectionName[];
  /** What exists for this visit but is not on the page, for Manage sections. */
  offPage: PrescribeSectionName[];
  /**
   * The lists a change starts from (pad-08, pad-09): the saved order (or PP-3),
   * with the no-chart swap applied, and still holding sections that do not
   * exist for this visit, so a save from a visit without a chart never drops
   * Patient background or Allergies.
   */
  working: PrescribePageSettings;
  /**
   * Without a chart: the saved section whose place Past surgical history
   * takes on this page (Patient background or Allergies), or `null`.
   */
  pastSurgicalStandsIn: PrescribeSectionName | null;
}

function dedupe(names: readonly PrescribeSectionName[]): PrescribeSectionName[] {
  return Array.from(new Set(names));
}

/**
 * Works on names only, so a custom section (`plan:custom_block:<uuid>`) is
 * matched by its full tab-qualified name and never by another tab's section
 * with the same id.
 */
export function resolvePrescribePageNames({
  available,
  defaultOrder,
  hasChart,
  settings,
  withContent,
}: ResolvePrescribePageNamesInput): PrescribePageNames {
  const availableSet = new Set(available);
  const hidden = new Set(settings?.hidden ?? []);
  const saved = dedupe(settings?.order ?? []);
  // PA-1: nothing saved → the PP-3 list. A saved order is used as it is.
  const order = saved.length > 0 ? saved : [...defaultOrder];

  // No chart: Patient background and Allergies give way to Past surgical
  // history, in the place of the first of them in the doctor's order. It is
  // hidden only when both are hidden. Its place is that section's place, so a
  // move here is saved as a move of that section and reads the same on a
  // visit with a chart (`movePrescribeSection`).
  let pastSurgicalStandsIn: PrescribeSectionName | null = null;
  let pastSurgicalHidden = hidden.has(PAST_SURGICAL);
  if (!hasChart && availableSet.has(PAST_SURGICAL) && !order.includes(PAST_SURGICAL)) {
    const anchors = order.filter((n) => n === PATIENT_BACKGROUND || n === ALLERGIES);
    pastSurgicalStandsIn = anchors[0] ?? null;
    if (pastSurgicalStandsIn && anchors.every((n) => hidden.has(n))) pastSurgicalHidden = true;
  }
  const isHidden = (name: PrescribeSectionName) =>
    name === PAST_SURGICAL ? pastSurgicalHidden : hidden.has(name);

  // PA-2: a saved name that no longer exists (or not for this visit) is ignored.
  const ordered = order
    .map((n) => (n === pastSurgicalStandsIn ? PAST_SURGICAL : n))
    .filter((n) => availableSet.has(n));
  const shown: PrescribeSectionName[] = [];
  for (const name of ordered) {
    // PA-3 (differs from a SOAP tab, where hidden always hides): a hidden
    // section that holds something for this visit stays at its place.
    if (!isHidden(name) || withContent.has(name)) shown.push(name);
  }
  // PA-2 (differs from a SOAP tab, where a new section is inserted at its
  // default place): a section the order does not mention is off the page,
  // unless it holds something (PA-3) — then it shows below the last section.
  const inOrder = new Set(ordered);
  for (const name of available) {
    if (!inOrder.has(name) && withContent.has(name)) shown.push(name);
  }
  const shownSet = new Set(shown);
  return {
    shown,
    offPage: available.filter((n) => !shownSet.has(n)),
    working: { order, hidden: Array.from(hidden) },
    pastSurgicalStandsIn,
  };
}

/**
 * Move one shown section before or after another shown section and return the
 * lists to save. A section shown only for its content and not in the order
 * (PA-3) joins the order at its new place but stays hidden, so on a visit
 * where it is empty the page does not change by itself (PA-2).
 */
export function movePrescribeSection(
  page: Pick<PrescribePageNames, "shown" | "working" | "pastSurgicalStandsIn">,
  shownFrom: PrescribeSectionName,
  shownTo: PrescribeSectionName,
  intent: "before" | "after",
): PrescribePageSettings {
  const order = [...page.working.order];
  const hidden = new Set(page.working.hidden);
  const standIn = page.pastSurgicalStandsIn;
  const saved = (n: PrescribeSectionName) => (n === PAST_SURGICAL && standIn ? standIn : n);
  const from = saved(shownFrom);
  const to = saved(shownTo);
  if (from === to) return { order, hidden: Array.from(hidden) };
  for (const shownName of page.shown) {
    const name = saved(shownName);
    if (!order.includes(name)) {
      order.push(name);
      hidden.add(name);
    }
  }
  const fromIndex = order.indexOf(from);
  if (fromIndex === -1 || !order.includes(to)) return { order, hidden: Array.from(hidden) };
  order.splice(fromIndex, 1);
  const toIndex = order.indexOf(to);
  order.splice(intent === "before" ? toIndex : toIndex + 1, 0, from);
  return { order, hidden: Array.from(hidden) };
}

/** Move a shown section one place up or down the page. `null` at either end. */
export function stepPrescribeSection(
  page: Pick<PrescribePageNames, "shown" | "working" | "pastSurgicalStandsIn">,
  name: PrescribeSectionName,
  direction: "up" | "down",
): PrescribePageSettings | null {
  const index = page.shown.indexOf(name);
  const neighbour = page.shown[direction === "up" ? index - 1 : index + 1];
  if (index === -1 || !neighbour) return null;
  return movePrescribeSection(page, name, neighbour, direction === "up" ? "before" : "after");
}

export interface PrescribePageSections {
  sections: PrescribeSection[];
  offPage: PrescribeSection[];
  /** The same page as names, for moving (pad-08) and Manage sections (pad-09). */
  names: PrescribePageNames;
}

/**
 * The sections the page shows for this visit, and the ones it does not. The
 * visit's custom sections (pad-10) come after the built-in ones in Manage
 * sections; like an extra, one is on the page only when the order names it
 * or it holds something (PA-2, PA-3).
 */
export function resolvePrescribePage({
  hasChart,
  settings,
  withContent,
  customSections = [],
}: {
  hasChart: boolean;
  settings: PrescribePageSettings | null;
  withContent: ReadonlySet<string>;
  customSections?: readonly PrescribeSection[];
}): PrescribePageSections {
  const byName = new Map<string, PrescribeSection>();
  for (const section of PRESCRIBE_ALL_SECTIONS) {
    if (isPrescribeSectionAvailable(section, hasChart)) {
      byName.set(prescribeSectionName(section), section);
    }
  }
  for (const section of customSections) {
    byName.set(prescribeSectionName(section), section);
  }
  const names = resolvePrescribePageNames({
    available: Array.from(byName.keys()) as PrescribeSectionName[],
    defaultOrder: PRESCRIBE_DEFAULT_SECTIONS.map(prescribeSectionName),
    hasChart,
    settings,
    withContent,
  });
  const pick = (names: PrescribeSectionName[]) =>
    names.map((n) => byName.get(n)).filter((s): s is PrescribeSection => s != null);
  return { sections: pick(names.shown), offPage: pick(names.offPage), names };
}

/**
 * Save the page's lists to the account. Writes only the Prescribe keys, never
 * a SOAP tab's (PA-7). Throws when the save fails, so the caller can say so.
 */
export async function savePrescribePageSettings(
  token: string,
  next: Partial<PrescribePageSettings>,
): Promise<PrescribePageSettings> {
  const { patchDoctorSettings } = await import("@/lib/api");
  const patch: {
    prescribe_section_order?: PrescribeSectionName[];
    prescribe_section_hidden?: PrescribeSectionName[];
  } = {};
  if (next.order) patch.prescribe_section_order = next.order;
  if (next.hidden) patch.prescribe_section_hidden = next.hidden;
  const res = await patchDoctorSettings(token, patch);
  return {
    order: res.data.settings.prescribe_section_order ?? [],
    hidden: res.data.settings.prescribe_section_hidden ?? [],
  };
}

/**
 * Hide a section (pad-09). Its place in the order is kept, so bringing it back
 * later or writing in it on a visit (PA-3) shows it where it was. Hiding
 * deletes nothing.
 */
export function hidePrescribeSection(
  page: Pick<PrescribePageNames, "working">,
  name: PrescribeSectionName,
): PrescribePageSettings {
  const hidden = new Set(page.working.hidden);
  hidden.add(name);
  return { order: [...page.working.order], hidden: Array.from(hidden) };
}

/**
 * Bring a section onto the page (pad-09): it is shown at the bottom. Past
 * surgical history without a chart is then placed by its own name, so it
 * shows even when Patient background and Allergies are hidden. A section
 * already on the page (hidden, but shown for its content) keeps its place.
 */
export function showPrescribeSection(
  page: Pick<PrescribePageNames, "working" | "shown" | "pastSurgicalStandsIn">,
  name: PrescribeSectionName,
): PrescribePageSettings {
  const hidden = page.working.hidden.filter((n) => n !== name);
  const onPage = page.shown.includes(name);
  const inOrder =
    page.working.order.includes(name) ||
    (name === PAST_SURGICAL && page.pastSurgicalStandsIn != null);
  if (onPage && inOrder) return { order: [...page.working.order], hidden };
  const order = page.working.order.filter((n) => n !== name);
  order.push(name);
  return { order, hidden };
}

/** PA-6: back to the PP-3 page. Nothing saved means the default. */
export function resetPrescribePage(): PrescribePageSettings {
  return { order: [], hidden: [] };
}
