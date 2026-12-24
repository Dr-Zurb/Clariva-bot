/**
 * Words the chart mask must leave in place.
 * A drug, a test, a complaint word, or a body site stays even when a patient
 * happens to use that word as a name. The chart parsers and AxoAid on a visit
 * use this. AxoAid on every other page does not.
 */

import { doseFollows } from '../liora/mask';
import type { NameCatalogs } from './name-catalog';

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
  'thakan', 'sore', 'throat', 'zukam', 'jukam', 'sardi', 'nazla', 'kharash', 'matli',
  'ghabrahat', 'bechaini', 'neend', 'bhookh', 'khoon', 'pasina',
  'abscess', 'acne', 'allergy', 'anorexia', 'belching', 'bite', 'bleeding', 'blisters',
  'blurred', 'blurring', 'boil', 'bruising', 'burping', 'chills', 'confusion',
  'congestion', 'convulsions', 'cracks', 'cramps', 'dehydration', 'difficulty',
  'discharge', 'discomfort', 'dry', 'earache', 'edema', 'epistaxis', 'fits',
  'flatulence', 'gas', 'hiccups', 'hives', 'hoarseness', 'indigestion', 'injury',
  'irritation', 'itch', 'itchy', 'leakage', 'lump', 'malaise', 'nosebleed', 'numbness',
  'oedema', 'phlegm', 'piles', 'pimples', 'pus', 'redness', 'reflux', 'restless',
  'ringing', 'ringworm', 'runny', 'seizures', 'shivering', 'shortness', 'sleeplessness',
  'sneezing', 'snoring', 'stiffness', 'stye', 'sunburn', 'sweating', 'swollen',
  'tightness', 'tingling', 'tinnitus', 'tiredness', 'toothache', 'trembling', 'tremors',
  'ulcer', 'ulcers', 'urgency', 'urticaria', 'watering', 'wheezing', 'wound',
  'acid', 'allergic', 'bedwetting', 'burn', 'burns', 'consciousness', 'fainting',
  'feeling', 'hunger', 'insect', 'limp', 'loss', 'memory', 'patches', 'poisoning',
  'shaking', 'smell', 'taste', 'thirst',
  // How bad and how often. "Fever, Severe headache" must not lose "Severe".
  'severe', 'mild', 'moderate', 'high', 'sudden', 'acute', 'chronic', 'continuous',
  'constant', 'intermittent', 'frequent', 'repeated', 'recurrent', 'persistent', 'heavy',
  'irregular', 'missed', 'excessive', 'decreased', 'increased', 'reduced',
  'barking', 'blocked', 'hoarse', 'double', 'oily', 'vaginal', 'menstrual', 'facial',
  'nasal', 'testicular', 'bone', 'bones',
  // Side, time and what brings it on. The place rule takes "in left", "at night" and
  // "in breathing" for a town, and the complaint would lose its meaning.
  'left', 'right', 'both', 'upper', 'lower', 'middle', 'whole', 'entire', 'multiple',
  'night', 'morning', 'evening', 'afternoon', 'daytime', 'childhood', 'birth',
  'rest', 'exertion', 'breathing', 'swallowing', 'walking', 'standing', 'sitting',
  'lying', 'sleep', 'sleeping', 'passing', 'urinating', 'eating', 'chewing', 'climbing',
  'bending', 'lifting', 'hearing', 'seeing', 'speaking', 'vision', 'weight', 'appetite',
  'intercourse', 'defecation', 'menses', 'period', 'periods',
  // Body sites the place rule would otherwise drop after "in" / "at"
  'chest', 'abdomen', 'abdominal', 'leg', 'legs', 'arm', 'arms', 'knee', 'knees',
  'back', 'neck', 'head', 'ear', 'ears', 'eye', 'eyes', 'skin', 'foot', 'feet',
  'hand', 'hands', 'shoulder', 'wrist', 'ankle', 'hip', 'thigh', 'stomach', 'tummy',
  'belly', 'mouth', 'tongue', 'tooth', 'teeth', 'nose', 'sinus', 'scalp', 'face',
  'jaw', 'spine', 'loin', 'flank', 'groin', 'breast', 'joint', 'joints', 'muscle',
  'heart', 'lung', 'lungs', 'liver', 'kidney', 'kidneys', 'bladder', 'uterus',
  'calf', 'calves', 'heel', 'heels', 'sole', 'soles', 'toe', 'toes', 'finger', 'fingers',
  'nails', 'palms', 'elbow', 'elbows', 'forearm', 'forearms', 'armpit', 'armpits',
  'axilla', 'ankles', 'wrists', 'shoulders', 'hips', 'thighs', 'shin', 'shins', 'limb',
  'limbs', 'buttock', 'buttocks', 'waist', 'rib', 'ribs', 'navel', 'umbilicus',
  'epigastrium', 'nipple', 'nipples', 'forehead', 'cheek', 'cheeks', 'lip', 'lips',
  'gum', 'gums', 'eyelid', 'eyelids', 'hair', 'side', 'sides',
  'anus', 'rectum', 'perineum', 'genitals', 'private', 'vagina', 'penis', 'scrotum',
  'testis', 'testes', 'testicle', 'testicles',
  'stool', 'stools', 'sputum', 'vomit', 'vomitus', 'semen', 'saliva', 'blood',
  'abdominis', 'anterior', 'appendix', 'bilateral', 'bowel', 'bowels', 'canal', 'cavity', 'cervical',
  'cervix', 'chin', 'clavicle', 'coccyx', 'colon', 'conjunctiva', 'cornea', 'distal',
  'earlobe', 'epigastric', 'esophagus', 'eyebrow', 'eyebrows', 'eyeball', 'eyelashes', 'femur',
  'fibula', 'foreskin', 'fossa', 'front', 'gallbladder', 'glans', 'hamstring', 'humerus',
  'hypochondrium', 'iliac', 'inguinal', 'inner', 'inside', 'intestine', 'intestines', 'labia',
  'larynx', 'lateral', 'ligament', 'lumbar', 'lumbosacral', 'medial', 'midline', 'mucosa', 'muscles',
  'nail', 'nape', 'nerve', 'nerves', 'nostril', 'nostrils', 'occiput', 'occipital', 'outer',
  'outside', 'ovary', 'ovaries', 'palate', 'palm', 'pancreas', 'parotid', 'patella', 'pelvis',
  'pelvic', 'pharynx', 'popliteal', 'posterior', 'prostate', 'proximal', 'quadrant', 'radius',
  'region', 'retina', 'sacral', 'sacrum', 'scapula', 'shaft', 'site', 'spleen', 'sternum',
  'suprapubic', 'temples', 'tendon', 'thoracic', 'throat', 'tibia', 'tonsil', 'tonsils', 'trachea',
  'tragus', 'ulna', 'unilateral', 'urethra', 'vein', 'veins', 'vulva', 'web',
  // What a complaint is felt in, or brought on by
  'milk', 'food', 'water', 'meals', 'dust', 'sunlight', 'trimester', 'labour', 'coughing', 'talking',
  'running', 'straining', 'micturating', 'gait', 'movement', 'movements',
  'ghutna', 'ghutne', 'kandha', 'kandhe', 'gardan', 'peeth', 'haath', 'seene', 'daant',
  'ungli', 'jaangh', 'pindli', 'talwe',
  // The form in front of a medicine
  'tablet', 'tablets', 'tabs', 'capsule', 'capsules', 'caps', 'syp', 'suspension', 'susp', 'drops',
  'cream', 'ointment', 'oint', 'gel', 'lotion', 'inhaler', 'spray', 'nebulisation', 'neb', 'injection',
  'inj', 'sachet', 'patch', 'forte', 'plus',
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
  'thalassemia', 'thalassaemia', 'hemophilia', 'haemophilia',
] as const;

