/**
 * Examination cards beyond the five core systems, such as skin.
 *
 * Whether one is on the page is the doctor's choice (`exam-cards-page.ts`), and
 * a card with something written always is. "Mark entire exam normal" and "rest
 * normal" never mark a card that is not on the page, because nobody examined it.
 *
 * Saved like every other system: `{ systemId, findings: [{ findingId, attributes }] }`.
 */

import type {
  GeneralExamFieldDef,
  GeneralExamFindingDef,
  GeneralExamSubsectionDef,
} from "@/lib/cockpit/general-exam-finding-schema";

export interface ExtraExamFindingDef extends GeneralExamFindingDef {
  /**
   * The button names two things ("Ulcer / wound") and the "type" field says
   * which one it is. The note then uses that name: "Wound (Feet, Left)".
   */
  namedByType?: boolean;
  /**
   * A shorter name for the note once "look" says what was seen, so a drum that
   * is pulled in does not read "Eardrum red or bulging (Pulled in)".
   */
  nameWithLook?: string;
  /** The name in the note, when the button needs its group to be understood. */
  noteName?: string;
  /**
   * Joints and spine: the button is a place and the findings are its details. A
   * place may have more than one row, so that each side has its own.
   */
  place?: { one: string; both?: string };
}

export interface ExtraExamCard {
  systemId: string;
  label: string;
  normalLine: string;
  /** On a video or phone visit "normal" may only claim what can be seen. */
  teleconsultNormalLine: string;
  subsections: readonly GeneralExamSubsectionDef[];
  findings: readonly ExtraExamFindingDef[];
}

// ---------------------------------------------------------------------------
// Skin, hair and nails
// ---------------------------------------------------------------------------

const chips = (
  key: string,
  label: string,
  values: readonly string[],
  multi = false,
): GeneralExamFieldDef => ({ key, label, type: "chips", chips: values, multi });

const WHERE = chips(
  "site",
  "Where",
  [
    "Scalp",
    "Face",
    "Neck",
    "Trunk",
    "Back",
    "Arms",
    "Elbows",
    "Hands",
    "Groin",
    "Legs",
    "Feet",
    "Skin folds",
  ],
  true,
);
const SIDE = chips("side", "Side", ["Left", "Right", "Both sides"]);
const HOW_MANY = chips("count", "How many", ["Single", "Few", "Many", "Widespread"]);
const COLOUR = chips("colour", "Colour", ["Red", "Dark", "Light", "White", "Skin-coloured"], true);
const SURFACE = chips("surface", "Surface", ["Smooth", "Scaly", "Crusted", "Oozing"], true);
const EDGE = chips("edge", "Edge", ["Clear edge", "Unclear edge"]);
const PATTERN = chips("pattern", "Pattern", ["Ring-shaped", "Grouped", "In a line", "Target"]);
const FEEL = chips("feel", "Feel", ["Tender", "Warm", "Reduced sensation"], true);
const SIZE: GeneralExamFieldDef = {
  key: "size",
  label: "Size",
  type: "text",
  placeholder: "e.g. 2 × 3 cm",
};
const NOTES: GeneralExamFieldDef = {
  key: "notes",
  label: "Notes",
  type: "text",
  placeholder: "Optional detail",
};

const SPOT_FIELDS = [WHERE, SIDE, HOW_MANY, COLOUR, SURFACE, EDGE, PATTERN, FEEL, SIZE, NOTES];

const skin = (
  findingId: string,
  label: string,
  fields: readonly GeneralExamFieldDef[] = SPOT_FIELDS,
): ExtraExamFindingDef => ({ findingId, label, subsectionId: "skin", fields });

const skinNamedByType = (
  findingId: string,
  label: string,
  types: readonly string[],
  fields: readonly GeneralExamFieldDef[] = SPOT_FIELDS,
  subsectionId = "skin",
): ExtraExamFindingDef => ({
  findingId,
  label,
  subsectionId,
  namedByType: true,
  fields: [chips("type", "Type", types, true), ...fields],
});

