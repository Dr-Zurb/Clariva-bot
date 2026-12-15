/** One letterhead title: the clinic's name, or the doctor's when there is none. */
export function letterheadHeading(
  doctorName: string | null | undefined,
  clinicName: string | null | undefined
): string {
  const clinic = clinicName?.trim() || '';
  const doctor = doctorName?.trim() || '';
  return clinic || doctor;
}

const DOCTOR_TITLE = /^(?:dr|doctor|डॉ|डॉक्टर)[.\s]\s*/i;
/** "Dr. Sharma's Skin Clinic" is a place. "Dr Asha Sharma" is a person. */
const PLACE =
  /clinic|hospital|cent(?:re|er)\b|care\b|medical|nursing|\blabs?\b|diagnos|patholog|dental|\bskin\b|\beye\b|['’]s\b|&|क्लिनिक|क्लीनिक|अस्पताल|हॉस्पिटल|सेंटर|केंद्र/i;

const bareName = (name: string): string =>
  name.replace(DOCTOR_TITLE, '').replace(/[.\s]+/g, ' ').trim().toLowerCase();

/**
 * The doctor's name, printed under the clinic's. A prescription has to show who
 * wrote it. Null when the title already is a doctor's name, so that a clinic
 * called "Dr Asha Sharma" does not print two doctors.
 */
export function letterheadDoctorLine(
  doctorName: string | null | undefined,
  clinicName: string | null | undefined
): string | null {
  const clinic = clinicName?.trim() || '';
  const doctor = doctorName?.trim() || '';
  if (!clinic || !doctor || doctor === 'Doctor') return null;
  if (bareName(doctor) === bareName(clinic)) return null;
  if (DOCTOR_TITLE.test(clinic) && !PLACE.test(clinic)) return null;
  return doctor;
}
