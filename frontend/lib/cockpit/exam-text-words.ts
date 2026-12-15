/**
 * The words a doctor uses in a typed examination, and what each one is.
 *
 * Every chip and finding on the exam cards is known by its own label (added in
 * `exam-text-book.ts`). This file holds only the extra words: short forms,
 * everyday spellings, and the words that change meaning ("no", "?", "absent").
 *
 * A word is listed as a finding only when it means the same thing as that
 * finding. "Liver palpable" is not listed as Hepatomegaly, because the doctor
 * did not say the liver is enlarged.
 */

import {
  ENT_FINDING_WORDS,
  ENT_TOPICS,
  type EntPartId,
} from "@/lib/cockpit/exam-text-ent-words";
import {
  SKIN_CHIP_WORDS,
  SKIN_FINDING_WORDS,
  SKIN_TOPICS,
} from "@/lib/cockpit/exam-text-skin-words";

/** The systems with a card. Anything else goes to Additional notes. */
export type ExamTextSystemId =
  | "general"
  | "cvs"
  | "resp"
  | "abd"
  | "cns"
  | "skin"
  | "ent"
  | "joints";

export const EXAM_TEXT_SYSTEM_IDS: readonly ExamTextSystemId[] = [
  "general",
  "cvs",
  "resp",
  "abd",
  "cns",
  "skin",
  "ent",
  "joints",
];

/**
 * "Rest normal" means these five when the doctor's own cards are not known.
 * `applyExamText` swaps them for the cards the doctor keeps.
 */
export const EXAM_REST_SYSTEM_IDS: readonly ExamTextSystemId[] = EXAM_TEXT_SYSTEM_IDS.filter(
  (id) => id !== "skin" && id !== "ent" && id !== "joints",
);

// ---------------------------------------------------------------------------
// Headings
// ---------------------------------------------------------------------------

export interface ExamHeading {
  /** `other`: a part of the body with no card. */
  system: ExamTextSystemId | "other" | "systemic" | "exam";
  /** An everyday word that reads as part of the sentence, so it is kept. */
  keepWord?: boolean;
  /** "Local examination" can be of the skin, the ear or a joint. */
  isLocal?: boolean;
  words: readonly string[];
}

export const EXAM_HEADINGS: readonly ExamHeading[] = [
  {
    system: "general",
    words: [
      "g/e",
      "gpe",
      "general",
      "general exam",
      "general examination",
      "general physical examination",
      "general appearance",
    ],
  },
  {
    system: "cvs",
    words: ["cvs", "cardiovascular", "cardiovascular system", "cardiac"],
  },
  { system: "cvs", keepWord: true, words: ["heart"] },
  {
    system: "resp",
    words: ["rs", "r/s", "resp", "respiratory", "respiratory system"],
  },
  {
    system: "resp",
    keepWord: true,
    words: ["chest", "lung", "lungs", "lung fields", "both lungs", "both lung fields"],
  },
  {
    system: "abd",
    words: ["p/a", "pa", "per abdomen", "abdomen", "abdominal", "abd", "git"],
  },
  {
    system: "cns",
    words: [
      "cns",
      "neuro",
      "neurological",
      "neurologically",
      "neurology",
      "nervous system",
      "central nervous system",
    ],
  },
  { system: "skin", keepWord: true, words: ["skin"] },
  {
    system: "ent",
    words: [
      "ent",
      "ent exam",
      "ent examination",
      "ear nose throat",
      "ear nose and throat",
      "ears nose throat",
      "ears nose and throat",
    ],
  },
  {
    system: "other",
    keepWord: true,
    isLocal: true,
    words: ["l/e", "local exam", "local examination"],
  },
  {
    system: "joints",
    words: ["msk", "musculoskeletal", "musculoskeletal system", "locomotor", "locomotor system"],
  },
  { system: "other", keepWord: true, words: ["p/v", "p/r", "p/s"] },
  { system: "systemic", words: ["s/e", "systemic", "systemic exam", "systemic examination"] },
  { system: "exam", words: ["o/e", "on examination", "on exam", "examination", "exam"] },
];

/**
 * Parts of the body with no card of their own. A general word such as
 * "tenderness" next to one of these is not an abdomen finding.
 */