export const SKIN_EXAM_CARD: ExtraExamCard = {
  systemId: "skin",
  label: "Skin, hair and nails",
  normalLine: "No rash, hair and nails normal",
  teleconsultNormalLine: "Normal on inspection",
  subsections: [
    { id: "skin", label: "Skin" },
    { id: "hair", label: "Hair and scalp" },
    { id: "nails", label: "Nails" },
  ],
  findings: [
    skin("rash", "Rash"),
    skinNamedByType("macule", "Macule / patch", ["Macule", "Patch"]),
    skin("papule", "Papule"),
    skin("plaque", "Plaque"),
    skin("nodule", "Nodule"),
    skinNamedByType("vesicle", "Vesicle / bulla", ["Vesicle", "Bulla", "Blister"]),
    skin("pustule", "Pustule"),
    skin("comedones", "Comedones", [
      chips("kind", "Kind", ["Open", "Closed"], true),
      chips("site", "Where", ["Face", "Back", "Trunk"], true),
      NOTES,
    ]),
    skin("wheal", "Wheal", [WHERE, SIDE, HOW_MANY, SIZE, NOTES]),
    skinNamedByType(
      "petechiae",
      "Petechiae / purpura",
      ["Petechiae", "Purpura", "Bruise"],
      [WHERE, SIDE, HOW_MANY, SIZE, NOTES],
    ),
    skinNamedByType("boil", "Boil / abscess", ["Boil", "Abscess"]),
    skinNamedByType("skin_ulcer", "Ulcer / wound", ["Ulcer", "Wound"], [
      WHERE,
      SIDE,
      chips("floor", "Floor", ["Clean", "Slough", "Pus", "Black"], true),
      chips("edge", "Edge", ["Sloping edge", "Punched-out edge", "Raised edge"]),
      chips("around", "Around it", ["Redness around", "Warm", "Tender"], true),
      SIZE,
      NOTES,
    ]),
    skin("scratch_marks", "Scratch marks", [WHERE, SIDE, HOW_MANY, NOTES]),
    skin("skin_scar", "Scar", [
      chips("shape", "Shape", ["Flat", "Raised", "Sunken", "Keloid"]),
      WHERE,
      SIDE,
      HOW_MANY,
      SIZE,
      NOTES,
    ]),
    {
      findingId: "hair_loss",
      label: "Hair loss",
      subsectionId: "hair",
      fields: [
        chips("pattern", "Pattern", ["Patchy", "Thinning all over", "Front and top"]),
        chips("scalp", "Scalp", ["Scalp normal", "Scaly scalp", "Scarred scalp"], true),
        NOTES,
      ],
    },
    skinNamedByType(
      "scalp_scaling",
      "Dandruff / scaling",
      ["Dandruff", "Scalp scaling"],
      [chips("severity", "How much", ["Mild", "Moderate", "Severe"]), NOTES],
      "hair",
    ),
    skinNamedByType("lice", "Lice / nits", ["Lice", "Nits"], [NOTES], "hair"),
    {
      findingId: "nail_changes",
      label: "Nail changes",
      subsectionId: "nails",
      fields: [
        chips(
          "change",
          "Change",
          ["Pitting", "Thick", "Discoloured", "Lifting", "Ridges", "Spoon-shaped"],
          true,
        ),
        chips("site", "Where", ["Fingers", "Toes"], true),
        SIDE,
        NOTES,
      ],
    },
    {
      findingId: "paronychia",
      label: "Paronychia",
      subsectionId: "nails",
      fields: [chips("site", "Where", ["Fingers", "Toes"], true), SIDE, NOTES],
    },
  ],
};

// ---------------------------------------------------------------------------
// Ear, nose and throat
// ---------------------------------------------------------------------------

const look = (values: readonly string[], label = "Looks") => chips("look", label, values, true);
const MOUTH_PLACE = chips("site", "Where", ["Tongue", "Cheek", "Lips", "Gums", "Palate"], true);

const inGroup =
  (subsectionId: string) =>
  (
    findingId: string,
    label: string,
    fields: readonly GeneralExamFieldDef[],
    nameWithLook?: string,
  ): ExtraExamFindingDef => ({
    findingId,
    label,
    subsectionId,
    fields: [...fields, NOTES],
    nameWithLook,
  });
const ear = inGroup("ear");
const nose = inGroup("nose");
const throat = inGroup("throat");

