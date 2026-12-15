/**
 * Ear, nose and throat words for the typed examination.
 *
 * These findings are mostly two words that mean little apart: a part ("TM") and
 * what is said about it ("bulging"). So the parts are listed here, and what
 * makes each one a finding. `read-exam-ent.ts` puts the two together.
 *
 * The same rule holds as everywhere: a word is a finding only when it means
 * exactly that. "Tonsils congested" does not say that they are enlarged, so it
 * stays on the card as typed, and so do diseases ("otitis media").
 */

import type { ExamFindingWords, ExamTopicWords } from "@/lib/cockpit/exam-text-words";

const split = (text: string): string[] => text.split(",").map((word) => word.trim());

/** Every pair, in both orders: "swollen gum", "gum swollen". */
const beside = (words: string, nouns: string): string[] =>
  split(words).flatMap((word) =>
    split(nouns).flatMap((noun) => [`${word} ${noun}`, `${noun} ${word}`]),
  );

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

export type EntPartId =
  | "ear"
  | "outerEar"
  | "canal"
  | "drum"
  | "hearing"
  | "nose"
  | "turbinate"
  | "septum"
  | "sinus"
  | "throat"
  | "tonsil"
  | "uvula"
  | "mouth"
  | "cheek"
  | "lip"
  | "palate"
  | "tongue"
  | "gum"
  | "tooth"
  | "voice"
  | "other";

export interface EntPart {
  words: readonly string[];
  /**
   * Words that are this part only beside something said about it, because they
   * are also used elsewhere: "sinus tenderness" but "pilonidal sinus".
   */
  weakWords?: readonly string[];
  /** What "ears normal" says is not there. */
  denies: readonly string[];
}

export const ENT_PARTS: Readonly<Record<EntPartId, EntPart>> = {
  ear: {
    words: ["ear", "aural", "ear exam", "ear examination"],
    denies: [
      "wax",
      "ear_discharge",
      "ear_canal",
      "eardrum",
      "eardrum_hole",
      "ear_tenderness",
      "ear_foreign_body",
    ],
  },
  outerEar: {
    words: ["pinna", "auricle", "tragus", "tragal", "mastoid"],
    denies: [],
  },
  canal: {
    words: [
      ...split("eac, eam, ear canal, auditory canal, external auditory canal, external ear canal"),
      ...split("external auditory meatus, external acoustic meatus, external canal"),
    ],
    weakWords: ["canal"],
    denies: ["ear_canal"],
  },
  drum: {
    words: ["tm", "tms", "tympanic membrane", "eardrum", "ear drum"],
    denies: ["eardrum", "eardrum_hole"],
  },
  hearing: {
    words: ["hearing", "rinne", "rinne test", "weber", "weber test", "tuning fork test"],
    denies: ["hearing_tests"],
  },
  nose: {
    words: split("nose, nasal, nostril, nasal cavity, nasal mucosa, nasal passage, nares, littles area, nose exam, nose examination"),
    denies: [
      "nasal_discharge",
      "swollen_turbinates",
      "bent_septum",
      "nasal_polyp",
      "nose_bleeding_point",
      "nose_foreign_body",
    ],
  },
  turbinate: { words: ["turbinate", "inferior turbinate"], denies: ["swollen_turbinates"] },
  septum: { words: ["septum", "nasal septum"], denies: ["bent_septum"] },
  sinus: {
    words: [
      ...split("sinuses, pns, paranasal sinus, paranasal sinuses, maxillary sinus, maxillary sinuses"),
      ...split("frontal sinus, frontal sinuses, ethmoid sinus, ethmoidal sinus, sphenoid sinus"),
    ],
    weakWords: ["sinus", "maxillary", "ethmoid", "ethmoidal"],
    denies: ["sinus_tenderness"],
  },
  throat: {
    words: [
      ...split("throat, pharynx, pharyngeal, oropharynx, oropharyngeal, fauces, pharyngeal wall"),
      ...split("posterior pharyngeal wall, ppw, pharyngeal mucosa, throat exam, throat examination"),
    ],
    denies: ["throat_congested"],
  },
  tonsil: { words: ["tonsil", "tonsillar"], denies: ["tonsils_enlarged"] },
  uvula: { words: ["uvula", "uvular"], denies: [] },
  mouth: {
    words: split("mouth, oral cavity, oral mucosa, oral hygiene, oral lesion, oral exam, oral examination"),
    weakWords: ["oral", "aphthous"],
    denies: ["mouth_ulcer", "white_patches"],
  },
  cheek: {
    words: ["buccal", "buccal mucosa", "inner cheek", "inside cheek", "cheek mucosa"],
    weakWords: ["cheek"],
    denies: [],
  },
  lip: { words: ["lip mucosa", "labial mucosa"], weakWords: ["lip"], denies: [] },
  palate: { words: ["palate", "palatal", "hard palate", "soft palate"], denies: [] },
  tongue: { words: ["tongue"], denies: ["tongue_changes"] },
  gum: { words: ["gum", "gingiva", "gingival"], denies: ["gums_teeth"] },
  tooth: { words: ["tooth", "teeth", "dental", "dentition"], denies: ["gums_teeth"] },
  voice: { words: ["voice"], denies: ["hoarse_voice"] },
  other: {
    words: [
      ...split("middle ear, cone of light, larynx, laryngeal, vocal cord, epiglottis, adenoid"),
      ...split("nasopharynx, nasopharyngeal, eustachian tube, nasal bridge"),
    ],
    denies: [],
  },
};

