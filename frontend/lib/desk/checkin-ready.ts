import { isValidDeskDob } from "@/lib/desk/age";

/** Desk form fields that must be on file before a check-in, in form order. */
export type DeskRequiredField = "name" | "age" | "gender" | "guardian" | "mobile";

export type DeskCheckInRecord = {
  name?: string | null;
  age?: number | null;
  date_of_birth?: string | null;
  gender?: string | null;
  guardian_name?: string | null;
  phone?: string | null;
};

const LABELS: Record<DeskRequiredField, string> = {
  name: "name",
  age: "age",
  gender: "gender",
  guardian: "relative name",
  mobile: "mobile",
};

/** Where to put the cursor for each field (gender is a button group). */
export const DESK_REQUIRED_FIELD_FOCUS: Record<DeskRequiredField, string> = {
  name: "#desk-name",
  age: "#desk-age, #desk-dob",
  gender: '[role="radiogroup"][aria-label="Gender"] [role="radio"]',
  guardian: "#desk-guardian-name",
  mobile: "#desk-register-phone",
};

/**
 * Required desk fields missing on a record, top of the form first. Imported
 * records (e.g. a gov OPD list) can lack a mobile or relative name.
 */
export function deskMissingCheckInFields(row: DeskCheckInRecord): DeskRequiredField[] {
  const missing: DeskRequiredField[] = [];
  if (!(row.name ?? "").trim()) missing.push("name");
  const dob = row.date_of_birth?.slice(0, 10) ?? "";
  const hasAge = (dob && isValidDeskDob(dob)) || (row.age != null && row.age >= 1);
  if (!hasAge) missing.push("age");
  const g = row.gender ?? "";
  if (g !== "female" && g !== "male" && g !== "other") missing.push("gender");
  if (!(row.guardian_name ?? "").trim()) missing.push("guardian");
  if ((row.phone ?? "").replace(/\D/g, "").length === 0) missing.push("mobile");
  return missing;
}

/** "relative name and mobile" */
export function deskMissingFieldsLabel(fields: DeskRequiredField[]): string {
  const words = fields.map((f) => LABELS[f]);
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}