export const ENT_EXAM_CARD: ExtraExamCard = {
  systemId: "ent",
  label: "Ear, nose and throat",
  normalLine: "Ears, nose and throat normal",
  teleconsultNormalLine: "Normal on inspection",
  subsections: [
    { id: "ear", label: "Ear" },
    { id: "nose", label: "Nose and sinuses" },
    { id: "throat", label: "Mouth and throat" },
  ],
  findings: [
    ear("wax", "Wax", [SIDE, chips("amount", "How much", ["Some", "Blocking"])]),
    ear("ear_discharge", "Ear discharge", [
      SIDE,
      chips("type", "Type", ["Watery", "Mucoid", "Pus", "Blood-stained", "Foul smell"], true),
    ]),
    ear(
      "ear_canal",
      "Canal red or swollen",
      [SIDE, look(["Red", "Swollen", "Narrow", "Fungal", "Boil"])],
      "Ear canal",
    ),
    ear(
      "eardrum",
      "Eardrum red or bulging",
      [SIDE, look(["Red", "Bulging", "Dull", "Pulled in", "Fluid behind"])],
      "Eardrum",
    ),
    ear("eardrum_hole", "Hole in eardrum", [
      SIDE,
      chips("place", "Where", ["Central", "At the edge", "Attic"]),
      chips("extent", "How big", ["Small", "Large"]),
      chips("state", "Now", ["Dry", "Discharging"]),
    ]),
    ear("ear_tenderness", "Ear tenderness", [
      SIDE,
      chips("site", "Where", ["Tragus", "On pulling the ear", "Behind the ear"], true),
    ]),
    ear("ear_foreign_body", "Foreign body in ear", [SIDE]),
    ear("hearing_tests", "Hearing tests", [
      SIDE,
      chips("hearing", "Hearing", ["Hearing reduced"]),
      chips("rinne", "Rinne", ["Rinne positive", "Rinne negative"]),
      chips("weber", "Weber", ["Weber central", "Weber to left", "Weber to right"]),
    ]),

    nose("nasal_discharge", "Nasal discharge", [
      SIDE,
      chips("type", "Type", ["Watery", "Mucoid", "Pus", "Blood-stained"], true),
    ]),
    nose("swollen_turbinates", "Swollen turbinates", [
      SIDE,
      chips("colour", "Colour", ["Red", "Pale", "Bluish"]),
    ]),
    nose("bent_septum", "Bent septum", [SIDE]),
    nose("nasal_polyp", "Nasal polyp", [SIDE, chips("count", "How many", ["Single", "Many"])]),
    {
      ...nose("nose_bleeding_point", "Bleeding point", [
        SIDE,
        look(["Fresh blood", "Clot", "Crust"], "What is seen"),
      ]),
      noteName: "Nasal bleeding point",
    },
    nose("sinus_tenderness", "Sinus tenderness", [
      SIDE,
      chips("site", "Where", ["Cheek", "Forehead", "Between the eyes"], true),
    ]),
    nose("nose_foreign_body", "Foreign body in nose", [SIDE]),

    throat("throat_congested", "Throat congested", [
      chips("severity", "How much", ["Mild", "Moderate", "Severe"]),
      chips("surface", "Surface", ["Granular"]),
    ]),
    throat("tonsils_enlarged", "Tonsils enlarged", [
      chips("grade", "Grade", ["Grade 1", "Grade 2", "Grade 3", "Grade 4"]),
      SIDE,
      look(["Red", "Pus spots", "White membrane"]),
    ]),
    throat("peritonsillar_swelling", "Swelling beside tonsil", [
      SIDE,
      chips("uvula", "Uvula", ["Uvula pushed"]),
    ]),
    throat("post_nasal_drip", "Post-nasal drip", []),
    throat("mouth_ulcer", "Mouth ulcer", [
      MOUTH_PLACE,
      SIDE,
      chips("count", "How many", ["Single", "Few", "Many"]),
      chips("feel", "Feel", ["Tender"]),
      SIZE,
    ]),
    throat("white_patches", "White patches", [
      MOUTH_PLACE,
      SIDE,
      chips("wipes", "On wiping", ["Wipes off", "Does not wipe off"]),
    ]),
    throat("tongue_changes", "Tongue changes", [look(["Coated", "Red", "Smooth", "Dry"])], "Tongue"),
    throat("gums_teeth", "Gums and teeth", [
      look(["Swollen gums", "Bleeding gums", "Decayed tooth"]),
    ]),
    throat("hoarse_voice", "Hoarse voice", []),
  ],
};

// ---------------------------------------------------------------------------
// Joints and spine
// ---------------------------------------------------------------------------

/** The button for a place that has none of its own, such as the calf. */
export const OTHER_PLACE_ID = "other_place";

