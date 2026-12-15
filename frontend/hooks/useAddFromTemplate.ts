"use client";

import { useCallback, useRef } from "react";
import {
  rxFormReducer,
  useRxForm,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { templateAddNotice, type TemplateAdd } from "@/lib/cockpit/template-add";
import { postTemplateNotice, templateNoticeKey } from "@/lib/cockpit/template-notice-store";
import type { DoctorRxTemplate, RxTemplateScope } from "@/types/rx-template";

function changedFields(before: RxFormFields, after: RxFormFields): {
  before: Partial<RxFormFields>;
  after: Partial<RxFormFields>;
} {
  const keys = (Object.keys(after) as (keyof RxFormFields)[]).filter(
    (key) => after[key] !== before[key],
  );
  const pick = (fields: RxFormFields): Partial<RxFormFields> =>
    Object.fromEntries(keys.map((key) => [key, fields[key]]));
  return { before: pick(before), after: pick(after) };
}

/** Says what a template did, with its Undo: under the section's box, or beside a whole tab's buttons. */
export function showTemplateNotice({
  visitId,
  scope,
  sectionId,
  templateName,
  result,
}: {
  visitId: string;
  scope: RxTemplateScope;
  sectionId?: string;
  templateName: string;
  result: TemplateAdd;
}): void {
  const text = templateAddNotice(scope, templateName, result);
  // A whole tab's line is cut short on a phone, so what must not be missed pops
  // up. With nothing added, the last template's Undo stays.
  const isWhole = scope.endsWith("_full");
  if (isWhole && result.added === 0) {
    window.alert(text);
    return;
  }
  const shown = postTemplateNotice(templateNoticeKey(visitId, scope, sectionId), {
    text,
    ...result.undo,
  });
  const missed = (result.leftOut ?? 0) + (result.failed ?? 0);
  // Never leave the doctor wondering why nothing happened.
  if (isWhole ? missed > 0 : !shown && result.added === 0) window.alert(text);
}

export interface AddFromTemplateOptions {
  /** Undo for what the form does not hold, such as medicine row ids. */
  onUndo?: () => void;
  /** Part of a larger template, which says what happened and offers Undo itself. */
  quiet?: boolean;
  /** For one of the doctor's own sections, which share one scope. */
  sectionId?: string;
}

/**
 * Puts a template on the note as one step that can be undone, and says what it
 * did under the section's box (TPL-D1). `add` gets the note as it is now.
 */
export function useAddFromTemplate() {
  const { appointmentId, state, dispatch } = useRxForm();
  const stateRef = useRef(state);
  stateRef.current = state;

  return useCallback(
    (
      scope: RxTemplateScope,
      template: Pick<DoctorRxTemplate, "name">,
      add: (fields: RxFormFields) => TemplateAdd,
      { onUndo, quiet = false, sectionId }: AddFromTemplateOptions = {},
    ): TemplateAdd => {
      let result = add(stateRef.current.fields);
      if (result.added > 0) {
        const next = result.actions.reduce(rxFormReducer, stateRef.current);
        const change = changedFields(stateRef.current.fields, next.fields);
        dispatch({ type: "PATCH_FIELDS", patch: change.after });
        result = { ...result, undo: { ...change, onUndo } };
      }
      if (!quiet) {
        showTemplateNotice({
          visitId: appointmentId,
          scope,
          sectionId,
          templateName: template.name,
          result,
        });
      }
      return result;
    },
    [appointmentId, dispatch],
  );
}
