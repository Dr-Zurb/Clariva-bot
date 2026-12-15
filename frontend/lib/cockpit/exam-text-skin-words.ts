/**
 * Skin words for the typed examination. Kept apart from `exam-text-words.ts`
 * because skin is described by many small words: where, colour, edge, surface.
 *
 * The same rule holds: a word is a finding only when it means exactly that.
 * Names of diseases ("tinea", "vitiligo") are not findings. They stay on the
 * card as typed, and the disease itself belongs in Diagnoses.
 */

import type { ExamFindingWords, ExamTopicWords } from "@/lib/cockpit/exam-text-words";

const skin = (
  findingId: string,
  words: readonly string[],
  attributes?: Readonly<Record<string, string>>,
): ExamFindingWords => ({ system: "skin", findings: [{ findingId, attributes }], words });

const split = (text: string): string[] => text.split(",").map((word) => word.trim());

/** Every way to put a noun beside its word: "raised edge", "edge raised", "raising of edge". */
const beside = (words: string, nouns: string): string[] =>
  split(words).flatMap((word) =>
    split(nouns).flatMap((noun) => [
      `${word} ${noun}`,
      `${noun} ${word}`,
      `${word} of ${noun}`,
      `${word} of the ${noun}`,
    ]),
  );

export const SKIN_FINDING_WORDS: readonly ExamFindingWords[] = [
  skin("rash", ["rashes", "skin rash", "skin rashes", "skin eruption", "exanthem", "exanthema"]),
  skin("macule", ["macules", "macular rash", "macular lesions"], { type: "Macule" }),
  skin("macule", ["pale patch", "pale patches"], { type: "Patch", colour: "Light" }),
  { ...skin("macule", ["patch", "patches"], { type: "Patch" }), needsSkinWord: true },
  skin("papule", ["papular rash", "papular lesions", "papular eruption"]),
  skin("plaque", ["plaques"]),
  skin("nodule", ["nodular lesion", "nodular lesions"]),
  skin("vesicle", ["vesicles", "vesicular rash", "vesicular lesions", "vesicular eruption"], {
    type: "Vesicle",
  }),
  skin("vesicle", ["bullae", "bullous lesions"], { type: "Bulla" }),
  skin("vesicle", ["blisters", "blistering"], { type: "Blister" }),
  skin("pustule", ["pustular rash", "pustular lesions"]),
  skin("comedones", ["comedone", "comedo"]),
  skin("comedones", ["blackhead", "blackheads"], { kind: "Open" }),
  skin("comedones", ["whitehead", "whiteheads"], { kind: "Closed" }),
  skin("wheal", ["weal", "weals", "hives", "urticarial wheals", "urticarial weals", "urticarial rash"]),
  skin("petechiae", ["petechia", "petechial rash", "petechial spots"], { type: "Petechiae" }),
  skin("petechiae", ["purpuric rash", "purpuric spots"], { type: "Purpura" }),
  skin("petechiae", ["bruises", "bruising"], { type: "Bruise" }),
  skin("boil", ["boils", "furuncle", "furuncles"], { type: "Boil" }),
  skin("boil", ["abscesses"], { type: "Abscess" }),
  skin("skin_ulcer", ["ulcers", "ulceration", "skin ulcer"], { type: "Ulcer" }),
  skin("skin_ulcer", ["wounds"], { type: "Wound" }),
  skin("scratch_marks", ["scratch mark", "excoriation", "excoriations"]),
  skin("skin_scar", ["keloid", "keloids", "keloid scar", "keloidal scar"], { shape: "Keloid" }),
  skin("hair_loss", ["loss of hair", "alopecia", "hair thinning", "thinning of hair"]),
  skin("hair_loss", ["bald patch", "bald patches"], { pattern: "Patchy" }),
  skin("scalp_scaling", ["scalp scaling", "scaling of scalp", "scaling over scalp", "scaling on scalp", "scaly scalp", "scalp scaly"], {
    type: "Scalp scaling",
  }),
  skin("lice", ["head lice", "louse"], { type: "Lice" }),
  skin("nail_changes", ["onycholysis"], { change: "Lifting" }),
  skin("nail_changes", ["koilonychia"], { change: "Spoon-shaped" }),
];

/** These can also be in the mouth, the eye or inside the body. */
export const MAY_BE_INSIDE: ReadonlySet<string> = new Set([
  "macule",
  "plaque",
  "nodule",
  "vesicle",
  "petechiae",
  "boil",
  "skin_ulcer",
  "skin_scar",
]);