const LOOKS = ["Swelling", "Redness", "Bruise", "Deformity", "Wasting"];
const FEELS = ["Tender", "Warm", "Fluid", "Crepitus"];
const MOVEMENT = chips("movement", "Movement", ["Full", "Reduced", "Painful", "Locked"], true);
const RANGE: GeneralExamFieldDef = {
  key: "range",
  label: "Range",
  type: "text",
  placeholder: "e.g. 0-90",
};
const BELOW = chips("below", "Below it", ["Pulse weak", "Feeling reduced"], true);

const joint = (
  subsectionId: string,
  findingId: string,
  label: string,
  [one, both]: readonly [string, string],
  {
    where,
    looks = [],
    tenderAt,
    tests,
  }: {
    where?: GeneralExamFieldDef;
    looks?: readonly string[];
    tenderAt?: readonly string[];
    tests?: readonly string[];
  } = {},
): ExtraExamFindingDef => ({
  findingId,
  label,
  subsectionId,
  place: { one, both },
  fields: [
    SIDE,
    ...(where ? [where] : []),
    look([...LOOKS, ...looks]),
    chips("feel", "Feel", FEELS, true),
    ...(tenderAt ? [chips("tenderAt", "Tender where", tenderAt, true)] : []),
    MOVEMENT,
    RANGE,
    ...(tests ? [chips("tests", "Tests", tests, true)] : []),
    BELOW,
    NOTES,
  ],
});

const spine = (findingId: string, label: string): ExtraExamFindingDef => ({
  findingId,
  label,
  subsectionId: "spine",
  place: { one: label },
  fields: [
    { key: "level", label: "Level", type: "text", placeholder: "e.g. L4-5" },
    look(LOOKS),
    chips("curve", "Curve", ["Curved to one side", "Hunched", "Straightened"], true),
    chips("feel", "Feel", ["Tender", "Warm", "Crepitus", "Muscle spasm"], true),
    chips("tenderAt", "Tender where", ["Midline", "Beside the spine"], true),
    MOVEMENT,
    chips(
      "worse",
      "Hurts on",
      ["Bending forward", "Bending back", "Bending sideways", "Turning"],
      true,
    ),
    RANGE,
    NOTES,
  ],
});