export const OTHER_BODY_WORDS: readonly string[] = [
  "sinus", "oral", "eye", "eyes", "eyelid", "conjunctiva", "cornea", "corneal", "face", "neck",
  "breast", "nipple",
  "joint", "joints", "knee", "hip", "shoulder", "elbow", "wrist", "ankle", "foot", "feet",
  "heel", "toe", "toes", "finger", "fingers", "hand", "hands", "leg", "legs", "thigh",
  "calf", "shin", "arm", "forearm", "back", "spine", "spinal", "paraspinal", "sacroiliac",
  "buttock", "groin", "scrotum", "scrotal", "testis", "testes", "penis", "vulva", "vagina",
  "vaginal", "cervix", "perineum", "rectal", "anal", "stitch", "suture", "swelling",
];

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

export interface ExamFindingWords {
  system: ExamTextSystemId;
  /** Two findings when one word names both (hepatosplenomegaly). */
  findings: readonly { findingId: string; attributes?: Readonly<Record<string, string>> }[];
  /** A "patch" is on the skin only when the line also says where or what colour. */
  needsSkinWord?: boolean;
  words: readonly string[];
}

const one = (
  system: ExamTextSystemId,
  findingId: string,
  words: readonly string[],
  attributes?: Readonly<Record<string, string>>,
): ExamFindingWords => ({ system, findings: [{ findingId, attributes }], words });

