/**
 * One ask on the Social board.
 * A named count stays on the title skill, so 10 stays 10 and 30 stays 20.
 * Every other question goes to the coach. She decides when a list is the answer.
 * No specialty, and none given in this chat, goes to the coach so she can ask once.
 * The list does not create a card.
 */

import { ForbiddenError } from '../../utils/errors';
import { askHaloSense, type HaloSenseAskResult, type HaloSenseDeps, type HaloSenseStreamHooks } from './ask';
import type { QuestionsLeft } from './allowance';
import { suggestIdeaTitles, type IdeaTitleDeps } from './idea-titles';
import { isChartRecordPage, resolveServerPage } from './pages';
import { profileTextForSkill } from './profile';
import { LIORA_NOT_ON_PAGE, type LioraMessage } from './rules';
import { practiceAnswered, profileHasSpecialty } from './skills/coach';
import {
  ideaSteerIsClinical,
  ideaTitleCountFromQuestion,
  ideaTitleCountIsNamed,
  ideaTitleReplyText,
  questionWantsIdeaTitles,
} from './skills/idea-titles';

export interface HaloSenseTitleReply {
  kind: 'titles';
  text: string;
  titles: string[];
}

export interface HaloSenseAnswer extends QuestionsLeft {
  reply: HaloSenseAskResult['reply'] | HaloSenseTitleReply;
  resetsAt: string;
  sentAs?: string;
}

function titleDeps(
  deps: Partial<HaloSenseDeps> | undefined,
  profile: IdeaTitleDeps['profile'] | undefined,
  signal?: AbortSignal
): Partial<IdeaTitleDeps> | undefined {
  if (!deps && !profile && !signal) return undefined;
  return {
    ...(deps?.store ? { store: deps.store } : {}),
    ...(deps?.now ? { now: deps.now } : {}),
    ...(deps?.zone ? { zone: deps.zone } : {}),
    ...(deps?.callModel
      ? {
          // The title list keeps its own one-message call. A shared test double still receives the prompt string.
          callModel: (prompt: string, callSignal?: AbortSignal) =>
            (
              deps.callModel as unknown as (
                prompt: string,
                signal?: AbortSignal
              ) => Promise<{ text: string; tokensSent: number; tokensReceived: number }>
            )(prompt, callSignal ?? signal),
        }
      : {}),
    ...(deps?.audit ? { audit: deps.audit } : {}),
    ...(deps?.enabled !== undefined ? { enabled: deps.enabled } : {}),
    ...(deps?.dailyLimit !== undefined ? { dailyLimit: deps.dailyLimit } : {}),
    ...(deps?.freeTotal !== undefined ? { freeTotal: deps.freeTotal } : {}),
    ...(deps?.isPaying ? { isPaying: deps.isPaying } : {}),
    ...(deps?.earlierLimit !== undefined ? { earlierLimit: deps.earlierLimit } : {}),
    ...(deps?.modelName ? { modelName: deps.modelName } : {}),
    ...(deps?.patientNames ? { patientNames: deps.patientNames } : {}),
    ...(profile ? { profile } : {}),
    ...(deps?.providers
      ? {
          board: async (): Promise<string | null> =>
            deps.providers?.board?.({
              pageKey: '/dashboard/social',
              pageKind: 'content',
              pageName: 'Social board',
            }) ?? null,
        }
      : {}),
    ...(signal ? { signal } : {}),
  };
}

/** True when a named-count list may run. A failed profile read does not block it. */
async function specialtyAllowsList(
  input: { doctorId: string; earlier?: readonly { role: string; text: string }[] },
  deps?: Partial<HaloSenseDeps>
): Promise<boolean> {
  if (practiceAnswered(input.earlier ?? [])) return true;
  try {
    const text = deps?.providers?.profile
      ? deps.providers.profile({
          pageKey: '/dashboard/social',
          pageKind: 'content',
          pageName: 'Social board',
        })
      : await profileTextForSkill(input.doctorId, deps?.store ? { store: deps.store, enabled: true } : undefined);
    if (text === null) return true;
    return profileHasSpecialty(text);
  } catch {
    return true;
  }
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
    shown?: readonly string[];
    appointmentId?: string;
    patientId?: string;
    draft?: string;
  },
  deps?: Partial<HaloSenseDeps>,
  hooks?: HaloSenseStreamHooks
): Promise<HaloSenseAnswer> {
  if (hooks?.signal.aborted) {
    return { reply: { kind: 'text', text: '' }, asksLeft: 0, resetsAt: new Date(0).toISOString() };
  }
  const page = resolveServerPage(input.pageKey);
  if (page.kind === 'one-patient' && !isChartRecordPage(input.pageKey)) {
    throw new ForbiddenError(LIORA_NOT_ON_PAGE);
  }
  const namedCount =
    input.pageKey === '/dashboard/social' &&
    questionWantsIdeaTitles(input.question) &&
    ideaTitleCountIsNamed(input.question) &&
    !ideaSteerIsClinical(input.question);
  if (namedCount && (await specialtyAllowsList(input, deps))) {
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
        shown: input.shown,
        question: input.question,
        earlier: input.earlier,
        capped: aim.capped,
      },
      titleDeps(deps, profile, hooks?.signal)
    );
    const left: QuestionsLeft = {
      asksLeft: list.asksLeft,
      ...(list.freeLeft === undefined ? {} : { freeLeft: list.freeLeft }),
    };
    const result: HaloSenseAnswer = {
      reply: {
        kind: 'titles',
        text: ideaTitleReplyText(list.titles, list.capped),
        titles: list.titles,
      },
      ...left,
      resetsAt: list.resetsAt,
      ...(list.sentAs ? { sentAs: list.sentAs } : {}),
    };
    hooks?.onStart(result.sentAs);
    hooks?.onReply(result.reply, false);
    hooks?.onEnd(left, result.resetsAt);
    return result;
  }
  return askHaloSense(input, deps, hooks);
}
