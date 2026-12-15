/**
 * Joint and spine words for the typed examination.
 *
 * Here the place comes first: "Rt knee: swelling, warm, ROM painful". So these
 * words are read together by `read-exam-joints.ts`, and none of them is a finding
 * by itself. "Tender" with no place may be the abdomen.
 *
 * Names of diseases and injuries ("OA", "fracture") are never ticked. They stay
 * on the card as typed, and the disease itself belongs in Diagnoses.
 */

/** "Other bone or muscle" on the card. */
const OTHER_PLACE_ID = "other_place";

const split = (text: string): string[] => text.split(",").map((word) => word.trim());

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

export interface JointPlace {
  /** The button on the card. */
  id: string;
  /** "MCP" is the hand, at the knuckles. */
  part?: string;
  /** "Lateral epicondyle" is the elbow, and says only where it is tender. */
  tenderAt?: string;
  /** The words say more than the button, so they are kept: "index finger". */
  keepsWords?: boolean;
  /** "Hand" or "back" is used for many things. "Knee" is a joint. */
  isWeak?: boolean;
  /** "Spine" or "back", without saying which part of it. */
  isWholeSpine?: boolean;
}

export const JOINT_PLACES: readonly (JointPlace & { words: readonly string[] })[] = [
  { id: "neck", words: split("cervical spine, c spine, cx spine") },
  { id: "neck", isWeak: true, words: ["neck"] },
  { id: "upper_back", words: split("upper back, thoracic spine, dorsal spine, t spine, d spine") },
  {
    id: "lower_back",
    words: split(
      "lower back, low back, lumbar spine, lumbosacral spine, lumbo sacral spine, ls spine, l/s spine, l s spine, l spine",
    ),
  },
  {
    id: "si_joint",
    words: split("si joint, sij, s i joint, sacroiliac joint, sacro iliac joint, sacroiliac"),
  },
  { id: "shoulder", words: split("shoulder, shoulder joint") },
  { id: "elbow", words: split("elbow, elbow joint") },
  { id: "elbow", tenderAt: "Outer side", words: split("lateral epicondyle, lat epicondyle") },
  { id: "elbow", tenderAt: "Inner side", words: split("medial epicondyle, med epicondyle") },
  { id: "elbow", tenderAt: "Tip", words: split("olecranon, tip of elbow") },
  { id: "wrist", words: split("wrist, wrist joint") },
  { id: "hand", part: "Knuckles", words: split("mcp, mcp joint, mcpj, knuckle") },
  { id: "hand", part: "Middle joints", words: split("pip, pip joint, pipj") },
  { id: "hand", part: "Fingertip joints", words: split("dip, dip joint, dipj") },
  {
    id: "hand",
    part: "Thumb base",
    words: split("thumb base, base of thumb, base of the thumb, 1st cmc, first cmc, 1st cmc joint, cmc joint of thumb"),
  },
  ...(
    [
      ["mcp", "Knuckles"],
      ["pip", "Middle joints"],
      ["dip", "Fingertip joints"],
    ] as const
  ).map(([joint, part]) => ({
    id: "hand",
    part,
    keepsWords: true,
    words: split("1st, 2nd, 3rd, 4th, 5th, first, second, third, fourth, fifth").flatMap((nth) => [
      `${nth} ${joint}`,
      `${nth} ${joint} joint`,
    ]),
  })),
  { id: "hand", isWeak: true, words: split("hand, hands") },
  {
    id: "hand",
    isWeak: true,
    keepsWords: true,
    words: split(
      "finger, thumb, index finger, middle finger, ring finger, little finger, small joints of hand, small joints of the hand, small joints of both hands",
    ),
  },
  { id: "hip", words: split("hip, hip joint") },
  { id: "knee", words: split("knee, knee joint") },
  { id: "knee", tenderAt: "Back", words: split("back of knee, back of the knee, popliteal fossa") },
  { id: "knee", tenderAt: "Front", words: split("front of knee, front of the knee") },
  { id: "ankle", words: split("ankle, ankle joint") },
  { id: "ankle", tenderAt: "Outer side", words: split("lateral malleolus, lat malleolus") },
  { id: "ankle", tenderAt: "Inner side", words: split("medial malleolus, med malleolus") },
  { id: "ankle", tenderAt: "Back of heel", words: split("back of heel, back of the heel") },
  { id: "foot", isWeak: true, words: split("foot, feet") },
  {
    id: "foot",
    part: "Big toe",
    isWeak: true,
    words: split("big toe, great toe, 1st toe, first toe, 1st mtp, first mtp, 1st mtp joint, first mtp joint"),
  },
  {
    id: "foot",
    part: "Other toes",
    isWeak: true,
    keepsWords: true,
    words: split("2nd toe, 3rd toe, 4th toe, 5th toe, second toe, third toe, fourth toe, fifth toe, little toe"),
  },
  { id: "foot", isWeak: true, keepsWords: true, words: split("toe, mtp, mtp joint, mtpj") },
  { id: "foot", part: "Heel", isWeak: true, words: ["heel"] },
  { id: "foot", part: "Sole", isWeak: true, words: ["sole"] },
  { id: OTHER_PLACE_ID, isWholeSpine: true, words: split("spine, vertebral column") },
  { id: OTHER_PLACE_ID, isWholeSpine: true, isWeak: true, words: ["back"] },
  {
    id: OTHER_PLACE_ID,
    words: split("tmj, tm joint, ac joint, sc joint, acromioclavicular joint, sternoclavicular joint"),
  },
  {
    id: OTHER_PLACE_ID,
    isWeak: true,
    words: split(
      "thigh, calf, calves, shin, leg, lower leg, arm, upper arm, forearm, mid back, rib, sternum, clavicle, collar bone, scapula, coccyx, tail bone, tailbone, buttock",
    ),
  },
];