export const SKIN_TOPICS: readonly ExamTopicWords[] = [
  {
    systems: ["skin"],
    normal: true,
    words: ["skin clear", "skin healthy", "skin intact"],
  },
  {
    systems: ["skin"],
    words: ["hair", "scalp", "nail", "nails", "toenail", "toe nail", "fingernail", "finger nail"],
  },
  {
    systems: ["skin"],
    absentIsNormal: true,
    words: [
      ...split("lesion, lesions, skin lesion, skin lesions, skin changes, skin infection"),
      ...split("erythema, erosion, erosions, fissure, fissures, scaling, ulcerated lesion"),
      ...split("tinea, ringworm, fungal infection, candidiasis, intertrigo, pityriasis, scabies"),
      ...split("burrow, burrows, acne, rosacea, eczema, dermatitis, psoriasis, lichen planus"),
      ...split("urticaria, angioedema, vitiligo, melasma, pigmentation, hyperpigmentation"),
      ...split("hypopigmentation, depigmentation, acanthosis nigricans, xerosis, ichthyosis"),
      ...split("cellulitis, erysipelas, impetigo, folliculitis, carbuncle, paronychial swelling"),
      ...split("wart, warts, mole, moles, molluscum, molluscum contagiosum, corn, corns, callus"),
      ...split("skin tag, skin tags, seborrheic keratosis, keratosis, xanthelasma, freckles"),
      ...split("herpes zoster, shingles, pemphigus, pemphigoid, alopecia areata, onychomycosis"),
      ...split("ecchymosis, ecchymoses, laceration, lacerations, abrasion, abrasions, burn, burns"),
      ...split("insect bite, insect bites, bite mark, bite marks, bedsore, bed sore, pressure sore"),
    ],
  },
];

const EDGE_NOUNS = "edge, margin, border";
const FLOOR_NOUNS = "floor, base";

/** Other ways to write a detail on the skin card. */
export const SKIN_CHIP_WORDS: Readonly<Record<string, readonly string[]>> = {
  Face: ["facial"],
  Trunk: ["torso"],
  Feet: ["foot"],
  "Skin folds": ["skin fold", "body folds", "flexures"],
  Single: ["solitary"],
  Few: ["a few"],
  Many: ["multiple", "numerous"],
  Widespread: ["generalised", "diffuse", "diffusely", "all over", "all over body", "all over the body", "whole body"],
  Red: ["erythematous", "reddish"],
  Dark: ["hyperpigmented"],
  Light: ["hypopigmented"],
  "Skin-coloured": ["skin colored", "flesh coloured", "flesh colored"],
  Scaly: ["scale", "scales", "scaling"],
  Crusted: ["crust", "crusts", "crusting"],
  Oozing: ["weeping"],
  "Clear edge": [
    ...split("well defined, well demarcated, well circumscribed, sharply defined, sharply demarcated"),
    ...beside("well defined, well demarcated, sharply defined, sharply demarcated, clear, sharp", EDGE_NOUNS),
  ],
  "Unclear edge": [
    ...split("ill defined, poorly defined"),
    ...beside("ill defined, poorly defined, unclear, indistinct", EDGE_NOUNS),
  ],
  "Ring-shaped": ["annular", "ring like"],
  Grouped: ["clustered", "in clusters", "in groups", "in a cluster"],
  "In a line": ["linear"],
  Target: ["targetoid", "target like"],
  "Reduced sensation": [
    ...split("sensation reduced, decreased sensation, sensation decreased"),
    ...split("hypoaesthetic, hypoesthetic, hypoaesthesia, hypoesthesia"),
  ],
  Clean: beside("clean", FLOOR_NOUNS),
  Slough: ["sloughy", ...beside("slough, sloughy", FLOOR_NOUNS)],
  Pus: ["purulent", "pus discharge", "purulent discharge", "discharging pus"],
  Black: beside("black", FLOOR_NOUNS),
  "Sloping edge": ["sloping", ...beside("sloping", EDGE_NOUNS)],
  "Punched-out edge": ["punched out", ...beside("punched out", EDGE_NOUNS)],
  "Raised edge": beside("raised", EDGE_NOUNS),
  "Redness around": split(
    "surrounding redness, surrounding erythema, erythema around, surrounding skin red",
  ),
  Sunken: ["depressed"],
  Open: ["open comedones"],
  Closed: ["closed comedones"],
  Patchy: ["in patches"],
  "Thinning all over": ["diffuse", "diffusely", "all over", "generalised"],
  "Scaly scalp": ["scalp scaly", "scalp scaling", "scaling of scalp", "scaling over scalp"],
  "Scarred scalp": ["scarring", "scalp scarred", "scarring of scalp"],
  Pitting: ["pitted"],
  Thick: ["thickened", "thickening"],
  Discoloured: ["discolored", "discolouration", "discoloration"],
  Lifting: ["lifted"],
  Ridges: ["ridged", "ridging"],
  "Spoon-shaped": ["spoon shaped"],
  Fingers: ["fingernail", "fingernails"],
  Toes: ["toenail", "toenails"],
};

