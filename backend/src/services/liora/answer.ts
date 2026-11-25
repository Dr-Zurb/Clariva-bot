/**
 * One ask on the Social board.
 * A request for post titles returns a list. Every other question stays app help.
 * The list does not create a card.
 */

import { ForbiddenError } from '../../utils/errors';
import { askHaloSense, type HaloSenseAskResult, type HaloSenseDeps } from './ask';
import { suggestIdeaTitles, type IdeaTitleDeps } from './idea-titles';
import { resolveServerPage } from './pages';
import { LIORA_NOT_ON_PAGE, type LioraMessage } from './rules';
import {
  ideaSteerIsClinical,
  ideaTitleCountFromQuestion,
  ideaTitleReplyText,
  questionWantsIdeaTitles,
} from './skills/idea-titles';

export interface HaloSenseTitleReply {
  kind: 'titles';
  text: string;
  titles: string[];
}

export interface HaloSenseAnswer {
  reply: HaloSenseAskResult['reply'] | HaloSenseTitleReply;
  asksLeft: number;
  resetsAt: string;
  sentAs?: string;
}

function titleDeps(
  deps: Partial<HaloSenseDeps> | undefined,
  profile: IdeaTitleDeps['profile'] | undefined
): Partial<IdeaTitleDeps> | undefined {
  if (!deps && !profile) return undefined;
  return {
    ...(deps?.store ? { store: deps.store } : {}),
    ...(deps?.now ? { now: deps.now } : {}),
    ...(deps?.zone ? { zone: deps.zone } : {}),
    ...(deps?.callModel
      ? {
          // The title list keeps its own one-message call. A shared test double still receives the prompt string.
          callModel: (prompt: string) =>
            (
              deps.callModel as unknown as (
                prompt: string
              ) => Promise<{ text: string; tokensSent: number; tokensReceived: number }>
            )(prompt),
        }
      : {}),
    ...(deps?.audit ? { audit: deps.audit } : {}),
    ...(deps?.enabled !== undefined ? { enabled: deps.enabled } : {}),
    ...(deps?.dailyLimit !== undefined ? { dailyLimit: deps.dailyLimit } : {}),
    ...(deps?.earlierLimit !== undefined ? { earlierLimit: deps.earlierLimit } : {}),
    ...(deps?.modelName ? { modelName: deps.modelName } : {}),
    ...(deps?.patientNames ? { patientNames: deps.patientNames } : {}),
    ...(profile ? { profile } : {}),
  };
}

export async function answerHaloSense(
  input: {
    doctorId: string;
    correlationId: string;
    question: string;
    pageKey: string;
    pageSummary?: string;
    earlier?: readonly LioraMessage[];
    avoid?: readonly string[];
  },
  deps?: Partial<HaloSenseDeps>
): Promise<HaloSenseAnswer> {
  const page = resolveServerPage(input.pageKey);
  if (page.kind === 'one-patient') {
    throw new ForbiddenError(LIORA_NOT_ON_PAGE);
  }
  if (
    input.pageKey === '/dashboard/social' &&
    questionWantsIdeaTitles(input.question) &&
    !ideaSteerIsClinical(input.question)
  ) {
    const aim = ideaTitleCountFromQuestion(input.question);
    const profile = deps?.providers
      ? async (): Promise<string | null> => {
          const text = deps.providers?.profile?.({
            pageKey: page.pageKey,
            pageKind: page.kind,
            pageName: page.name,
          });
          return text ?? null;
        }
      : undefined;
    const list = await suggestIdeaTitles(
      {
        doctorId: input.doctorId,
        correlationId: input.correlationId,
        count: aim.count,
        steer: '',
        avoid: input.avoid ?? [],
        question: input.question,
        earlier: input.earlier,
        capped: aim.capped,
      },
      titleDeps(deps, profile)
    );
    return {
      reply: {
        kind: 'titles',
        text: ideaTitleReplyText(list.titles, list.capped),
        titles: list.titles,
      },
      asksLeft: list.asksLeft,
      resetsAt: list.resetsAt,
      ...(list.sentAs ? { sentAs: list.sentAs } : {}),
    };
  }
  return askHaloSense(input, deps);
}
