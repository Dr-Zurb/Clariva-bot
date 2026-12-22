"use client";

/**
 * <MedicineCaptureBar> — one-line Plan medicine capture.
 *
 * Bare names open one dropdown: frequent/saved combos commit a full card;
 * drug_master names only autocomplete into the field. The right arrow, or a
 * combo's edit button, puts the row in the field and adds nothing. Enter on the
 * typed line still parses + silently merges catalog. Sig tokens hide the picker.
 * Saved medicine templates sit under the combos (TPL-D1); Enter skips them
 * until the doctor moves to one.
 */

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import DrugAutocomplete from "@/components/ehr/DrugAutocomplete";
import { type RxMedicine } from "@/components/cockpit/rx/RxFormContext";
import { useDoctorMedicineCombos } from "@/hooks/useDoctorMedicineCombos";
import { countTemplateUse, useSectionTemplates } from "@/hooks/useSectionTemplates";
import { searchDrugs } from "@/lib/api";
import type { DoctorMedicineCombo } from "@/lib/api/doctor-medicine-combos";
import {
  formatMedicineComboLine,
  rxMedicineFromComboLine,
} from "@/lib/cockpit/medicine-combo-line";
import {
  lineHasSigDetails,
  parseMedicineLine,
  unrecognisedMedicineResidue,
} from "@/lib/cockpit/medicine-line-parse";
import {
  formatMedicineComboHint,
  matchMedicineCombos,
} from "@/lib/cockpit/medicine-combos";
import { matchSectionTemplates } from "@/lib/cockpit/section-template-suggestions";
import { MAX_CLEAN_NAME_WORDS } from "@/lib/cockpit/should-request-ai-med-parse";
import { formatDrugMasterCaptureLine } from "@/lib/drug-master-catalog";
import {
  mergeCatalogDrugIntoRxMedicine,
  nameWorthCatalogLookup,
  pickUnambiguousCatalogDrug,
  rxMedicineFromCombo,
  rxMedicineFromParsed,
} from "@/lib/cockpit/rx-medicine-from-capture";
import { formatMedicineSigWithStrength } from "@/lib/medicineCodes";
import type { DrugMasterRow } from "@/types/drug-master";
import type { DoctorRxTemplate } from "@/types/rx-template";

export interface MedicineCaptureBarProps {
  token: string;
  disabled?: boolean;
  /**
   * Commit one or more Plan medicine rows (deterministic parse or combo).
   * Parent owns insert / densification.
   */
  onAddMedicines: (medicines: RxMedicine[]) => void;
  /** Add a saved medicines template to the list. */
  onPickTemplate: (template: DoctorRxTemplate) => void;
}

