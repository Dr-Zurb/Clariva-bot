/**
 * Words the chart mask must leave in place.
 * A drug, a test, a complaint word, or a body site stays even when a patient
 * happens to use that word as a name. The Halo Sense mask is unchanged.
 */

const CLINICAL_KEEP_WORDS = [
  // Complaints and symptoms
  'fever', 'cough', 'cold', 'pain', 'ache', 'bodyache', 'headache', 'sugar', 'thyroid',
  'diabetes', 'dengue', 'malaria', 'anxiety', 'migraine', 'asthma', 'pcos', 'pregnancy',
  'pregnant', 'anemia', 'anaemia', 'eczema', 'psoriasis', 'arthritis', 'hypertension',
  'obesity', 'depression', 'covid', 'typhoid', 'cholesterol', 'vitamin', 'vomiting',
  'nausea', 'acidity', 'giddiness', 'weakness', 'fatigue', 'itching', 'rash', 'swelling',
  'breathlessness', 'palpitations', 'dysuria', 'constipation', 'diarrhoea', 'diarrhea',
  'motions', 'loose', 'burning', 'micturition', 'urination', 'heartburn', 'bloating',
  'dizziness', 'vertigo', 'insomnia', 'jaundice', 'wheeze', 'tenderness', 'body',
  'bukhar', 'bukhaar', 'khansi', 'ulti', 'dard', 'kamzori', 'kamjori', 'chakkar',
  'pet', 'sir', 'gala', 'sans', 'sujan', 'khujli', 'jalan', 'peshab', 'dast', 'kabz',
  'thakan', 'sore', 'throat',
  // Body sites the place rule would otherwise drop after "in" / "at"
  'chest', 'abdomen', 'abdominal', 'leg', 'legs', 'arm', 'arms', 'knee', 'knees',
  'back', 'neck', 'head', 'ear', 'ears', 'eye', 'eyes', 'skin', 'foot', 'feet',
  'hand', 'hands', 'shoulder', 'wrist', 'ankle', 'hip', 'thigh', 'stomach', 'tummy',
  'belly', 'mouth', 'tongue', 'tooth', 'teeth', 'nose', 'sinus', 'scalp', 'face',
  'jaw', 'spine', 'loin', 'flank', 'groin', 'breast', 'joint', 'joints', 'muscle',
  'heart', 'lung', 'lungs', 'liver', 'kidney', 'kidneys', 'bladder', 'uterus',
  // Drugs and brands doctors dictate
  'paracetamol', 'pcm', 'crocin', 'dolo', 'calpol', 'combiflam', 'ibuprofen', 'brufen',
  'diclofenac', 'voveran', 'aceclofenac', 'zerodol', 'metformin', 'glycomet',
  'glimepiride', 'amaryl', 'amlodipine', 'amlodac', 'telmisartan', 'telma', 'losartan',
  'atorvastatin', 'ecosprin', 'aspirin', 'azithromycin', 'azee', 'amoxicillin',
  'augmentin', 'clavulanate', 'cetirizine', 'cetzine', 'montelukast', 'montair',
  'levocetirizine', 'pantoprazole', 'pantop', 'pan', 'rabeprazole', 'omeprazole',
  'domperidone', 'ondansetron', 'emeset', 'thyronorm', 'levothyroxine', 'insulin',
  'salbutamol', 'asthalin', 'budesonide', 'foracort', 'sertraline', 'escitalopram',
  'clonazepam', 'alprazolam', 'prednisolone', 'wysolone', 'dexamethasone', 'zincovit',
  'shelcal', 'becosules', 'neurobion', 'evion', 'limcee', 'electral', 'ors',
  'ofloxacin', 'ciprofloxacin', 'norfloxacin', 'nitrofurantoin', 'fluconazole',
  'clotrimazole', 'metrogyl', 'metronidazole', 'folic', 'folvite', 'orofer',
  'cefixime', 'levofloxacin', 'oseltamivir', 'albendazole', 'mebendazole', 'sinarest',
  'allegra', 'fexofenadine', 'cyclopam', 'drotin', 'buscopan', 'meftal', 'betadine',
  'ascoril', 'levolin', 'duolin', 'budecort', 'benadryl', 'saridon', 'disprin',
  'flexon', 'amoxiclav', 'cefpodoxime', 'pregabalin', 'gabapentin', 'folicacid',
  // Multi-word brands and complaint phrases (longer, so they match first)
  'augmentin duo', 'glycomet gp', 'pan d', 'pan-d', 'dolo-650', 'dengue ns1',
  'body ache', 'loose motions', 'chest pain', 'sore throat', 'sir dard', 'pet dard',
  'burning micturition',
  // Tests
  'cbc', 'lft', 'kft', 'tsh', 'hba1c', 'ns1', 'esr', 'crp', 'rbs', 'fbs', 'ppbs',
  'usg', 'ecg', 'echo', 'xray', 'x-ray', 'mri', 'lipid', 'creatinine', 'hemoglobin',
  'haemoglobin', 'platelets', 'widal', 'urine', 'smear', 'culture',
  // Dose and timing words that are also short enough to look like names
  'sos', 'tds', 'qid', 'prn', 'stat', 'bd', 'od', 'hs', 'ac', 'pc', 'mg', 'mcg',
  'ml', 'tab', 'cap', 'syrup', 'gargle', 'gp', 'lc', 'duo',
  // Eponyms the name rule would otherwise treat as people
  'wilson', 'huntington', 'addison', 'marfan', 'fabry', 'pompe', 'gaucher',
  'duchenne', 'thalassemia', 'thalassaemia', 'hemophilia', 'haemophilia',
] as const;

export const CLINICAL_KEEP = new Set<string>(CLINICAL_KEEP_WORDS.map((word) => word.toLowerCase()));

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const CLINICAL_KEEP_RE = new RegExp(
  `\\b(?:${[...CLINICAL_KEEP].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})\\b`,
  'gi',
);

export function isClinicalKeepToken(token: string): boolean {
  return CLINICAL_KEEP.has(token.toLowerCase());
}

/** Hide clinical tokens from the name and place rules, then put the same letters back. */
export function shieldClinicalTokens(text: string): { text: string; slots: string[] } {
  const slots: string[] = [];
  // A fresh regex so lastIndex cannot leak between calls.
  const re = new RegExp(CLINICAL_KEEP_RE.source, 'gi');
  const shielded = text.replace(re, (match) => {
    const id = slots.length;
    slots.push(match);
    return `\uE000${id}\uE001`;
  });
  return { text: shielded, slots };
}

export function restoreClinicalTokens(text: string, slots: readonly string[]): string {
  if (slots.length === 0) return text;
  return text.replace(/\uE000(\d+)\uE001/g, (_match, index: string) => slots[Number(index)] ?? '');
}

/** Drop clinical words out of a patient-name book. A person named Priya stays. */
export function scrubClinicalNames(names: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    const parts = name
      .toLowerCase()
      .split(/\s+/)
      .map((part) => part.replace(/[^a-z]/g, ''))
      .filter((part) => part.length >= 2 && !CLINICAL_KEEP.has(part));
    if (parts.length === 0) continue;
    const next = parts.join(' ');
    if (seen.has(next)) continue;
    seen.add(next);
    out.push(next);
  }
  return out;
}