/** "Joints normal", "no spinal tenderness": the card, but none of its buttons. */
export const ANY_JOINT_WORDS: readonly string[] = split(
  "joint, all joints, other joints, small joints, large joints, peripheral joints, spinal",
);

/** "R knee" and "L knee". "L spine" is the lower back, and is found first. */
export const JOINT_SIDE_WORDS: Readonly<Record<"Left" | "Right", string>> = { Left: "l", Right: "r" };

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

export interface JointTick {
  field: string;
  value: string;
  /**
   * "Swelling" names a thing, so after "no warmth," it is in doubt. "Swollen" says
   * that it is there.
   */
  isName?: boolean;
  /** Also a finding of another card, so the line must say more about the joint. */
  isShared?: boolean;
  /** A test: its name does not say the result. */
  needsPlus?: boolean;
  /** "Creps" is the chest, unless a joint is named beside it. */
  isOnlyWithPlace?: boolean;
  /** "Flat foot" already says where it is. */
  place?: JointPlace;
}

const tick = (
  field: string,
  value: string,
  words: string,
  more: Omit<JointTick, "field" | "value"> = {},
): JointTick & { words: readonly string[] } => ({ field, value, ...more, words: split(words) });

const name = { isName: true };
const HAND: JointPlace = { id: "hand" };
const KNEE: JointPlace = { id: "knee" };
const WRIST: JointPlace = { id: "wrist" };
const SHOULDER: JointPlace = { id: "shoulder" };

