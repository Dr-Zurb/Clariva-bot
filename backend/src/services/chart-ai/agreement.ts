/**
 * Clinical agreement shown to the doctor.
 * The owner approved these sentences on 28 Nov 2026.
 * A lawyer has not reviewed them. The reading copy is docs/Legal/shown/clinical-ai-doctor-agreement.md.
 * Change the version if the sentences change.
 */

export const CLINICAL_AI_AGREEMENT_VERSION = '2026-11-26';

export const CLINICAL_AI_AGREEMENT_APPROVAL = 'owner_approved' as const;

export const CLINICAL_AI_AGREEMENT_POINTS: readonly string[] = [
  'Clinical AI sends the words you type or dictate about a visit to OpenAI, after the mask hides names, phone numbers, and emails it recognises.',
  'Groq may receive consult audio for a transcript. The browser speech service may receive dictation audio. Zero data retention is not confirmed for any of these.',
  'The purpose is to write what you said into the visit note. The model does not choose a diagnosis, a medicine, or a dose.',
  'You stay responsible for the note and for every clinical decision.',
  'Patient consent is collected as it rolls out. A patient who withdraws is not sent to the model again. Today’s chart parsing still runs while consent is missing.',
  'Turning clinical AI off withdraws this agreement. A new wording asks you again.',
];
