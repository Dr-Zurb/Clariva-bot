/**
 * Rare conditions for Halo Sense.
 * Approved 25 Nov 2026. The owner's city stays. A smaller place is still hidden.
 * The list is data. It is not pasted into a prompt.
 */

const RARE_TERMS = [
  'wilson',
  'huntington',
  'motor neurone',
  'motor neuron',
  'mnd',
  'als',
  'cystic fibrosis',
  'haemophilia',
  'hemophilia',
  'sickle cell',
  'gaucher',
  'pompe',
  'fabry',
  'duchenne',
  'progeria',
  'addison',
  'myasthenia gravis',
  'guillain-barre',
  'guillain barre',
  'marfan',
  'ehlers-danlos',
  'ehlers danlos',
  'tuberous sclerosis',
  'neurofibromatosis',
  'phenylketonuria',
  'pku',
  'thalassemia',
  'thalassaemia',
  'retinoblastoma',
  'osteogenesis imperfecta',
] as const;

export const RARE_CONDITIONS: readonly string[] = RARE_TERMS;

export function textHasRareCondition(text: string): boolean {
  const hay = text.toLowerCase().replace(/[’]/g, "'");
  for (const term of RARE_TERMS) {
    const body = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
    if (new RegExp(`\\b${body}\\b`, 'i').test(hay)) return true;
  }
  return false;
}