export const EXAM_FINDING_WORDS: readonly ExamFindingWords[] = [
  one("general", "pallor", ["pale"]),
  one("general", "icterus", ["icteric", "jaundice", "jaundiced"]),
  one("general", "cyanosis", ["cyanosed", "cyanotic"]),
  one("general", "plethora", ["plethoric"]),
  one("general", "dehydration", ["dehydrated"]),
  one("general", "edema", ["edematous"]),
  one("general", "lymphadenopathy", [
    "lap",
    "lymph node enlarged",
    "lymph nodes enlarged",
    "enlarged lymph nodes",
    "lymph nodes palpable",
    "palpable lymph nodes",
    // "Lymph nodes" alone does not say they are enlarged; the + does.
    "lymph nodes +",
  ]),
  one("general", "distress", ["distressed", "in distress"]),
  one("general", "distress", ["respiratory distress", "in respiratory distress"], {
    type: "Respiratory",
  }),
  one("general", "thyroid_swelling", [
    "thyroid enlarged",
    "enlarged thyroid",
    "thyroid enlargement",
    "enlargement of thyroid",
    "thyromegaly",
    "goitre",
    "goiter",
    "swelling of thyroid",
    "thyroid gland enlarged",
  ]),
  one("general", "thyroid_swelling", ["diffuse goitre", "diffuse goiter"], { type: "Diffuse" }),
  one("general", "thyroid_swelling", ["thyroid nodule", "solitary thyroid nodule", "single thyroid nodule"], {
    type: "Nodule",
  }),
  one("general", "thyroid_swelling", [
    "multinodular goitre",
    "multinodular goiter",
    "multi nodular goitre",
    "multi nodular goiter",
    "mng",
    "multiple thyroid nodules",
  ], { type: "Many nodules" }),
  one("general", "habitus", ["obese"], { pattern: "Obese" }),
  one("general", "habitus", ["cachectic", "cachexic", "wasted"], { pattern: "Wasted/cachectic" }),

  one("cvs", "murmur", ["systolic murmur"], { timing: "Systolic" }),
  one("cvs", "murmur", ["diastolic murmur"], { timing: "Diastolic" }),
  one("cvs", "murmur", ["psm", "pansystolic murmur", "pan systolic murmur"], {
    character: "Pansystolic",
  }),
  one("cvs", "murmur", ["esm", "ejection systolic murmur"], {
    timing: "Systolic",
    character: "Ejection",
  }),
  one("cvs", "murmur", ["edm", "early diastolic murmur"], { character: "Early diastolic" }),
  one("cvs", "murmur", ["mdm", "mid diastolic murmur"], { character: "Mid-diastolic" }),
  one("cvs", "gallop", ["s3", "s3 gallop"], { type: "S3" }),
  one("cvs", "gallop", ["s4", "s4 gallop"], { type: "S4" }),
  one("cvs", "jvp_raised", [
    "raised jvp",
    "jvp elevated",
    "elevated jvp",
    "jvp increased",
    "increased jvp",
  ]),
  one("cvs", "muffled_hs", ["muffled heart sounds", "heart sounds muffled"]),
  one("cvs", "apex_beat", [
    "apex displaced",
    "displaced apex",
    "apex beat displaced",
    "displaced apex beat",
  ], { position: "Displaced" }),
  one("cvs", "apex_beat", ["heaving apex", "apex heaving"], { character: "Heaving" }),
  one("cvs", "apex_beat", ["tapping apex", "apex tapping"], { character: "Tapping" }),
  one("cvs", "pulse", ["collapsing pulse"], { character: "Collapsing" }),
  one("cvs", "pulse", ["thready pulse", "pulse thready"], { character: "Thready" }),
  one("cvs", "pulse", ["bounding pulse"], { volume: "Bounding" }),
  one("cvs", "pulse", ["low volume pulse", "pulse low volume"], { volume: "Low" }),

  one("resp", "wheeze", ["wheezes", "wheezing"]),
  one("resp", "crackles", [
    "crackle",
    "crep",
    "creps",
    "crept",
    "crepts",
    "crepitation",
    "crepitations",
    "rale",
    "rales",
  ]),
  one("resp", "rhonchi", ["rhonchus", "ronchi"]),
  one("resp", "reduced_ae", [
    "reduced air entry",
    "air entry reduced",
    "ae reduced",
    "decreased air entry",
    "air entry decreased",
    "ae decreased",
    "diminished air entry",
    "air entry diminished",
  ]),
  one("resp", "absent_breath_sounds", ["breath sounds absent"]),
  one("resp", "bronchial_breathing", ["bronchial breath sounds"]),
  one("resp", "tracheal_deviation", ["trachea deviated", "deviated trachea"]),
  one("resp", "chest_indrawing", ["subcostal indrawing", "lower chest indrawing"]),
  one("resp", "accessory_muscle_use", [
    "use of accessory muscles",
    "accessory muscles used",
    "using accessory muscles",
    "accessory muscles in use",
  ]),
  one("resp", "chest_wall_tenderness", ["chest tenderness"]),
  one("resp", "stony_dull", ["stony dullness"]),

  one("abd", "tenderness", ["tender"]),
  one("abd", "abdominal_mass", ["lump", "abdominal lump", "abdominal mass"]),
  one("abd", "distension", ["distended", "distention"]),
  one("abd", "scars", ["scar"]),
  one("abd", "hepatomegaly", ["liver enlarged", "enlarged liver"]),
  one("abd", "splenomegaly", ["spleen enlarged", "enlarged spleen"]),
  {
    system: "abd",
    findings: [{ findingId: "hepatomegaly" }, { findingId: "splenomegaly" }],
    words: ["hepatosplenomegaly", "hsm"],
  },
  one("abd", "murphys_sign_positive", ["murphys", "murphy sign", "murphys sign"]),
  one("abd", "renal_angle_tenderness", ["cva tenderness", "renal angle tender"]),
  one("abd", "absent_bowel_sounds", ["bowel sounds absent", "no bowel sounds"]),
  one("abd", "hyperactive_bowel_sounds", ["bowel sounds hyperactive"]),
  one("abd", "hypoactive_bowel_sounds", ["bowel sounds hypoactive"]),

  one("cns", "confusion", ["confused"]),
  one("cns", "lethargic", ["lethargy"]),
  one("cns", "neck_stiffness", ["neck rigidity", "nuchal rigidity", "stiff neck"]),
  one("cns", "extensor_plantar_babinski", [
    "babinski",
    "plantar extensor",
    "plantars extensor",
    "upgoing plantar",
    "upgoing plantars",
    "plantar upgoing",
    "plantars upgoing",
  ]),
  one("cns", "kernigs_sign", ["kernigs"]),
  one("cns", "brudzinskis_sign", ["brudzinskis"]),
  one("cns", "romberg_positive", ["romberg", "rombergs", "rombergs sign"]),
  one("cns", "slr_positive", ["slr", "slrt"]),
  one("cns", "femoral_stretch_positive", ["femoral stretch", "femoral stretch test", "femoral nerve stretch test"]),
  one("cns", "spurlings_positive", ["spurling", "spurlings", "spurling test", "spurlings test"]),
  ...(
    [
      "Monoparesis",
      "Hemiparesis",
      "Paraparesis",
      "Quadriparesis",
      "Monoplegia",
      "Hemiplegia",
      "Paraplegia",
      "Quadriplegia",
    ] as const
  ).map((distribution) =>
    one("cns", "weakness", [distribution.toLowerCase()], { distribution }),
  ),
  one("cns", "gait", ["antalgic gait"], { type: "Antalgic" }),
  one("cns", "gait", ["waddling gait"], { type: "Waddling" }),
  one("cns", "gait", ["hemiplegic gait"], { type: "Hemiplegic" }),
  ...ENT_FINDING_WORDS,
  ...SKIN_FINDING_WORDS,
];