export const JOINT_TICKS: readonly (JointTick & { words: readonly string[] })[] = [
  tick("look", "Swelling", "swelling", name),
  tick("look", "Swelling", "swollen"),
  tick("look", "Redness", "redness", name),
  tick("look", "Redness", "erythema", { ...name, isShared: true }),
  tick("look", "Redness", "red, erythematous"),
  tick("look", "Bruise", "bruise, bruising, ecchymosis", { ...name, isShared: true }),
  tick("look", "Bruise", "bruised"),
  tick("look", "Deformity", "deformity, deformities", name),
  tick("look", "Deformity", "deformed"),
  tick("look", "Wasting", "wasting, muscle wasting, atrophy, muscle atrophy", {
    ...name,
    isShared: true,
  }),
  tick("look", "Wasting", "wasted", { isShared: true }),
  tick("look", "Dislocated", "dislocation", name),
  tick("look", "Dislocated", "dislocated"),
  tick("look", "Nodules", "nodule", { ...name, isShared: true }),
  tick("look", "Nodules", "heberden node, heberdens node, heberden nodes, heberdens nodes", {
    ...name,
    place: { ...HAND, part: "Fingertip joints" },
  }),
  tick("look", "Nodules", "bouchard node, bouchards node, bouchard nodes, bouchards nodes", {
    ...name,
    place: { ...HAND, part: "Middle joints" },
  }),
  tick("look", "Trigger finger", "trigger finger", { ...name, place: HAND }),
  tick("look", "Trigger finger", "triggering", name),
  tick("look", "Fingers drifting", "ulnar deviation, ulnar drift", name),
  tick("look", "Leg shorter", "shortening, limb shortening, shortening of limb, leg shortening", name),
  tick("look", "Leg shorter", "leg shorter, leg shortened, limb shortened, shortened"),
  tick("look", "Bow legs", "bow legs, bow leg, genu varum", { ...name, place: KNEE }),
  tick("look", "Knock knees", "knock knees, knock knee, genu valgum", { ...name, place: KNEE }),
  tick("look", "Flat foot", "flat foot, flat feet, pes planus", { ...name, place: { id: "foot" } }),

  tick("curve", "Curved to one side", "scoliosis", name),
  tick("curve", "Hunched", "kyphosis", name),
  tick("curve", "Straightened", "loss of lordosis, straightening", name),
  tick("curve", "Straightened", "lordosis lost, lost lordosis, straightened"),
  tick("curve", "Straightened", "loss of lumbar lordosis, lumbar lordosis lost", {
    place: { id: "lower_back" },
  }),
  tick("curve", "Straightened", "loss of cervical lordosis, cervical lordosis lost", {
    place: { id: "neck" },
  }),

  tick("feel", "Tender", "tenderness", name),
  tick("feel", "Tender", "tender"),
  tick(
    "feel",
    "Warm",
    "warmth, local warmth, rise of temperature, local rise of temperature, local rise in temperature, raised temperature, raised local temperature",
    name,
  ),
  tick(
    "feel",
    "Warm",
    "warm, hot, warm to touch, hot to touch, temperature raised, local temperature raised, temp raised, local temp raised",
  ),
  tick("feel", "Fluid", "effusion, joint effusion, fluid, joint fluid", name),
  tick("feel", "Fluid", "patellar tap", { ...name, needsPlus: true, place: KNEE }),
  tick("feel", "Crepitus", "crepitus, grating", name),
  tick("feel", "Crepitus", "crepitation, crepitations, crept, crepts, crep, creps", {
    ...name,
    isOnlyWithPlace: true,
  }),
  tick(
    "feel",
    "Muscle spasm",
    "spasm, muscle spasm, paraspinal spasm, paraspinal muscle spasm, paravertebral spasm, paravertebral muscle spasm",
    name,
  ),

  tick("movement", "Locked", "locking", name),
  tick("movement", "Locked", "locked"),
  tick(
    "movement",
    "Painful",
    "pain on movement, pain on movements, pain with movement, pain on moving, pain on rom, painful on movement",
  ),

  tick("tests", "Painful arc", "painful arc", { ...name, place: SHOULDER }),
  tick("tests", "Empty can +", "empty can, empty can test, jobe, jobe test, jobes test", {
    ...name,
    needsPlus: true,
    place: SHOULDER,
  }),
  tick("tests", "Phalen +", "phalen, phalen test, phalens test, phalen sign, phalens sign", {
    ...name,
    needsPlus: true,
    place: WRIST,
  }),
  tick("tests", "Tinel +", "tinel, tinel test, tinels test, tinel sign, tinels sign", {
    ...name,
    needsPlus: true,
  }),
  tick("tests", "Finkelstein +", "finkelstein, finkelstein test, finkelsteins test", {
    ...name,
    needsPlus: true,
    place: WRIST,
  }),
  tick("tests", "FABER +", "faber, faber test, fabers test, patrick test, patricks test", {
    ...name,
    needsPlus: true,
  }),
  tick("tests", "Unstable", "instability, laxity", name),
  tick("tests", "Unstable", "unstable, lax"),
  tick("tests", "Drawer +", "drawer, drawer test, drawer sign", { ...name, needsPlus: true }),
  tick("tests", "Lachman +", "lachman, lachman test, lachmans test", {
    ...name,
    needsPlus: true,
    place: KNEE,
  }),
  tick("tests", "McMurray +", "mcmurray, mcmurrays, mcmurray test, mcmurrays test", {
    ...name,
    needsPlus: true,
    place: KNEE,
  }),

  tick(
    "below",
    "Pulse weak",
    "pulse weak, weak pulse, distal pulse weak, weak distal pulse, distal pulse feeble, feeble distal pulse",
  ),
  tick(
    "below",
    "Feeling reduced",
    "distal sensation reduced, reduced distal sensation, distal sensation decreased, decreased distal sensation, sensation reduced distally",
  ),
];

