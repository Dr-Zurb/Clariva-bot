/**
 * Objective custom-section engine (obj-13).
 *
 * Reuses — does NOT fork — the shipped subjective custom-subsection engine
 * (`custom-subsections.ts`): same `CustomSubsection` identity (`custom_block:<uuid>`),
 * the same add/edit/remove/serialize/seed helpers, and the same doctor-default
 * template shape. The only objective-specific concerns live here:
 *   - per-doctor default persistence to `doctor_settings.objective_custom_sections`.
 *
 * Storage (prescribe-pad pad-10, migration 299): a visit's Objective custom
 * sections are saved in `prescriptions.objective_custom_sections`, like the
 * Assessment and Plan ones, and print as their own blocks after Examination.
 * This replaces obj-13's rule (OBJ-D2) of adding their text to the end of
 * `examination_findings`; rows saved before 299 keep their text there.
 */
import {
  CUSTOM_SUBSECTIONS_MAX,
  customSubsectionsStructureKey,
  customSubsectionsToDefaultTemplate,
  seedCustomSubsectionsFromDefault,
  serializeCustomSubsections,
  type CustomSubsection,
} from "@/lib/cockpit/custom-subsections";

export type { CustomSubsection } from "@/lib/cockpit/custom-subsections";

export const OBJECTIVE_CUSTOM_SECTIONS_MAX = CUSTOM_SUBSECTIONS_MAX;

/** Plain-text form of the sections ("" when empty). No longer added to the exam text (pad-10). */
export function serializeObjectiveCustomSections(sections: CustomSubsection[]): string {
  return serializeCustomSubsections(sections);
}

/** Strip visit bodies; keep titles/structure for the per-doctor default template. */
export function objectiveCustomSectionsToDefaultTemplate(
  sections: CustomSubsection[],
): CustomSubsection[] {
  return customSubsectionsToDefaultTemplate(sections);
}

/** Clone a doctor default into a fresh visit (ids preserved, empty bodies). */
export function seedObjectiveCustomSectionsFromDefault(
  defaults: CustomSubsection[],
): CustomSubsection[] {
  return seedCustomSubsectionsFromDefault(defaults);
}

/** Stable structural signature (titles only) for autosaving the per-doctor default. */
export function objectiveCustomSectionsStructureKey(sections: CustomSubsection[]): string {
  return customSubsectionsStructureKey(sections);
}

/** Persist the doctor's objective custom-section default (titles/structure only). */
export async function saveObjectiveCustomSectionsDefault(
  token: string,
  sections: CustomSubsection[],
): Promise<void> {
  const { patchDoctorSettings } = await import("@/lib/api");
  await patchDoctorSettings(token, {
    objective_custom_sections: objectiveCustomSectionsToDefaultTemplate(sections),
  });
}