/**
 * Structured findings that only name something to look at. "Pulse" or "gait" by
 * itself is not a finding, so their labels are not read as one.
 */
export const LABEL_IS_NOT_A_FINDING: ReadonlySet<string> = new Set([
  "pulse",
  "apex_beat",
  "habitus",
  "cognitive_screen",
  "cn_vision",
  "cn_eom_pupils",
  "cn_trigeminal",
  "cn_facial",
  "cn_vestibulocochlear",
  "cn_bulbar",
  "cn_accessory",
  "weakness",
  "limb_power",
  "deep_tendon_reflexes",
  "sensory_deficit",
  "gait",
]);

/**
 * Words used for many parts of the body. They count only when the line says it
 * is this system ("P/A tender") or names a place in it ("tender RIF").
 */
export const NEEDS_ITS_SYSTEM: ReadonlySet<string> = new Set([
  "tenderness",
  "abdominal_mass",
  "distension",
  "scars",
  "dilated_veins",
  "stoma",
  "striae",
  "bruit",
  "tympanic",
  "dullness",
  "thrills",
  "neglect",
  "tics",
  "numbness",
  "inattention",
  "hearing_loss",
]);

/** Named tests. The name alone does not say the result, so a "+" is needed. */
export const NEEDS_A_PLUS: ReadonlySet<string> = new Set([
  "murphys_sign_positive",
  "extensor_plantar_babinski",
  "kernigs_sign",
  "brudzinskis_sign",
  "hoffmanns_sign",
  "romberg_positive",
  "slr_positive",
  "femoral_stretch_positive",
  "spurlings_positive",
  "trendelenburg_sign",
]);

/** Labels or spellings that already say the result, so no "+" is needed. */
export const SAYS_ITS_RESULT: readonly string[] = [
  "murphys sign positive",
  "extensor plantar",
  "plantar extensor",
  "plantars extensor",
  "upgoing plantar",
  "upgoing plantars",
  "plantar upgoing",
  "plantars upgoing",
  "romberg positive",
  "slr positive",
  "femoral stretch positive",
  "spurlings positive",
];

// ---------------------------------------------------------------------------
// Things that belong to a system but are not a finding
// ---------------------------------------------------------------------------

export interface ExamTopicWords {
  /** The first one is used when the line does not say which system. */
  systems: readonly ExamTextSystemId[];
  /** "No organomegaly" is normal. "No air entry" is not. */
  absentIsNormal?: boolean;
  /** Normal by itself ("afebrile"), with no further word needed. */
  normal?: boolean;
  /** Not enough alone to choose a system ("BS" is bowel or breath sounds). */
  needsSystem?: boolean;
  /** A part of the ear, nose or throat: "TM", "tonsils". */
  entPart?: EntPartId;
  words: readonly string[];
}

