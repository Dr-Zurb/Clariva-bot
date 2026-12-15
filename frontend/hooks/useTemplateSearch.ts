"use client";

import { useCallback, useMemo, useRef } from "react";
import { useRxForm, type RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import { useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import { countTemplateUse, useSectionTemplates } from "@/hooks/useSectionTemplates";
import {
  matchSectionTemplates,
  type SearchableTemplateScope,
  type SectionTemplateSuggestion,
} from "@/lib/cockpit/section-template-suggestions";
import type { TemplateAdd } from "@/lib/cockpit/template-add";
import type { DoctorRxTemplate } from "@/types/rx-template";

/** This section's templates that fit the typed text. */
export function useTemplateSuggestions(
  token: string,
  scope: SearchableTemplateScope,
  query: string,
): SectionTemplateSuggestion[] {
  const templates = useSectionTemplates(token, scope);
  return useMemo(
    () => matchSectionTemplates({ query, templates, scope }),
    [query, scope, templates],
  );
}

/**
 * Template rows for a section's search box, and what picking one does
 * (TPL-D1). `add` is the section's own add-only rule, the same one its
 * Templates drawer uses.
 */
export function useTemplateSearch(
  scope: SearchableTemplateScope,
  query: string,
  add: (template: DoctorRxTemplate, fields: RxFormFields) => TemplateAdd,
): {
  suggestions: SectionTemplateSuggestion[];
  pickTemplate: (template: DoctorRxTemplate) => TemplateAdd;
  /** For boxes that report the picked row's id. False when it is not a template. */
  pickTemplateById: (id: string) => boolean;
} {
  const { token } = useRxForm();
  const suggestions = useTemplateSuggestions(token, scope, query);
  const addFromTemplate = useAddFromTemplate();
  const addRef = useRef(add);
  addRef.current = add;

  const pickTemplate = useCallback(
    (template: DoctorRxTemplate) => {
      const result = addFromTemplate(scope, template, (fields) =>
        addRef.current(template, fields),
      );
      countTemplateUse(token, template);
      return result;
    },
    [addFromTemplate, scope, token],
  );

  const pickTemplateById = useCallback(
    (id: string) => {
      const picked = suggestions.find((suggestion) => suggestion.id === id);
      if (picked) pickTemplate(picked.template);
      return picked !== undefined;
    },
    [pickTemplate, suggestions],
  );

  return { suggestions, pickTemplate, pickTemplateById };
}
