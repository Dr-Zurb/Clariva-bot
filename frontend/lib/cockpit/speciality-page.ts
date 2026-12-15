/**
 * The doctor's speciality decides how an untouched page starts, and nothing
 * else: no card or section is locked to a speciality. The sorting is the
 * owner's, in `docs/Work/Product plans/speciality-pad/v1.md`.
 *
 * Names are the ones in `medical-specialties.ts`. A speciality that is not
 * below, or that the doctor typed, gets the general page.
 */

export type SpecialityPage =
  | "general"
  | "gynae"
  | "skin"
  | "ent"
  | "bones"
  | "children"
  | "surgery"
  | "psychiatry";

const SPECIALITIES: Record<Exclude<SpecialityPage, "general">, readonly string[]> = {
  gynae: [
    "Gynecologic Oncology",
    "Maternal-Fetal Medicine",
    "Obstetrics and Gynaecology",
    "Reproductive Endocrinology and Infertility",
  ],
  skin: ["Dermatology"],
  ent: ["Otolaryngology (ENT)"],
  bones: [
    "Orthopedics",
    "Pain Medicine",
    "Physical Medicine and Rehabilitation",
    "Rheumatology",
    "Sports Medicine",
  ],
  children: [
    "Neonatology",
    "Pediatric Cardiology",
    "Pediatric Critical Care",
    "Pediatric Emergency Medicine",
    "Pediatric Endocrinology",
    "Pediatric Gastroenterology",
    "Pediatric Hematology-Oncology",
    "Pediatric Infectious Disease",
    "Pediatric Nephrology",
    "Pediatric Neurology",
    "Pediatric Pulmonology",
    "Pediatric Surgery",
    "Pediatrics",
  ],
  surgery: [
    "Andrology",
    "Cardiac Surgery",
    "Cardiothoracic and Vascular Surgery",
    "Cardiothoracic Surgery",
    "Colon and Rectal Surgery",
    "Endocrine Surgery",
    "Gastrointestinal Surgery",
    "General Surgery",
    "Hepatobiliary and Pancreatic Surgery",
    "Neurosurgery",
    "Plastic Surgery",
    "Sexual Medicine",
    "Surgical Oncology",
    "Thoracic Surgery",
    "Transplant Surgery",
    "Trauma Surgery",
    "Urology",
    "Vascular Surgery",
  ],
  psychiatry: [
    "Addiction Medicine",
    "Child and Adolescent Psychiatry",
    "Geriatric Psychiatry",
    "Neuropsychiatry",
    "Psychiatry",
  ],
};

const FIVE_SYSTEMS = ["general", "cvs", "resp", "abd", "cns"] as const;

const EXAM_CARDS: Record<SpecialityPage, readonly string[]> = {
  general: FIVE_SYSTEMS,
  gynae: ["general", "abd"],
  skin: ["skin", "general"],
  ent: ["ent", "general"],
  bones: ["joints", "general", "cns"],
  children: FIVE_SYSTEMS,
  surgery: FIVE_SYSTEMS,
  psychiatry: ["cns", "general"],
};

/** Doctors of one organ: the same cards as their page, with their own first. */
const OWN_CARD_FIRST: Readonly<Record<string, readonly string[]>> = {
  cvs: [
    "Cardiology",
    "Interventional Cardiology",
    "Pediatric Cardiology",
    "Cardiac Surgery",
    "Cardiothoracic and Vascular Surgery",
    "Cardiothoracic Surgery",
    "Vascular Surgery",
  ],
  resp: [
    "Pulmonology",
    "Tuberculosis and Respiratory Medicine",
    "Pediatric Pulmonology",
    "Thoracic Surgery",
  ],
  abd: [
    "Gastroenterology",
    "Transplant Hepatology",
    "Pediatric Gastroenterology",
    "Colon and Rectal Surgery",
    "Gastrointestinal Surgery",
    "General Surgery",
    "Hepatobiliary and Pancreatic Surgery",
    "Urology",
  ],
  cns: [
    "Neurology",
    "Neuromuscular Medicine",
    "Vascular Neurology",
    "Pediatric Neurology",
    "Neurosurgery",
  ],
};

/** Joint disease shows in the skin and the organs too. */
const RHEUMATOLOGY_CARDS = ["joints", "skin", ...FIVE_SYSTEMS];

const has = (names: readonly string[], speciality: string): boolean =>
  names.some((name) => name.toLowerCase() === speciality);

const plain = (speciality: string | null | undefined): string =>
  speciality?.trim().toLowerCase() ?? "";

export function specialityPage(speciality: string | null | undefined): SpecialityPage {
  const name = plain(speciality);
  const page = (Object.keys(SPECIALITIES) as (keyof typeof SPECIALITIES)[]).find((key) =>
    has(SPECIALITIES[key], name),
  );
  return page ?? "general";
}

/** The exam cards a doctor of this speciality starts with, in order. */
export function startingExamCards(speciality: string | null | undefined): string[] {
  const name = plain(speciality);
  if (name === "rheumatology") return [...RHEUMATOLOGY_CARDS];
  const cards = EXAM_CARDS[specialityPage(speciality)];
  const own = Object.keys(OWN_CARD_FIRST).find((card) => has(OWN_CARD_FIRST[card]!, name));
  return own ? [own, ...cards.filter((card) => card !== own)] : [...cards];
}