/** The cranial nerves are tested here too, so "CNS: tongue midline" stays there. */
export const ENT_PARTS_OF_CNS: ReadonlySet<EntPartId> = new Set<EntPartId>([
  "hearing",
  "uvula",
  "palate",
  "tongue",
]);

// ---------------------------------------------------------------------------
// What makes a part a finding
// ---------------------------------------------------------------------------

export interface EntRule {
  findingId: string;
  parts: readonly EntPartId[];
  /** "Throat congested" states a fact, even in "no pallor, throat congested". */
  adjectives?: readonly string[];
  /** "No wax, polyp": a noun may still be part of a list that says no. */
  nouns?: readonly string[];
  attributes?: Readonly<Record<string, string>>;
  /** Any button of this field says it: "TM dull", "tonsils grade 2". */
  saidBy?: string;
}

const MOUTH: readonly EntPartId[] = ["mouth", "cheek", "lip", "palate", "tongue", "gum"];
const SWOLLEN = "swollen, enlarged, hypertrophied, hypertrophic";

/** Tried in this order, and each finding once. */
export const ENT_RULES: readonly EntRule[] = [
  {
    findingId: "eardrum_hole",
    parts: ["drum", "ear"],
    adjectives: ["perforated", "ruptured"],
    nouns: ["perforation", "hole", "rupture"],
  },
  {
    findingId: "ear_discharge",
    parts: ["ear", "canal"],
    adjectives: ["discharging"],
    nouns: ["discharge"],
  },
  { findingId: "ear_discharge", parts: ["ear", "canal"], nouns: ["pus"], attributes: { type: "Pus" } },
  {
    findingId: "ear_tenderness",
    parts: ["ear", "canal", "outerEar"],
    adjectives: ["tender"],
    nouns: ["tenderness", "tragal sign positive", "tragal sign +"],
  },
  { findingId: "ear_foreign_body", parts: ["ear", "canal"], nouns: ["foreign body", "fb"] },
  {
    findingId: "nasal_discharge",
    parts: ["nose"],
    adjectives: ["discharging", "runny", "running"],
    nouns: ["discharge"],
  },
  { findingId: "nasal_discharge", parts: ["nose"], nouns: ["pus"], attributes: { type: "Pus" } },
  {
    findingId: "swollen_turbinates",
    parts: ["turbinate"],
    adjectives: [...split(SWOLLEN), "edematous", "boggy", "bulky", "engorged"],
    nouns: ["hypertrophy", "enlargement", "swelling", "edema"],
  },
  { findingId: "bent_septum", parts: ["septum"], adjectives: ["deviated", "bent"], nouns: ["deviation"] },
  { findingId: "nasal_polyp", parts: ["nose"], nouns: ["polyp"] },
  {
    findingId: "nose_bleeding_point",
    parts: ["nose", "septum"],
    nouns: ["bleeding point", "bleeding spot", "bleeder"],
  },
  { findingId: "sinus_tenderness", parts: ["sinus"], adjectives: ["tender"], nouns: ["tenderness"] },
  { findingId: "nose_foreign_body", parts: ["nose"], nouns: ["foreign body", "fb"] },
  {
    findingId: "throat_congested",
    parts: ["throat"],
    adjectives: split("congested, red, inflamed, hyperemic, hyperaemic, erythematous, injected"),
    nouns: split("congestion, redness, erythema, inflammation, hyperemia, hyperaemia"),
  },
  {
    findingId: "tonsils_enlarged",
    parts: ["tonsil"],
    adjectives: split(SWOLLEN),
    nouns: ["hypertrophy", "enlargement"],
  },
  { findingId: "mouth_ulcer", parts: MOUTH, nouns: ["ulcer", "ulceration"] },
  {
    findingId: "white_patches",
    parts: [...MOUTH, "tonsil", "throat"],
    nouns: ["white patch", "white patches", "whitish patch", "whitish patches", "white plaque", "whitish plaque"],
  },
  { findingId: "ear_canal", parts: ["canal"], saidBy: "look" },
  { findingId: "eardrum", parts: ["drum"], saidBy: "look" },
  { findingId: "tonsils_enlarged", parts: ["tonsil"], saidBy: "grade" },
  { findingId: "tongue_changes", parts: ["tongue"], saidBy: "look" },
];