export function MedicineCaptureBar({
  token,
  disabled = false,
  onAddMedicines,
  onPickTemplate,
}: MedicineCaptureBarProps) {
  const [text, setText] = useState("");
  const committingRef = useRef(false);
  /**
   * The catalog drug the doctor last picked from the dropdown. Picking only
   * fills the line, so the commit links this drug (its `drugMasterId` drives
   * the interaction and allergy checks) when the committed line still names it.
   */
  const pickedDrugRef = useRef<DrugMasterRow | null>(null);
  /** The combo the doctor put in the box to edit; its line may be changed. */
  const [comboInBox, setComboInBox] = useState<DoctorMedicineCombo | null>(
    null
  );
  const { combos, clearCombo } = useDoctorMedicineCombos(token);
  const templates = useSectionTemplates(token, "medicines");

  const focusInput = useCallback(() => {
    requestAnimationFrame(() =>
      document.getElementById("medicine-capture-bar")?.focus()
    );
  }, []);

  const commitMedicines = useCallback(
    (medicines: RxMedicine[]) => {
      const named = medicines.filter((m) => m.medicineName.trim().length > 0);
      if (named.length === 0) return;
      onAddMedicines(named);
      pickedDrugRef.current = null;
      setComboInBox(null);
      setText("");
      focusInput();
    },
    [onAddMedicines, focusInput]
  );

  const parsedPreview = useMemo(() => {
    if (!text.trim() || !lineHasSigDetails(text)) return null;
    return parseMedicineLine(text);
  }, [text]);

  const isSigLine = parsedPreview != null;
  const matchingCombos = useMemo(
    () => (isSigLine ? [] : matchMedicineCombos(combos, text)),
    [combos, isSigLine, text]
  );

  const matchingTemplates = useMemo(
    () =>
      isSigLine
        ? []
        : matchSectionTemplates({ query: text, templates, scope: "medicines" }),
    [isSigLine, templates, text]
  );

  const extraOptions = useMemo(
    () => [
      ...matchingCombos.map((combo, idx) => ({
        id: `${combo.nameKey}:${combo.lastUsedAt}:${idx}`,
        label: formatMedicineComboHint(combo),
        badge: idx === 0 ? "Most frequent" : undefined,
      })),
      ...matchingTemplates,
    ],
    [matchingCombos, matchingTemplates]
  );

  const comboMedicine = useMemo(
    () => (comboInBox ? rxMedicineFromComboLine(comboInBox, text) : null),
    [comboInBox, text]
  );
  const comboUnchanged =
    comboInBox != null && text.trim() === formatMedicineComboLine(comboInBox);
  /**
   * What Enter will add. Nothing for a bare name: the list is open then, and
   * Enter takes its highlighted row.
   */
  const preview =
    isSigLine || comboUnchanged ? (comboMedicine ?? parsedPreview) : null;
  const previewResidue =
    parsedPreview && !comboUnchanged
      ? unrecognisedMedicineResidue(parsedPreview)
      : "";
  const previewSig = preview
    ? formatMedicineSigWithStrength({ ...preview, instructions: "" })
    : "";
  const showPlainTextHint =
    !preview &&
    matchingCombos.length === 0 &&
    text.trim().split(/\s+/).filter(Boolean).length > MAX_CLEAN_NAME_WORDS;

  const commitDeterministic = useCallback(
    async (fallback: RxMedicine) => {
      committingRef.current = true;
      try {
        const name = fallback.medicineName.trim();
        if (!token || !name || !nameWorthCatalogLookup(name)) {
          commitMedicines([fallback]);
          return;
        }

        let results: DrugMasterRow[] = [];
        try {
          const res = await searchDrugs(token, name, { limit: 8 });
          results = res.data.results;
        } catch {
          commitMedicines([fallback]);
          return;
        }

        const match = pickUnambiguousCatalogDrug(name, results);
        if (match) {
          commitMedicines([mergeCatalogDrugIntoRxMedicine(fallback, match)]);
          return;
        }

        commitMedicines([fallback]);
      } finally {
        committingRef.current = false;
      }
    },
    [token, commitMedicines]
  );

  const pickExtraById = useCallback(
    (id: string) => {
      const picked = matchingTemplates.find((option) => option.id === id);
      if (picked) {
        onPickTemplate(picked.template);
        countTemplateUse(token, picked.template);
        pickedDrugRef.current = null;
        setComboInBox(null);
        setText("");
        focusInput();
        return;
      }
      const idx = extraOptions.findIndex((option) => option.id === id);
      const combo = matchingCombos[idx];
      if (!combo) return;
      commitMedicines([rxMedicineFromCombo(combo)]);
    },
    [
      extraOptions,
      matchingCombos,
      matchingTemplates,
      commitMedicines,
      focusInput,
      onPickTemplate,
      token,
    ]
  );

  const fillComboById = useCallback(
    (id: string) => {
      const idx = extraOptions.findIndex((option) => option.id === id);
      const combo = matchingCombos[idx];
      if (!combo) return;
      pickedDrugRef.current = null;
      setComboInBox(combo);
      setText(formatMedicineComboLine(combo));
    },
    [extraOptions, matchingCombos]
  );

  const clearComboById = useCallback(
    (id: string) => {
      const idx = extraOptions.findIndex((option) => option.id === id);
      const combo = matchingCombos[idx];
      if (!combo) return;
      void clearCombo(combo);
    },
    [clearCombo, extraOptions, matchingCombos]
  );

  const handleEnter = useCallback(() => {
    if (committingRef.current) return;
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    if (comboMedicine) {
      // An edited combo with no catalog link gets the same look-up as a typed
      // line, so the allergy and interaction checks can run.
      if (comboUnchanged || comboMedicine.drugMasterId) {
        commitMedicines([comboMedicine]);
      } else {
        void commitDeterministic(comboMedicine);
      }
      return;
    }

    const parsed = parseMedicineLine(trimmed);
    if (!parsed?.medicineName) return;
    const fallback = rxMedicineFromParsed(parsed);

    const picked = pickedDrugRef.current;
    if (
      picked &&
      parsed.medicineName.trim().toLowerCase() ===
        picked.generic_name.trim().toLowerCase()
    ) {
      commitMedicines([mergeCatalogDrugIntoRxMedicine(fallback, picked)]);
      return;
    }

    if (token && nameWorthCatalogLookup(parsed.medicineName)) {
      void commitDeterministic(fallback);
      return;
    }
    commitMedicines([fallback]);
  }, [
    text,
    disabled,
    token,
    comboMedicine,
    comboUnchanged,
    commitDeterministic,
    commitMedicines,
  ]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || disabled) return;
    if (e.key !== "Enter") return;
    e.preventDefault();
    handleEnter();
  };

  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-stretch gap-1.5">
        <div className="min-w-0 flex-1" onKeyDown={handleKeyDown}>
          <DrugAutocomplete
            inputId="medicine-capture-bar"
            value={text}
            onChange={(next) => {
              setText(next);
              // An emptied box is a fresh start, not an edit of the last combo.
              if (!next.trim()) setComboInBox(null);
            }}
            onSelect={(drug) => {
              pickedDrugRef.current = drug;
              setComboInBox(null);
              setText(formatDrugMasterCaptureLine(drug));
            }}
            extraOptions={extraOptions}
            onSelectExtra={pickExtraById}
            onClearExtra={clearComboById}
            onFillExtra={fillComboById}
            token={token}
            placeholder="Add medicine — type a full line and press Enter (e.g. amlodipine 5 mg 2 tab od 30 days after food)"
            disabled={disabled}
            selectionDisabled={isSigLine}
          />
        </div>
      </div>

      {preview ? (
        <p className="text-[11px] text-muted-foreground" aria-live="polite">
          <kbd className="rounded border border-border bg-muted px-1">↵</kbd>{" "}
          adds{" "}
          <span className="font-medium text-foreground">
            {preview.medicineName}
          </span>
          {previewSig ? <> · {previewSig}</> : null}
          {previewResidue ? (
            <>
              {" "}
              · didn&apos;t understand:{" "}
              <span className="italic">&ldquo;{previewResidue}&rdquo;</span>
            </>
          ) : null}
        </p>
      ) : showPlainTextHint ? (
        <p className="text-[11px] text-muted-foreground" aria-live="polite">
          <kbd className="rounded border border-border bg-muted px-1">↵</kbd>{" "}
          adds as plain text — no dose or frequency recognised
        </p>
      ) : null}
    </div>
  );
}