export const EXAM_TOPICS: readonly ExamTopicWords[] = [
  {
    systems: ["general"],
    normal: true,
    words: [
      "afebrile",
      "well built",
      "well nourished",
      "well hydrated",
      "cooperative",
      "comfortable",
      "vitals stable",
      "vitally stable",
      "well appearing",
      "not in distress",
    ],
  },
  {
    systems: ["general"],
    absentIsNormal: true,
    words: [
      "piccle",
      "pickle",
      "p/i/c/c/l/e",
      "p i c c l e",
      "p/i/c/l/e",
      "signs of dehydration",
    ],
  },
  {
    systems: ["general"],
    words: [
      "skin turgor",
      "skin pinch",
      "turgor",
      "gc",
      "general condition",
      "built",
      "nourished",
      "nourishment",
      "hydration",
      "febrile",
      "toxic",
      "sick looking",
      "ill looking",
      "vitals",
    ],
  },
  { systems: ["general"], words: ["thyroid", "thyroid gland"] },
  {
    systems: ["general"],
    normal: true,
    words: ["thyroid not enlarged", "thyroid not palpable", "thyroid gland not enlarged"],
  },
  { systems: ["cns", "general"], normal: true, words: ["conscious", "oriented", "alert"] },

  { systems: ["cvs"], normal: true, words: ["s1s2"] },
  {
    systems: ["cvs"],
    words: [
      "s1",
      "s2",
      "p2",
      "heart sound",
      "heart sounds",
      "hs",
      "jvp",
      "apex",
      "apex beat",
      "pulse",
      "peripheral pulses",
      "rhythm",
      "precordium",
      "carotid",
      "carotids",
    ],
  },
  { systems: ["cvs"], normal: true, words: ["jvp not raised", "jvp normal"] },

  {
    systems: ["resp"],
    words: [
      "air entry",
      "ae",
      "bae",
      "blae",
      "breath sound",
      "breath sounds",
      "trachea",
      "chest expansion",
      "percussion note",
      "vocal resonance",
      "vocal fremitus",
      "retraction",
      "retractions",
      "icr",
      "scr",
      "tachypnea",
      "tachypneic",
      "dyspneic",
    ],
  },
  {
    systems: ["resp"],
    absentIsNormal: true,
    words: ["nasal flaring", "flaring of nostrils", "flaring of alae nasi", "alar flaring"],
  },
  { systems: ["resp"], normal: true, words: ["aebe", "nvbs", "vesicular breath sounds"] },
  {
    systems: ["resp", "cvs"],
    absentIsNormal: true,
    words: ["added sound", "added sounds", "adventitious sounds"],
  },
  { systems: ["abd", "resp"], needsSystem: true, words: ["bs"] },

  {
    systems: ["abd"],
    words: [
      "bowel sound",
      "bowel sounds",
      "liver",
      "spleen",
      "kidney",
      "kidneys",
      "umbilicus",
      "hernial sites",
      "hernial orifices",
      "uterus",
      "bladder",
    ],
  },
  {
    systems: ["abd"],
    absentIsNormal: true,
    words: [
      "organomegaly",
      "free fluid",
      "hernia",
      "guarding",
      "rebound",
      "rebound tenderness",
      "shifting dullness",
      "fluid thrill",
      "rigidity",
    ],
  },
  {
    systems: ["abd"],
    normal: true,
    words: [
      "liver not palpable",
      "spleen not palpable",
      "liver and spleen not palpable",
      "liver spleen not palpable",
    ],
  },

  { systems: ["cns"], normal: true, words: ["nfnd", "perrl", "perrla", "berl"] },
  {
    systems: ["cns"],
    words: [
      "gcs",
      "hmf",
      "higher mental functions",
      "higher mental function",
      "pupil",
      "pupils",
      "power",
      "tone",
      "reflex",
      "reflexes",
      "dtr",
      "dtrs",
      "plantar",
      "plantars",
      "cranial nerve",
      "cranial nerves",
      "sensation",
      "sensations",
      "sensory",
      "speech",
      "gait",
      "coordination",
      "moving all limbs",
      "moving all four limbs",
      "nystagmus",
      "weakness",
      "knee jerk",
      "knee jerks",
      "ankle jerk",
      "ankle jerks",
      "foot drop",
      "wrist drop",
    ],
  },
  {
    systems: ["cns"],
    absentIsNormal: true,
    words: [
      "fnd",
      "focal deficit",
      "focal neurological deficit",
      "focal neuro deficit",
      "neurological deficit",
      "neuro deficit",
      "cerebellar signs",
      "meningeal signs",
      "signs of meningeal irritation",
    ],
  },
  ...ENT_TOPICS,
  ...SKIN_TOPICS,
];

