import { formatNumber } from "@/lib/format-date";

/**
 * The two plans on the public site. Home, /pricing and /clinics all read
 * these, so a price is written once here.
 *
 * Price sheet: docs/Reference/business/NOTE-2026-12-14-price-sheet.md
 * The invoice amounts are in backend/src/config/billing-levels.ts. Change both.
 */

export type PlanFeature = {
  text: string;
  /** Said in full on the page. Nothing here is sold as working before it is. */
  comingSoon?: boolean;
};

export type Plan = {
  id: "clinic" | "creator";
  name: string;
  audience: string;
  monthly: number;
  yearly: number;
  featuresTitle: string;
  features: readonly PlanFeature[];
};

/** Teleconsults a month inside the Clinic plan. */
export const CLINIC_TELECONSULTS = 20;
/** Creator has no count. Above this we call the doctor. */
export const CREATOR_FAIR_USE = 150;

export const WHATSAPP_MONTHLY_MESSAGES = 2000;
export const WHATSAPP_PACK_MESSAGES = 1000;
export const WHATSAPP_PACK_PRICE = 500;

/** Sign-up does not ask for a plan, so the Creator card must not promise one. */
export const STARTS_ON_CLINIC =
  "Every account starts on Clinic. You can move to Creator inside the app.";

export function yearlySaving(plan: Plan): number {
  return plan.monthly * 12 - plan.yearly;
}

const WHATSAPP_FEATURE: PlanFeature = {
  text: `Reminders and prescriptions on WhatsApp, ${formatNumber(WHATSAPP_MONTHLY_MESSAGES)} messages a month`,
  comingSoon: true,
};

export const CLINIC_PLAN: Plan = {
  id: "clinic",
  name: "Clinic",
  audience: "For doctors who are not on social media.",
  monthly: 1999,
  yearly: 17990,
  featuresTitle: "What you get",
  features: [
    { text: "In-clinic visits, unlimited" },
    {
      text: `${CLINIC_TELECONSULTS} teleconsults a month, by video, voice, or text`,
    },
    { text: "Your booking page, with walk-ins on the same list" },
    { text: "Front desk logins, free" },
    { text: "Patient charts, and prescriptions on your letterhead" },
    { text: "Your visits, no-shows, and revenue" },
    WHATSAPP_FEATURE,
  ],
};

export const CREATOR_PLAN: Plan = {
  id: "creator",
  name: "Creator",
  audience: "For doctors who are on social media.",
  monthly: 3499,
  yearly: 34990,
  featuresTitle: "Everything in Clinic, plus",
  features: [
    {
      text: `Teleconsults without a count. Fair use is about ${CREATOR_FAIR_USE} a month`,
    },
    { text: "A content board, with the script, caption, and clips on each post" },
    { text: "A week plan for what to make and when to post" },
    { text: "A login for your editor, with your notes on the cut" },
    { text: "Bookings counted on the post they came from" },
  ],
};
