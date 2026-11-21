/**
 * The skill list. Adding a skill is one file and one line here.
 * The core never imports a skill by name.
 */

import { guideSlice } from './guide/guide';
import { loadLioraSkills, type LioraProvider } from './rules';
import { appHelpSkill } from './skills/app-help';
import { ideaNoteSkill } from './skills/idea-note';
import type { LioraDataClass } from './pages';

export const lioraSkills = loadLioraSkills([ideaNoteSkill, appHelpSkill]);
export { IDEA_TITLE_SKILL } from './skills/idea-titles';

export function lioraProviders(): Partial<Record<LioraDataClass, LioraProvider>> {
  return {
    app: (ctx) => guideSlice(ctx.pageKey),
  };
}