/** Words that describe a system as normal, but only next to that system. */
export const EXAM_DESCRIPTIONS: readonly {
  system: ExamTextSystemId;
  /** "Clear" next to a finding contradicts it. "Soft" does not. */
  clears?: boolean;
  words: readonly string[];
}[] = [
  {
    system: "abd",
    words: [
      "soft",
      "non tender",
      "nontender",
      "not tender",
      "nt",
      "non distended",
      "nondistended",
      "not distended",
      "nd",
      "scaphoid",
    ],
  },
  { system: "resp", clears: true, words: ["clear", "clinically clear"] },
  { system: "resp", words: ["resonant"] },
];

// ---------------------------------------------------------------------------
// Words that decide what the rest of the phrase means
// ---------------------------------------------------------------------------

export const EXAM_SMALL_WORDS = {
  normal: [
    "normal",
    "nad",
    "wnl",
    "unremarkable",
    "within normal limits",
    "nothing abnormal",
    "nothing abnormal detected",
    "theek",
    "thik",
  ],
  /** Says that a named thing is there, or is as it should be. */
  present: [
    "present",
    "positive",
    "seen",
    "noted",
    "heard",
    "felt",
    "found",
    "audible",
    "elicited",
    "palpable",
    "there",
    "yes",
    "hai",
    "है",
  ],
  /** Fits a normal description ("air entry equal", "GC fair"). */
  fine: [
    "equal",
    "equally",
    "good",
    "fair",
    "stable",
    "adequate",
    "intact",
    "central",
    "midline",
    "regular",
    "reactive",
    "flexor",
    "well",
    "=",
  ],
  noBefore: ["no", "nil", "without", "w/o", "denies", "denied", "neither", "free of", "no signs of", "no evidence of"],
  not: ["not", "nor", "never", "non", "nahi", "nahin", "नहीं", "नही", "cannot", "unable"],
  noAfter: ["absent", "negative", "neg", "none", "no longer", "no more"],
  /** The finding may not be there today. The words are kept, nothing is ticked. */
  unsure: [
    "possible",
    "possibly",
    "probable",
    "probably",
    "suspected",
    "suspicious",
    "likely",
    "unlikely",
    "doubtful",
    "doubt",
    "maybe",
    "may be",
    "equivocal",
    "r/o",
    "rule out",
    "ruled out",
    "h/o",
    "k/c/o",
    "history",
    "history of",
    "c/o",
    "complains",
    "complaining",
    "previous",
    "previously",
    "earlier",
    "past",
    "prior",
    "old",
    "resolved",
    "gone",
    "subsided",
    "settled",
    "disappeared",
    "cleared",
    "recovered",
    "stopped",
    "last visit",
    "yesterday",
    "deferred",
    "refused",
    "not done",
    "not examined",
    "not checked",
    "check for",
    "look for",
    "if",
    "except",
  ],
  and: ["and", "or", "aur", "ya", "with", "also", "plus"],
  but: ["but", "however", "though", "lekin"],
  filler: [
    "in",
    "of",
    "over",
    "at",
    "on",
    "the",
    "a",
    "an",
    "is",
    "are",
    "has",
    "have",
    "there",
    "patient",
    "pt",
    "to",
    "area",
    "region",
    "looks",
    "appears",
    "sign",
    "signs",
  ],
} as const;

/** Side, place, grade: a word like this says the finding is there. */
export const SIDE_WORDS: Readonly<Record<"Bilateral" | "Left" | "Right", readonly string[]>> = {
  Bilateral: ["b/l", "bl", "bilateral", "bilaterally", "bilat", "both sides", "both side"],
  Left: ["left", "lt", "left side", "left sided", "lt side"],
  Right: ["right", "rt", "right side", "right sided", "rt side"],
};

