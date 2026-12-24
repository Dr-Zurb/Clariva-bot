/**
 * Sorts a visit question (cai-05, cai-65).
 * This file does not write a reply. Unsure counts as clinical.
 * A question mark is clinical, and that only switches on the reply check's strict mode.
 * The keyword reader still reads this kind until cai-66 retires it.
 * The words of the question are not logged.
 */

export type ChartQuestionKind = 'documentation' | 'lookup' | 'writing' | 'clinical';

const WRITING =
  /\b(caption|hook|reel|instagram|write a post|patient message|whatsapp message|write a message)\b/i;
const LOOKUP =
  /\b(what(?:'s| is) on the (?:prescription|chart)|what does|what is|what are|what's a|show me the)\b/i;
const GREETING =
  /^(?:hey|hi|hello|thanks|thank you|good morning|good evening|good night|bruh|ok|okay|sure)(?:[\s,]+(?:how are you|how're you|what(?:'s| is) up))?[?.!\s]*$/i;
const READBACK =
  /\b(?:what have i written|written so far|summarize(?: this visit)?|read (?:it |this |that )?back)\b/i;
const CLINICAL =
  /\b(what should|should i|which (?:antibiotic|medicine|drug|dose|test|painkiller)|likely|probable|diagnos\w*|is this|could (?:this|it) be|do i need|what do you think|what would you|what dose|anything (?:else|missing)|guidelines?|recommend|interpret|next step|dose right|is \d+|is (?:that|the dose|bd) enough|best (?:drug|medicine|test|antibiotic)|what (?:medicine|drug|dose|antibiotic) (?:should|to give)|can i give)\b/i;
const DOCUMENT =
  /\b(fever|bukhar|bukhaar|cough|khansi|headache|head ache|sir dard|sar dard|body ?ache|badan dard|vomiting|ulti|loose motions|pain|pcm|paracetamol|crocin|dolo|calpol|metformin|cbc|dengue|review in|follow[- ]?up|same as last|the usual|change |remove |make it)\b/i;

export function isGreeting(question: string): boolean {
  return GREETING.test(question.trim());
}

/** A real clinical cue. A bare question mark is not one. */
export function clinicalCue(question: string): boolean {
  return CLINICAL.test(question);
}

export function documentableChartQuestion(question: string): boolean {
  return DOCUMENT.test(question);
}

export function routeChartQuestion(question: string): ChartQuestionKind {
  if (isGreeting(question)) return 'documentation';
  if (WRITING.test(question)) return 'writing';
  if (CLINICAL.test(question)) return 'clinical';
  if (LOOKUP.test(question)) return 'lookup';
  if (READBACK.test(question)) return 'documentation';
  if (DOCUMENT.test(question)) return 'documentation';
  if (question.includes('?')) return 'clinical';
  return 'documentation';
}

function modelSaysClinical(turnType: string | null | undefined): boolean {
  const turn = (turnType ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  return turn === 'clinical' || turn === 'clinical question';
}

const GENERAL =
  /^\s*(?:what(?:'s| is| are)|what does|what do|explain|define|tell me about|how does|how do)\s+(?:an?\s+|the\s+)?(.+?)(?:\s+(?:mean|do|work|used for|for))?\s*[?.!]*\s*$/i;

/**
 * The subject of "what is HbA1c?" or "explain metformin", or null.
 * The caller checks that the subject is only a medicine or a test, so "what is the diagnosis?" is not one.
 */
export function generalQuestionSubject(question: string): string | null {
  if (clinicalCue(question)) return null;
  return GENERAL.exec(question)?.[1]?.trim() || null;
}

/** Either the router or the model's turn type. One clinical signal is enough. */
export function clinicalSignal(question: string, turnType?: string | null): boolean {
  if (isGreeting(question)) return false;
  if (/^\s*which\b/i.test(question) && routeChartQuestion(question) !== 'clinical') return false;
  return routeChartQuestion(question) === 'clinical' || modelSaysClinical(turnType);
}

/**
 * The type that is counted. Clinical wins when the model and the router disagree.
 * Otherwise the model's turn type is used when it sent one.
 */
export function finalQuestionType(question: string, turnType?: string | null): string {
  if (clinicalSignal(question, turnType)) return 'clinical';
  const turn = (turnType ?? '').trim();
  if (turn) return turn;
  return routeChartQuestion(question);
}