/** Parts already said by the name of a finding that has no rule above. */
export const ENT_PARTS_SAID: Readonly<Record<string, readonly EntPartId[]>> = {
  hearing_tests: ["hearing"],
  gums_teeth: ["gum", "tooth", "mouth"],
  hoarse_voice: ["voice"],
  peritonsillar_swelling: ["tonsil"],
};

/** Parts that stay beside the finding as typed, so that nothing typed is lost. */
export const ENT_PARTS_KEPT: Readonly<Record<string, readonly EntPartId[]>> = {
  ear_discharge: ["canal"],
  ear_tenderness: ["canal"],
  ear_foreign_body: ["canal"],
  wax: ["canal"],
  nose_bleeding_point: ["septum"],
  white_patches: ["tonsil", "throat"],
};

// ---------------------------------------------------------------------------
// Findings that need no second word
// ---------------------------------------------------------------------------

const ent = (
  findingId: string,
  words: readonly string[],
  attributes?: Readonly<Record<string, string>>,
): ExamFindingWords => ({ system: "ent", findings: [{ findingId, attributes }], words });

const toSide = (words: string, side: string): string[] =>
  split(words).flatMap((word) => split(side).map((name) => `${word} ${name}`));
const WEBER = "weber, weber to, weber to the, weber lateralized to, weber lateralizing to, weber towards";

export const ENT_FINDING_WORDS: readonly ExamFindingWords[] = [
  ent("wax", ["wax", "ear wax", "earwax", "cerumen"]),
  ent("wax", ["impacted wax", "impacted ear wax", "wax impacted", "wax impaction", "impacted cerumen"], {
    amount: "Blocking",
  }),
  ent("ear_discharge", ["otorrhoea", "otorrhea"]),
  ent("hearing_tests", [
    ...split("hearing loss, reduced hearing, hearing reduced, decreased hearing, hearing decreased"),
    ...split("diminished hearing, hearing diminished, impaired hearing, hearing impaired"),
    ...split("hearing impairment, hard of hearing"),
  ], { hearing: "Hearing reduced" }),
  ent("hearing_tests", ["rinne negative", "rinne -ve", "negative rinne", "rinne test negative", "rinne test -ve"], {
    rinne: "Rinne negative",
  }),
  ent("hearing_tests", toSide(WEBER, "left, lt"), { weber: "Weber to left" }),
  ent("hearing_tests", toSide(WEBER, "right, rt"), { weber: "Weber to right" }),

  ent("nasal_discharge", ["rhinorrhoea", "rhinorrhea"]),
  ent("bent_septum", ["dns", "septal deviation"]),
  ent("swollen_turbinates", ["ith"]),
  ent("nasal_polyp", ["nasal polyposis"]),

  ent("tonsils_enlarged", ["kissing tonsils", "tonsils kissing"], { grade: "Grade 4" }),
  ent("peritonsillar_swelling", [
    ...beside("peritonsillar, paratonsillar", "swelling, bulge, fullness"),
    ...split("swelling beside tonsil, bulge beside tonsil, swelling around tonsil"),
  ]),
  ent("post_nasal_drip", [
    ...split("post nasal drip, postnasal drip, post nasal discharge, postnasal discharge"),
    ...split("post nasal dripping, postnasal dripping"),
  ]),
  ent("mouth_ulcer", ["mouth ulcer", "oral ulcer", "oral ulceration", "aphthae", "aphtha"]),
  ent("gums_teeth", [...beside("swollen, edematous", "gum, gingiva"), "gum swelling", "gingival swelling"], {
    look: "Swollen gums",
  }),
  ent("gums_teeth", beside("bleeding", "gum, gingiva"), { look: "Bleeding gums" }),
  ent("gums_teeth", beside("swollen and bleeding, bleeding and swollen", "gum, gingiva"), {
    look: "Swollen gums, Bleeding gums",
  }),
  ent("gums_teeth", [
    ...split("dental caries, caries, carious tooth, carious teeth, tooth carious, teeth carious"),
    ...split("tooth decay, dental decay, decayed tooth, decayed teeth, tooth decayed, teeth decayed"),
  ], { look: "Decayed tooth" }),
  ent("hoarse_voice", ["hoarse", "hoarseness", "hoarse voice", "voice hoarse", "hoarseness of voice"]),
];

