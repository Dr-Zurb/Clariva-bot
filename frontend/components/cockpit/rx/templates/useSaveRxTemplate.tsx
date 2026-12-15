"use client";

import { useCallback, useRef, useState } from "react";
import { refreshSectionTemplates } from "@/hooks/useSectionTemplates";
import { createRxTemplate, listRxTemplates, updateRxTemplate } from "@/lib/api";
import { normalizeSuggestionText } from "@/lib/cockpit/section-template-suggestions";
import type { CreateRxTemplatePayload, DoctorRxTemplate } from "@/types/rx-template";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type SameNameAnswer = "cancel" | "rename" | "update";

export interface SaveRxTemplateRequest {
  payload: Omit<CreateRxTemplatePayload, "name">;
  /** e.g. "Save current advice as template — enter a short name:" */
  promptText: string;
  nameSeed: string;
  /** Shown instead of the server's message when saving fails. */
  failedMessage?: string;
}

/**
 * Asks for a name and saves a template (TPL-D1). When the doctor already has
 * one with that name in the same section, asks before changing it, so saving
 * twice never leaves two with one name. Render `sameNameDialog` once.
 */
export function useSaveRxTemplate(token: string) {
  const [saving, setSaving] = useState(false);
  const [sameName, setSameName] = useState<DoctorRxTemplate | null>(null);
  const answerRef = useRef<((answer: SameNameAnswer) => void) | null>(null);

  const answer = (value: SameNameAnswer) => {
    setSameName(null);
    answerRef.current?.(value);
    answerRef.current = null;
  };

  /** The saved template, or undefined when the doctor cancelled or it failed. */
  const saveTemplate = useCallback(
    async ({
      payload,
      promptText,
      nameSeed,
      failedMessage,
    }: SaveRxTemplateRequest): Promise<DoctorRxTemplate | undefined> => {
      let seed = nameSeed;
      setSaving(true);
      try {
        for (;;) {
          const name = window.prompt(promptText, seed)?.trim();
          if (!name) return undefined;

          const saved = (await listRxTemplates(token, payload.scope)).data.templates;
          const existing = saved.find(
            (t) => normalizeSuggestionText(t.name) === normalizeSuggestionText(name),
          );
          if (!existing) {
            const res = await createRxTemplate(token, { name, ...payload });
            refreshSectionTemplates();
            return res.data.template;
          }

          const choice = await new Promise<SameNameAnswer>((resolve) => {
            answerRef.current = resolve;
            setSameName(existing);
          });
          if (choice === "cancel") return undefined;
          if (choice === "update") {
            const { scope: _scope, ...patch } = payload;
            const res = await updateRxTemplate(token, existing.id, patch);
            refreshSectionTemplates();
            return res.data.template;
          }
          seed = `${existing.name.trim()} (2)`;
        }
      } catch (err) {
        window.alert(
          failedMessage ?? (err instanceof Error ? err.message : "Failed to save template"),
        );
        return undefined;
      } finally {
        setSaving(false);
      }
    },
    [token],
  );

  const sameNameDialog = (
    <AlertDialog
      open={sameName !== null}
      onOpenChange={(open) => {
        if (!open) answer("cancel");
      }}
    >
      {sameName ? (
        <AlertDialogContent data-testid="template-same-name">
          <AlertDialogHeader>
            <AlertDialogTitle>You already have “{sameName.name.trim()}”</AlertDialogTitle>
            <AlertDialogDescription>
              Updating it replaces what is saved in it with what is on this visit now. Past
              visits do not change.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              data-testid="template-same-name-rename"
              onClick={() => answer("rename")}
            >
              Use another name
            </Button>
            <AlertDialogAction
              data-testid="template-same-name-update"
              onClick={(e) => {
                // The dialog closes through `answer`, not as a cancel.
                e.preventDefault();
                answer("update");
              }}
            >
              Update template
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : null}
    </AlertDialog>
  );

  return { saving, saveTemplate, sameNameDialog };
}