/** Other ways to write a chip on a finding's card. */
export const CHIP_WORDS: Readonly<Record<string, readonly string[]>> = {
  ...SIDE_WORDS,
  ...SKIN_CHIP_WORDS,
  "Both sides": [...SIDE_WORDS.Bilateral, "both"],
  Bibasal: [
    "bibasilar",
    "b/l basal",
    "basal b/l",
    "bilateral basal",
    "basal bilateral",
    "b/l base",
    "b/l bases",
    "both bases",
    "bilateral bases",
  ],
  RUL: ["right upper lobe"],
  RML: ["right middle lobe"],
  RLL: ["right lower lobe"],
  LUL: ["left upper lobe"],
  LLL: ["left lower lobe"],
  Moderate: ["mod"],
  Nodule: ["solitary nodule", "single nodule"],
  "Many nodules": ["multiple nodules", "multinodular", "multi nodular"],
  "Right iliac": ["rif", "right iliac fossa", "rt iliac fossa"],
  "Left iliac": ["lif", "left iliac fossa", "lt iliac fossa"],
  Epigastric: ["epigastrium", "epigastric region"],
  Hypogastric: ["hypogastrium"],
  "Right hypochondrium": ["rhc", "right hypochondriac", "rt hypochondrium"],
  "Left hypochondrium": ["lhc", "left hypochondriac", "lt hypochondrium"],
  "Right lumbar": ["rt lumbar"],
  "Left lumbar": ["lt lumbar"],
  Generalized: ["generalised", "diffuse", "diffusely", "all over"],
  Rebound: ["rebound tenderness"],
  Conjunctival: ["conjunctiva"],
  Scleral: ["sclera"],
  Axilla: ["radiating to axilla", "radiating to the axilla"],
  Carotids: ["radiating to carotids", "radiating to the carotids", "radiating to neck"],
  "0/5": ["power 0/5"],
  "1/5": ["power 1/5"],
  "2/5": ["power 2/5"],
  "3/5": ["power 3/5"],
  "4/5": ["power 4/5"],
  "5/5": ["power 5/5"],
  "1/6": ["grade 1/6"],
  "2/6": ["grade 2/6"],
  "3/6": ["grade 3/6"],
  "4/6": ["grade 4/6"],
  "5/6": ["grade 5/6"],
  "6/6": ["grade 6/6"],
  Mitral: ["mitral area"],
  Aortic: ["aortic area"],
  Pulmonary: ["pulmonary area"],
  Tricuspid: ["tricuspid area"],
};

// ---------------------------------------------------------------------------
// "Rest normal"
// ---------------------------------------------------------------------------

const NORMAL_END = "(?:normal|n|nad|wnl|unremarkable|within normal limits" +
  "|nothing abnormal(?: detected)?|no abnormality(?: detected)?|theek|thik)";

/**
 * Words that may stand beside a ticked finding as its note: how big, where and
 * what kind. Any other word ("improved", "less than before", "in mother") could
 * change the meaning, so the whole phrase is then kept as typed and not ticked.
 */
export const EXAM_DETAIL_WORDS: ReadonlySet<string> = new Set(
  (
    "cm mm fb finger fingerbreadth breadth degree size sized approx about around grade plus some " +
    "below above under over at in on of to the a with up upto till from and near along " +
    "costal margin rcm lcm bcm umbilicu xiphisternum midline " +
    "base basal apex apical zone lobe lower upper middle mid field lung chest area region quadrant " +
    "anterior posterior lateral medial central axilla axillary infrascapular infraclavicular " +
    "interscapular mammary parasternal sternal border edge intercostal space ic " +
    "face facial lip tongue palm nail conjunctiva conjunctival sclera scleral " +
    "deep faint soft loud harsh blowing fine coarse firm hard smooth nodular tender mobile fixed " +
    "pitting diffuse localized generalized scattered occasional few marked gross minimal slight " +
    "trace mild moderate severe significant inspiratory expiratory polyphonic monophonic " +
    "early late end short long radiating conducted whole throughout entire more than"
  ).split(" "),
);

/** "Rest normal": every system with nothing written becomes Normal. */
export const REST_NORMAL = new RegExp(
  `^(?:(?:rest|remaining|others?|all others?|everything else|baki|baaki)` +
    `(?: (?:of|the|all|other|sab|is|are|systemic|general|exam|examination|systems?))*` +
    `|otherwi[sz]e) ${NORMAL_END}$`,
);

/** "All normal": the same, for a line that names nothing else. */
export const ALL_NORMAL = new RegExp(
  `^(?:(?:all|everything|all systems?|whole exam|entire exam)(?: (?:is|are))? ${NORMAL_END}` +
    `|${NORMAL_END}(?: (?:exam|examination))?)$`,
);