// ---------------------------------------------------------------------------
// Other things that belong on the card
// ---------------------------------------------------------------------------

export const ENT_TOPICS: readonly ExamTopicWords[] = [
  {
    systems: ["ent"],
    normal: true,
    words: [
      ...split("rinne positive, rinne +, rinne test positive, positive rinne, weber central"),
      ...split("weber centralized, weber midline, weber not lateralized, weber no lateralization"),
      ...split("cone of light present, cone of light +, cone of light seen, cone of light normal"),
      ...split("tragal sign negative, tragal sign -ve, tragal sign absent"),
    ],
  },
  ...(Object.entries(ENT_PARTS) as [EntPartId, EntPart][]).map(([entPart, { words }]) => ({
    systems: ["ent"] as const,
    entPart,
    words,
  })),
  {
    systems: ["ent"],
    absentIsNormal: true,
    words: [
      ...split("otitis, otitis media, otitis externa, asom, csom, ome, aom, glue ear, otomycosis"),
      ...split("cholesteatoma, mastoiditis, tonsillitis, pharyngitis, laryngitis, adenoiditis"),
      ...split("rhinitis, allergic rhinitis, sinusitis, rhinosinusitis, epistaxis, quinsy"),
      ...split("peritonsillar abscess, gingivitis, stomatitis, glossitis, oral thrush, thrush"),
      ...split("oral candidiasis, leukoplakia, oral leukoplakia, submucous fibrosis, osmf, deafness, deaf"),
      ...split("oral lesions, snoring, stridor"),
    ],
  },
];

// ---------------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------------

/** Other ways to write a button on the card. "L" and "R" count only here. */
export const ENT_SIDE_WORDS = { Left: ["l"], Right: ["r"] } as const;

const UVULA_PUSHED = "uvula pushed, uvula deviated, uvula displaced, uvula shifted, deviated uvula, uvula pushed away";

export const ENT_CHIP_WORDS: Readonly<Record<string, readonly string[]>> = {
  Some: ["little", "a little"],
  Blocking: split("impacted, occluding, obstructing, completely blocking, completely occluding"),
  Watery: ["serous"],
  Mucoid: ["mucous", "mucus"],
  Pus: ["purulent"],
  "Blood-stained": ["bloody", "blood tinged"],
  "Foul smell": ["foul smelling", "foul", "smelly", "offensive"],
  Red: split("congested, congestion, reddish, redness, inflamed, hyperemic, hyperaemic, erythematous, injected"),
  Swollen: ["edematous", "edema", "swelling"],
  Narrow: ["narrowed", "narrowing", "stenosed", "stenosis"],
  Fungal: split("fungal debris, fungus, fungal growth, fungal hyphae, fungal mass"),
  Boil: ["furuncle"],
  Bulging: ["bulge", "bulged"],
  Dull: ["lustreless", "lusterless"],
  "Pulled in": ["retracted", "retraction", "indrawn"],
  "Fluid behind": split(
    "fluid, effusion, middle ear effusion, middle ear fluid, fluid in middle ear, fluid level, air fluid level",
  ),
  "At the edge": ["marginal"],
  Small: ["pinhole", "pin hole", "pinpoint"],
  Large: ["big"],
  Discharging: ["discharge", "wet", "actively discharging", "active discharge"],
  Tragus: ["tragal"],
  "On pulling the ear": [
    ...split("on pulling ear, on pulling pinna, on pulling the pinna, on pinna traction, on traction"),
    ...split("on moving pinna, on moving the pinna, on movement of pinna, pinna traction, on pinna movement"),
  ],
  "Behind the ear": split("behind ear, mastoid, postauricular, post auricular, retroauricular, retro auricular"),
  Single: ["solitary"],
  Many: ["multiple", "numerous"],
  Few: ["a few"],
  "Fresh blood": ["fresh bleeding", "active bleeding", "actively bleeding", "oozing"],
  Clot: ["blood clot"],
  Crust: ["crusting", "crusted"],
  Cheek: split("maxillary, maxillary sinus, buccal, buccal mucosa, inner cheek, inside cheek, cheek mucosa"),
  Forehead: ["frontal", "frontal sinus"],
  "Between the eyes": ["ethmoid", "ethmoidal", "ethmoid sinus", "ethmoidal sinus"],
  Lips: ["labial", "lip mucosa", "labial mucosa"],
  Gums: ["gingiva", "gingival"],
  Palate: ["palatal"],
  Mild: ["mildly"],
  Moderate: ["mod", "moderately"],
  Severe: ["severely"],
  Granular: ["granule", "granularity"],
  "Grade 1": split("gr 1, grade i, gr i, grade 1+, 1+"),
  "Grade 2": split("gr 2, grade ii, gr ii, grade 2+, 2+"),
  "Grade 3": split("gr 3, grade iii, gr iii, grade 3+, 3+"),
  "Grade 4": split("gr 4, grade iv, gr iv, grade 4+, 4+, kissing"),
  "Pus spots": split("pus, pus point, pus pocket, exudate, exudative, follicle, follicular"),
  "White membrane": ["whitish membrane"],
  "Uvula pushed": split(UVULA_PUSHED),
  "Wipes off": split("wipeable, scrapable, scrapes off, can be wiped off, can be scraped off, removable"),
  "Does not wipe off": [
    ...split("not wiping off, non wipeable, not wipeable, non scrapable, not scrapable"),
    ...split("cannot be wiped off, cannot be scraped off, does not scrape off, not scraping off"),
  ],
  Coated: ["coating"],
  Smooth: ["bald", "depapillated", "atrophic"],
  Dry: ["dryness"],
};

