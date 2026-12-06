/**
 * What is actually known about each clinical AI provider.
 * Dates stay empty until the owner records a grant. Do not fill them in code.
 */

export type ClinicalProviderId = 'openai' | 'groq' | 'browser_speech';

export interface ClinicalProviderTerm {
  provider: ClinicalProviderId;
  usedFor: string;
  retention: string;
  training: string;
  region: string;
  /** `not_confirmed` until the owner records a grant. */
  zeroRetention: 'not_confirmed';
  /** ISO date once the owner records it. Null until then. */
  confirmedOn: null;
}

export const CLINICAL_PROVIDER_TERMS: readonly ClinicalProviderTerm[] = [
  {
    provider: 'openai',
    usedFor: 'Chart parsers and the clinical agent',
    retention: 'API default. Abuse logs may be kept. Zero data retention is not confirmed for clinical data.',
    training: 'The API is not used for training by default.',
    region: 'Not confirmed for clinical data.',
    zeroRetention: 'not_confirmed',
    confirmedOn: null,
  },
  {
    provider: 'groq',
    usedFor: 'Consult transcripts. Switched off; no consult audio is sent.',
    retention: 'Not confirmed for clinical data.',
    training: 'Not confirmed for clinical data.',
    region: 'Not confirmed for clinical data.',
    zeroRetention: 'not_confirmed',
    confirmedOn: null,
  },
  {
    provider: 'browser_speech',
    usedFor: 'Dictation in the browser',
    retention: 'The browser vendor processes the audio. Not confirmed for clinical data.',
    training: 'Not confirmed for clinical data.',
    region: 'Not confirmed for clinical data.',
    zeroRetention: 'not_confirmed',
    confirmedOn: null,
  },
];