/**
 * Parts of the body with skin that have no button. They stay with the finding
 * as typed: "Rash (left thigh)".
 */
export const SKIN_PLACES: readonly string[] = [
  ...split("chest, chest wall, abdomen, abdominal wall, belly, flank, waist, umbilicus, periumbilical"),
  ...split("body, head, forehead, cheek, cheeks, chin, temple, eyebrow, eyebrows, eyelid, eyelids"),
  ...split("malar, perioral, periorbital, around mouth, around the mouth, around eyes, nose, lip, lips"),
  ...split("ear, ears, ear lobe, behind ear, behind ears, beard, moustache, nape, shoulder, shoulders"),
  ...split("limb, limbs, upper limb, upper limbs, lower limb, lower limbs, extremity, extremities"),
  ...split("forearm, forearms, upper arm, wrist, wrists, palm, palms, finger, fingers, thumb, knuckle"),
  ...split("knuckles, finger web, finger webs, web space, web spaces, fingertips, fingertip, cubital fossa"),
  ...split("thigh, thighs, knee, knees, shin, shins, calf, calves, ankle, ankles, heel, heels, sole, soles"),
  ...split("between fingers, between finger webs, between the fingers, between toes, between toe webs"),
  ...split("toe, toes, toe web, toe webs, dorsum, popliteal fossa, axilla, axillae, axillary, armpit"),
  ...split("armpits, buttock, buttocks, hip, hips, sacrum, sacral, sacral area, lower back, upper back"),
  ...split("inframammary, submammary, inguinal, perianal, perineum, natal cleft, genital, genitals"),
  ...split("genitalia, scrotum, scrotal, penis, vulva, extensor, extensor surface, flexor surface"),
  ...split("extensor surfaces, flexor surfaces, sun exposed, sun exposed areas, photo exposed areas"),
  ...split("exposed parts, joints, joint, rest of body, abdominal"),
];

/** Words that only describe the spot. They stay with the finding as typed. */
export const SKIN_DESCRIPTIONS: readonly string[] = [
  ...split("maculopapular, papular, vesicular, pustular, nodular, morbilliform, petechial, urticarial"),
  ...split("itchy, pruritic, non itchy, non pruritic, painful, painless, non tender, nontender, dry"),
  ...split("non scaly, non blanching, non blanchable, blanching, blanchable, palpable, non palpable"),
  ...split("non healing, bleeding, discharge, discharging, serous, foul smelling, infected, necrotic"),
  ...split("granulation, granulation tissue, healthy granulation, floor, margin, border, edge, base"),
  ...split("brown, brownish, black, blackish, blue, bluish, purple, purplish, violaceous, pink, pinkish"),
  ...split("yellow, yellowish, whitish, grey, gray, silvery, silvery scales, silvery white scales"),
  ...split("pearly, shiny, greasy, waxy, umbilicated, dome shaped, flat topped, hyperkeratotic"),
  ...split("verrucous, lichenified, thick, thickened, flat, raised, elevated, depressed, atrophic"),
  ...split("hypertrophic, indurated, fluctuant, fluid filled, clear fluid filled, tense, flaccid, ruptured, superficial"),
  ...split("small, large, big, tiny, round, oval, circular, irregular, discrete, confluent, coalescing"),
  ...split("scattered, symmetrical, symmetric, asymmetrical, dermatomal, satellite, several, active"),
  ...split("loss of sensation, sensation lost, sensation intact, anaesthetic, anesthetic, non scarring"),
  ...split("sensation absent, absent sensation, depigmented, itching, itch, burning, tenderness, oedema"),
  ...split("surface, size, soft, firm, hard, mobile, fixed, deep, central, peripheral, central clearing, clear fluid"),
  ...split("fine scales, thick scales, greasy scales, fine scaling, erythematous base, red base"),
  ...beside("scaly, active, red, erythematous, advancing, elevated, irregular, undermined", EDGE_NOUNS),
];

/** Beside these words a patch or a nodule is in the chest, not on the skin. */
export const NOT_ON_SKIN: ReadonlySet<string> = new Set([
  "lung",
  "lobe",
  "zone",
  "apex",
  "apical",
  "basal",
  "xray",
  "x-ray",
  "cxr",
  "ct",
  "usg",
]);

/** A whole system's name that is also a place for a rash: "rash over chest". */
export const PLACE_HEADINGS: ReadonlySet<string> = new Set(["chest", "abdomen", "abdominal"]);