/** Where it is tender. "Medial" is a different button on each joint's card. */
export const TENDER_WHERE: Readonly<Record<string, readonly string[]>> = {
  "Inner side": split(
    "medial, medially, medial side, medial aspect, inner, inner side, inner aspect, medial joint line",
  ),
  "Outer side": split(
    "lateral, laterally, lateral side, lateral aspect, outer, outer side, outer aspect, lateral joint line",
  ),
  Front: split("anterior, anteriorly, anterior aspect, front, in front"),
  Back: split("posterior, posteriorly, posterior aspect, behind"),
  Midline: split("midline, spinous process, spinous processes"),
  "Beside the spine": split("paraspinal, paravertebral, paraspinal muscles, paravertebral muscles"),
};

// ---------------------------------------------------------------------------
// Movement
// ---------------------------------------------------------------------------

export const MOVEMENT_WORDS: readonly string[] = split(
  "rom, movement, movements, range of motion, range of movement, range of movements",
);

/** Only beside a movement word. "Reduced" alone could be anything. */
export const MOVEMENT_AMOUNTS: Readonly<Record<string, readonly string[]>> = {
  Full: split("full, free, full and free, complete, preserved, full range"),
  Reduced: split("reduced, restricted, limited, decreased, diminished, restriction, restriction of, limitation, limitation of"),
  Painful: split("painful, pain"),
};

/** The directions, and the button for it on the neck and back. */
export const MOVEMENT_DIRECTIONS: readonly { worse?: string; words: readonly string[] }[] = [
  { worse: "Bending forward", words: split("flexion, forward flexion, forward bending, bending forward") },
  { worse: "Bending back", words: split("extension, backward bending, bending back, bending backward") },
  {
    worse: "Bending sideways",
    words: split("lateral flexion, side flexion, side bending, lateral bending, bending sideways"),
  },
  { worse: "Turning", words: split("rotation, turning") },
  {
    words: split(
      "abduction, adduction, internal rotation, external rotation, int rotation, ext rotation, elevation, overhead abduction, pronation, supination, dorsiflexion, plantarflexion, plantar flexion, opposition, inversion, eversion",
    ),
  },
];

// ---------------------------------------------------------------------------
// Words that stay as typed
// ---------------------------------------------------------------------------

/** These say how much or of what kind, and cannot turn a finding round. */
export const JOINT_KEPT_WORDS: readonly string[] = split(
  "mild, moderate, severe, gross, slight, minimal, marked, significant, diffuse, localised, localized, generalised, generalized, mildly, moderately, severely, grossly, slightly, markedly, terminally, terminal, boggy, tense, firm, stiff, stiffness, pain, painful, painless, early morning stiffness, deep, on deep palpation, on palpation, in all directions, all directions, quadriceps, thenar, hypothenar, varus, valgus, flexion deformity, fixed flexion deformity, swan neck, boutonniere, joint line, bony, anterior drawer, posterior drawer, index, small joints",
);

/** Says that something is as it should be. */
export const JOINT_FINE_WORDS: readonly string[] = split(
  "nontender, stable, distal pulse present, distal pulse palpable, distal pulse felt, distal pulse intact, distal pulse normal, distal pulse good, distal pulse, distal neurovascular status intact, distal neurovascular status normal, distal neurovascular intact, distally neurovascularly intact, neurovascularly intact, neurovascular intact, dnvs intact, dnvs normal, nv intact, distal nv intact, no distal neurovascular deficit, no neurovascular deficit, no distal deficit, capillary refill normal, sensation intact, distal sensation intact, distal sensation normal, local temperature normal, local temp normal, temperature not raised, temp not raised, local temperature not raised, local temp not raised",
);

/** After a joint line these are about it: "rt knee swelling, improved". */
export const JOINT_CHANGE_WORDS: ReadonlySet<string> = new Set(
  split("improved, improving, better, worse, worsened, worsening, same, persistent, persisting, increased, decreased"),
);

/** With a place such as "shin", these say that the line is for this card. */
export const JOINT_TOPIC_WORDS: readonly string[] = split(
  "fracture, sprain, strain, arthritis, osteoarthritis, oa, ligament, tendon, muscle, bony, bone, plaster, cast, pop, splint, brace, spinal, paraspinal, paravertebral",
);

/** These name a joint and are about something else. */
export const NOT_ABOUT_A_JOINT: readonly string[] = split(
  "neck stiffness, neck stiff, stiff neck, neck rigidity, nuchal rigidity, knee jerk, ankle jerk, knee reflex, ankle reflex, finger nose, finger nose test, heel shin, heel shin test, heel knee, heel walking, toe walking, waist hip ratio, hip circumference, finger breadth, fingerbreadth",
);