/** Places with no button. A side next to one stays with it: "left lateral border". */
export const ENT_PLACES: readonly string[] = [
  ...split("pinna, auricle, helix, concha, lobule, lateral border, border, tip, dorsum, undersurface"),
  ...split("ventral surface, dorsal surface, hard palate, soft palate, floor of mouth, lower lip"),
  ...split("upper lip, angle of mouth, middle meatus, inferior meatus, middle turbinate"),
  ...split("superior turbinate, posterior pharyngeal wall, pharyngeal wall, ppw"),
  ...split("pars tensa, pars flaccida, quadrant, anterior quadrant, posterior quadrant, inferior quadrant"),
  ...split("anterosuperior, anteroinferior, posterosuperior, posteroinferior, anterior, posterior"),
  ...split("inferior, superior, upper, lower, molar, premolar, incisor, canine, lower jaw, upper jaw"),
];

/** Words that only describe. They stay with the finding as typed. */
export const ENT_DESCRIPTIONS: readonly string[] = [
  // The uvula goes away from the swelling, so its side is not the side of it.
  ...split(UVULA_PUSHED).flatMap((words) =>
    split("left, right, lt, rt, the left, the right, opposite side, other side").flatMap((side) => [
      `${words} to ${side}`,
      `${words} towards ${side}`,
    ]),
  ),
  ...split("thick, thin, yellow, yellowish, green, greenish, white, whitish, brown, brownish, black"),
  ...split("grey, gray, greyish, grayish, hard, soft, dry, wet, moist, sticky, profuse, copious, scanty"),
  ...split("mucopurulent, seropurulent, minimal, slight, mild, moderate, severe, marked, gross, partial"),
  ...split("partially blocking, partially occluding, complete, total, subtotal, sub total, small, large, big"),
  ...split("littles area, exudate, active, bleeding, induration, pulsatile, spur, with spur, s shaped, c shaped, caudal, aphthous, painful, painless"),
  ...split("superficial, deep, healing, non healing, recurrent, follicular, cheesy, curdy, debris"),
  ...split("membrane, conductive, sensorineural, snhl, chl, mixed, occasional, intermittent, continuous"),
  ...split("unilateral, non tender, nontender, round, oval, irregular, indurated, nonindurated, non indurated"),
];

/** Says that a part is as it should be: "TM pearly white", "tongue moist". */
export const ENT_FINE_WORDS: readonly string[] = [
  ...split("clear, clinically clear, patent, healthy, clean, moist, pink, shiny, mobile, good hygiene"),
  ...split("pearly white, pearly grey, pearly gray, translucent, transparent, grossly, bilaterally"),
];