export const JOINTS_EXAM_CARD: ExtraExamCard = {
  systemId: "joints",
  label: "Joints and spine",
  normalLine: "No swelling or deformity, full movement",
  teleconsultNormalLine: "Normal on inspection",
  subsections: [
    { id: "spine", label: "Neck and back" },
    { id: "arm", label: "Shoulder to hand" },
    { id: "leg", label: "Hip to foot" },
    { id: "elsewhere", label: "Elsewhere" },
  ],
  findings: [
    spine("neck", "Neck"),
    spine("upper_back", "Upper back"),
    spine("lower_back", "Lower back"),
    {
      findingId: "si_joint",
      label: "Sacroiliac joint",
      subsectionId: "spine",
      place: { one: "sacroiliac joint", both: "sacroiliac joints" },
      fields: [
        SIDE,
        chips("feel", "Feel", ["Tender"], true),
        chips("tests", "Tests", ["FABER +"], true),
        NOTES,
      ],
    },
    joint("arm", "shoulder", "Shoulder", ["shoulder", "shoulders"], {
      looks: ["Dislocated"],
      tests: ["Painful arc", "Empty can +"],
    }),
    joint("arm", "elbow", "Elbow", ["elbow", "elbows"], {
      tenderAt: ["Outer side", "Inner side", "Tip"],
    }),
    joint("arm", "wrist", "Wrist", ["wrist", "wrists"], {
      tests: ["Phalen +", "Tinel +", "Finkelstein +"],
    }),
    joint("arm", "hand", "Hand and fingers", ["hand", "hands"], {
      where: chips(
        "part",
        "Which joints",
        ["Knuckles", "Middle joints", "Fingertip joints", "Thumb base"],
        true,
      ),
      looks: ["Nodules", "Trigger finger", "Fingers drifting"],
    }),
    joint("leg", "hip", "Hip", ["hip", "hips"], { looks: ["Leg shorter"], tests: ["FABER +"] }),
    joint("leg", "knee", "Knee", ["knee", "knees"], {
      looks: ["Bow legs", "Knock knees"],
      tenderAt: ["Inner side", "Outer side", "Front", "Back"],
      tests: ["Unstable", "Drawer +", "Lachman +", "McMurray +"],
    }),
    joint("leg", "ankle", "Ankle", ["ankle", "ankles"], {
      tenderAt: ["Outer side", "Inner side", "Back of heel"],
      tests: ["Unstable"],
    }),
    joint("leg", "foot", "Foot and toes", ["foot", "feet"], {
      where: chips("part", "Where", ["Big toe", "Other toes", "Heel", "Sole"], true),
      looks: ["Flat foot"],
    }),
    {
      findingId: OTHER_PLACE_ID,
      label: "Other bone or muscle",
      subsectionId: "elsewhere",
      place: { one: "" },
      fields: [
        { key: "place", label: "Where", type: "text", placeholder: "e.g. Calf, shin or ribs" },
        SIDE,
        look(LOOKS),
        chips("feel", "Feel", FEELS, true),
        MOVEMENT,
        RANGE,
        BELOW,
        NOTES,
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// All extra cards
// ---------------------------------------------------------------------------

/** In the order they show and print, after the five core systems. */
export const EXTRA_EXAM_CARDS: readonly ExtraExamCard[] = [
  SKIN_EXAM_CARD,
  ENT_EXAM_CARD,
  JOINTS_EXAM_CARD,
];

const CARD_BY_ID = new Map(EXTRA_EXAM_CARDS.map((card) => [card.systemId, card]));

export function resolveExtraExamCard(systemId: string): ExtraExamCard | undefined {
  return CARD_BY_ID.get(systemId);
}

export function resolveExtraExamFinding(
  systemId: string,
  findingId: string,
): ExtraExamFindingDef | undefined {
  return CARD_BY_ID.get(systemId)?.findings.find((def) => def.findingId === findingId);
}

/** What a finding is called in the note, and its details in the card's order. */
export function describeExtraExamFinding(
  def: ExtraExamFindingDef,
  attributes: Readonly<Record<string, string>>,
): { name: string; details: string[] } {
  if (def.place) return describePlace(def, attributes);
  // "Macule, Patch" → "Macule and patch"
  const type = def.namedByType
    ? attributes.type?.trim().replace(/,\s*(\w)/g, (_, first: string) => ` and ${first.toLowerCase()}`)
    : "";
  const details = def.fields.flatMap((field) => {
    if (def.namedByType && field.key === "type") return [];
    const value = attributes[field.key]?.trim();
    return value ? [value] : [];
  });
  const short = attributes.look?.trim() ? def.nameWithLook : undefined;
  return { name: type || short || def.noteName || def.label, details };
}

/** "Swelling, Warm, Painful" → "swelling, warm and painful" */
const inWords = (values: readonly string[]): string =>
  values
    .map((value) => value.toLowerCase())
    .join(", ")
    .replace(/, ([^,]*)$/, " and $1");

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const HOW_MUCH =
  /^(?:(?:mild|moderate|severe|gross|slight|minimal|marked|significant|diffuse|locali[sz]ed|generali[sz]ed|boggy|tense|firm|bony|quadriceps|thenar|hypothenar|varus|valgus|\++)(?: |$))+$/;
const OTHER_WAYS: Readonly<Record<string, readonly string[]>> = {
  swelling: ["swelling", "swollen"],
  tender: ["tenderness", "tender"],
  warm: ["warmth", "warm"],
  fluid: ["effusion", "fluid"],
  deformity: ["deformity", "deformed"],
  wasting: ["muscle wasting", "wasting", "wasted"],
};

/** "Right knee" and "Swelling, Warm, Movement painful, 0-90" */
function describePlace(
  def: ExtraExamFindingDef,
  attributes: Readonly<Record<string, string>>,
): { name: string; details: string[] } {
  const valuesOf = (key: string) =>
    (attributes[key] ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const side = attributes.side?.trim();
  const one = def.place!.one || attributes.place?.trim() || "";
  const { both } = def.place!;
  const name = !one
    ? [def.label, side?.toLowerCase()].filter(Boolean).join(", ")
    : side === "Left" || side === "Right"
      ? `${side} ${/^[A-Z][a-z]/.test(one) ? one.charAt(0).toLowerCase() + one.slice(1) : one}`
      : side
        ? both
          ? `Both ${both}`
          : `${capital(one)}, both sides`
        : capital(one);

  // "Mild swelling" in the notes already says the swelling.
  const isInNotes = (value: string) => {
    const word = value.toLowerCase();
    const ways = OTHER_WAYS[word] ?? [word];
    return valuesOf("notes").some((piece) => {
      const left = ways
        .filter((way) => ` ${piece.toLowerCase()} `.includes(` ${way} `))
        .map((way) => ` ${piece.toLowerCase()} `.replace(` ${way} `, " "));
      return left.some((rest) => HOW_MUCH.test(rest.trim()));
    });
  };
  const tenderAt = valuesOf("tenderAt");
  const movement = valuesOf("movement");
  const worse = valuesOf("worse");
  const pain = `painful on ${inWords(worse)}`;
  // "Movement reduced, painful on bending forward"
  const said = worse.length > 0 ? movement.filter((value) => value !== "Painful") : movement;
  const details = def.fields.flatMap(({ key }): string[] => {
    const all = valuesOf(key);
    const values = key === "look" || key === "feel" ? all.filter((value) => !isInNotes(value)) : all;
    const typed = attributes[key]?.trim() ?? "";
    if (key === "side" || key === "place" || values.length === 0) return [];
    if (key === "feel") {
      return values.filter((value) => value !== "Tender" || tenderAt.length === 0);
    }
    if (key === "tenderAt") return [`Tender ${inWords(values)}`];
    if (key === "movement") {
      if (said.length === 0) return [];
      return [`Movement ${inWords(said)}${worse.length > 0 ? `, ${pain}` : ""}`];
    }
    if (key === "worse") return said.length > 0 ? [] : [capital(pain)];
    if (key === "range") return [/^\d/.test(typed) && movement.length === 0 ? `Movement ${typed}` : typed];
    if (key === "below") return [`${capital(inWords(values))} below it`];
    return key === "notes" || key === "level" ? [typed] : values;
  });
  return { name, details };
}

/** "Inner side" says that it is tender, so the two are picked and taken off together. */
const SAID_BY: Readonly<Record<string, readonly [key: string, value: string]>> = {
  tenderAt: ["feel", "Tender"],
  worse: ["movement", "Painful"],
};

/** A change to one detail, with what it says about another. */
export function withLinkedDetails(
  def: ExtraExamFindingDef,
  attributes: Readonly<Record<string, string>>,
  change: Readonly<Record<string, string | null>>,
): Record<string, string | null> {
  const next: Record<string, string | null> = { ...change };
  for (const [detail, [key, value]] of Object.entries(SAID_BY)) {
    const field = def.fields.find((item) => item.key === key);
    if (!field || !def.fields.some((item) => item.key === detail)) continue;
    const now = (attributes[key] ?? "").split(", ").filter(Boolean);
    if (change[detail] && !now.includes(value)) {
      next[key] = (field.chips ?? []).filter((chip) => chip === value || now.includes(chip)).join(", ");
    }
    if (key in change && !(change[key] ?? "").split(", ").includes(value)) next[detail] = null;
  }
  return next;
}

/** A joint with no finding yet says nothing, so it is left out of the note. */
export function isUnfinishedPlace(
  def: ExtraExamFindingDef,
  attributes: Readonly<Record<string, string>>,
): boolean {
  return def.place !== undefined && describePlace(def, attributes).details.length === 0;
}

const OTHER_SIDE: Readonly<Record<string, string>> = { Left: "Right", Right: "Left" };

/** Right and left of one joint, each on its own row. */
export function isPairOfSides(rows: readonly Readonly<Record<string, string>>[]): boolean {
  const [first, second] = rows;
  return rows.length === 2 && OTHER_SIDE[first?.side ?? ""] === second?.side && Boolean(second?.side);
}

export const otherSideOf = (side: string | null | undefined): string | undefined =>
  OTHER_SIDE[side ?? ""];

/** The row a place can still get: the other knee, or one more part of the body. */
export function nextPlaceRow(
  def: ExtraExamFindingDef,
  rows: readonly Readonly<Record<string, string>>[],
): { label: string; attributes: Record<string, string> } | null {
  if (!def.place || rows.length === 0) return null;
  if (def.findingId === OTHER_PLACE_ID) {
    return rows.every((row) => row.place?.trim())
      ? { label: "Add another place", attributes: {} }
      : null;
  }
  const side = rows.length === 1 ? otherSideOf(rows[0]!.side) : undefined;
  return side
    ? { label: `Add ${side.toLowerCase()} ${def.place.one}`, attributes: { side } }
    : null;
}