/** Conditions named after a person. The parsers keep them. A visit hides "Mr Wilson". */
const EPONYMS = ['wilson', 'huntington', 'addison', 'marfan', 'fabry', 'pompe', 'gaucher', 'duchenne'] as const;

/** A number and one of these is a dose. The mask reads the marker to tell a medicine from a town. */
const DOSE_WORDS = new Set(['sos', 'tds', 'qid', 'prn', 'stat', 'bd', 'od', 'hs', 'mg', 'mcg', 'ml']);

export const CLINICAL_KEEP = new Set<string>([...CLINICAL_KEEP_WORDS, ...EPONYMS]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keepPattern(words: Iterable<string>): RegExp {
  const longestFirst = [...new Set(words)].sort((a, b) => b.length - a.length);
  // Part of an email or a handle is not a clinical word.
  return new RegExp(
    `(?<!@[\\w.]*)\\b(?:${longestFirst.map(escapeRegExp).join('|')})\\b(?![\\w.+-]*@)`,
    'gi'
  );
}

const CLINICAL_KEEP_RE = keepPattern(CLINICAL_KEEP);

interface VisitWords {
  pattern: RegExp;
  /** Single-word brands that are not in the list above. "Arpit" is a brand and a first name. */
  brands: ReadonlySet<string>;
  all: ReadonlySet<string>;
}

const visitWords = new WeakMap<NameCatalogs, VisitWords>();

function cleanTerms(terms: readonly string[]): string[] {
  return (
    terms
      .map((term) => term.trim().toLowerCase())
      // The pattern ends on a word edge, so a term must start and end with a letter or a digit.
      .filter((term) => term.length >= 3 && /^[a-z0-9].*[a-z0-9]$/.test(term) && /[a-z]/.test(term))
  );
}

/** The visit also keeps every medicine and test in the loaded catalogs. */
function wordsForVisit(catalogs: NameCatalogs): VisitWords {
  const ready = visitWords.get(catalogs);
  if (ready) return ready;
  const generics = new Set(cleanTerms(catalogs.medicines.map((row) => row.name)));
  const tests = cleanTerms(catalogs.tests.flatMap((row) => [row.label, ...row.terms]));
  const terms = cleanTerms(catalogs.medicines.flatMap((row) => row.terms));
  const all = new Set<string>([...CLINICAL_KEEP_WORDS, ...generics, ...tests, ...terms]);
  const safe = new Set<string>([...CLINICAL_KEEP_WORDS, ...generics, ...tests]);
  const brands = new Set(terms.filter((term) => !term.includes(' ') && !safe.has(term)));
  const next = { pattern: keepPattern(all), brands, all };
  visitWords.set(catalogs, next);
  return next;
}

const TITLE_BEFORE = /\b(?:mr|mrs|ms|smt|shri|dr|miss|named|naam\s+hai)\.?\s+$/i;
const PERSON_AFTER = /^(?:['’]s\b|\s+(?:has|had|came|aaya|aayi|ko|ka|ki|ke|ji)\b|\s*,?\s*\d{1,3}\s*[FfMm]\b)/;
const NEXT_WORD = /^\s+([A-Z][a-z]{2,})\b/;

/** A clinical word used as a name is left for the mask to hide. When unsure about a brand, it is hidden. */
function readsAsPerson(
  word: string,
  before: string,
  after: string,
  words: VisitWords,
  known: ReadonlySet<string>
): boolean {
  if (TITLE_BEFORE.test(before)) return true;
  const key = word.toLowerCase();
  if (!words.brands.has(key)) return known.has(key) && /^[A-Z]/.test(word) && PERSON_AFTER.test(after);
  if (known.has(key)) return true;
  if (PERSON_AFTER.test(after)) return true;
  if (doseFollows(after)) return false;
  const next = NEXT_WORD.exec(after)?.[1]?.toLowerCase();
  return next !== undefined && !words.all.has(next);
}

export function isClinicalKeepToken(token: string): boolean {
  return CLINICAL_KEEP.has(token.toLowerCase());
}

function shieldWith(
  text: string,
  pattern: RegExp,
  skip: (word: string, before: string, after: string) => boolean
): { text: string; slots: string[] } {
  const slots: string[] = [];
  // A fresh regex so lastIndex cannot leak between calls.
  const re = new RegExp(pattern.source, 'gi');
  const shielded = text.replace(re, (match: string, offset: number) => {
    if (skip(match, text.slice(0, offset), text.slice(offset + match.length))) return match;
    const id = slots.length;
    slots.push(match);
    return `${DOSE_WORDS.has(match.toLowerCase()) ? '\uE002' : '\uE000'}${id}\uE001`;
  });
  return { text: shielded, slots };
}

/** Hide clinical tokens from the name and place rules, then put the same letters back. */
export function shieldClinicalTokens(text: string): { text: string; slots: string[] } {
  return shieldWith(text, CLINICAL_KEEP_RE, () => false);
}

/** The visit chat. Adds the loaded medicines and tests, and leaves a word that is used as a name. */
export function shieldVisitTokens(
  text: string,
  catalogs: NameCatalogs,
  known: ReadonlySet<string>
): { text: string; slots: string[] } {
  const words = wordsForVisit(catalogs);
  return shieldWith(text, words.pattern, (word, before, after) => readsAsPerson(word, before, after, words, known));
}

export function restoreClinicalTokens(text: string, slots: readonly string[]): string {
  if (slots.length === 0) return text;
  return text.replace(/[\uE000\uE002](\d+)\uE001/g, (_match, index: string) => slots[Number(index)] ?? '');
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
