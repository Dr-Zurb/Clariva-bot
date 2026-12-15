"use client";

/**
 * The doctor's saved templates for one section, for that section's search box
 * (TPL-D1). Every box on the pad shares one request. The list is dropped when
 * the last box goes away, so each visit starts from what is saved now.
 *
 * Call `refreshSectionTemplates` after saving, changing or archiving one.
 *
 * Failure mode: empty list. Templates are still reachable from the drawer.
 */

import { useEffect, useMemo, useState } from "react";
import { listRxTemplates, recordRxTemplateUse } from "@/lib/api";
import { templateHasScopedContent } from "@/lib/cockpit/template-picker-summary";
import type { DoctorRxTemplate, RxTemplateScope } from "@/types/rx-template";

const NO_TEMPLATES: readonly DoctorRxTemplate[] = [];

interface Shared {
  token: string;
  templates: readonly DoctorRxTemplate[];
  listeners: Set<() => void>;
  /** Only the newest request may fill the list. */
  request: number;
}

/** One entry per sign-in, so one doctor's templates never reach another. */
const sharedByToken = new Map<string, Shared>();

async function load(shared: Shared): Promise<void> {
  shared.request += 1;
  const request = shared.request;
  try {
    const res = await listRxTemplates(shared.token);
    if (shared.request !== request) return;
    shared.templates = res.data.templates;
    shared.listeners.forEach((listener) => listener());
  } catch {
    // Keep what is already shown.
  }
}

export function refreshSectionTemplates(): void {
  sharedByToken.forEach((shared) => void load(shared));
}

/**
 * For a template picked in a search box; the drawer counts its own. It only
 * orders the lists by recent use, so a failed call is safe to miss.
 */
export function countTemplateUse(token: string, template: DoctorRxTemplate): void {
  void recordRxTemplateUse(token, template.id).catch(() => undefined);
}

/** Old point-of-care templates are Reports templates now (rpt-01). */
function belongsTo(template: DoctorRxTemplate, scope: RxTemplateScope): boolean {
  return (
    template.scope === scope ||
    (scope === "test_results" && template.scope === "point_of_care")
  );
}

export function useSectionTemplates(
  token: string | null | undefined,
  scope: RxTemplateScope,
): DoctorRxTemplate[] {
  const [all, setAll] = useState<readonly DoctorRxTemplate[]>(NO_TEMPLATES);

  useEffect(() => {
    if (!token) {
      setAll(NO_TEMPLATES);
      return;
    }
    const existing = sharedByToken.get(token);
    const shared: Shared = existing ?? {
      token,
      templates: NO_TEMPLATES,
      listeners: new Set(),
      request: 0,
    };
    const listener = () => setAll(shared.templates);
    shared.listeners.add(listener);
    if (!existing) {
      sharedByToken.set(token, shared);
      void load(shared);
    }
    listener();
    return () => {
      shared.listeners.delete(listener);
      if (shared.listeners.size === 0) sharedByToken.delete(token);
    };
  }, [token]);

  return useMemo(
    () =>
      all.filter(
        (template) => belongsTo(template, scope) && templateHasScopedContent(template, scope),
      ),
    [all, scope],
  );
}
