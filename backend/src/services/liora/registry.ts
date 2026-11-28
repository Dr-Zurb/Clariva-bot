/**
 * The skill list. Adding a skill is one file and one line here.
 * The core never imports a skill by name.
 */

import { boardTextForSkill } from './board';
import { guideSlice } from './guide/guide';
import type { LioraDataClass } from './pages';
import { notesTextForSkill } from './notes';
import { profileTextForSkill } from './profile';
import { loadLioraSkills, selectLioraSkill, type LioraProvider, type LioraSkill } from './rules';
import { appHelpSkill } from './skills/app-help';
import { chartAgentSkill } from './skills/chart-agent';
import { coachSkill } from './skills/coach';
import { ideaNoteSkill } from './skills/idea-note';
import { writingSkill } from './skills/writing';
import type { LioraStore } from './store';

export const lioraSkills = loadLioraSkills([
  chartAgentSkill,
  ideaNoteSkill,
  writingSkill,
  coachSkill,
  appHelpSkill,
]);
export { IDEA_TITLE_SKILL } from './skills/idea-titles';

export function lioraProviders(): Partial<Record<LioraDataClass, LioraProvider>> {
  return {
    app: (ctx) => guideSlice(ctx.pageKey),
  };
}

/**
 * Profile is always offered. Board state is read only when the chosen skill declares it.
 * A failed read is null. The skill still runs, and the audit leaves that class out.
 */
export async function lioraAskProviders(input: {
  doctorId: string;
  correlationId: string;
  store: LioraStore;
  skills: readonly LioraSkill[];
  pageKey: string;
}): Promise<Partial<Record<LioraDataClass, LioraProvider>>> {
  const providers = lioraProviders();
  const profile = await profileTextForSkill(input.doctorId, { store: input.store, enabled: true });
  providers.profile = (): string | null => profile;
  const chosen = selectLioraSkill(input.skills, input.pageKey);
  if (chosen?.dataClasses.includes('notes')) {
    const notes = await notesTextForSkill(input.doctorId, input.correlationId, {
      store: input.store,
      enabled: true,
    });
    providers.notes = (): string | null => notes;
  }
  if (chosen?.dataClasses.includes('board')) {
    const board = await boardTextForSkill(input.doctorId, input.correlationId);
    providers.board = (): string | null => board;
  }
  return providers;
}
