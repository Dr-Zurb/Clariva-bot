/**
 * Saves the second sign-up screen (`/complete-profile`), for doctors who came
 * with email or with Google. The form does not get here without the "I agree"
 * tick, so the agreement is saved here.
 */

import { patchDoctorSettings } from "@/lib/api";
import { agreeToTerms } from "@/lib/api/agreements";
import { formatDoctorDisplayName } from "@/lib/auth/doctor-name";
import { createClient } from "@/lib/supabase/client";

export type SignupProfile = {
  fullName: string;
  specialty: string;
  practiceName: string;
};

export type SignupProfileResult =
  | { ok: true }
  | { ok: false; message: string; signedOut?: true };

const NOT_SAVED = "Could not save your details. Please try again.";

export async function completeSignupProfile(
  input: SignupProfile
): Promise<SignupProfileResult> {
  try {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) {
      return {
        ok: false,
        message: "Your session expired. Please sign in again.",
        signedOut: true,
      };
    }

    // First, and it must work: the booking link is made from the clinic name
    // on the first save, and a later name does not change it.
    try {
      await patchDoctorSettings(token, {
        practice_name: input.practiceName.trim(),
        specialty: input.specialty.trim(),
        // Everyone starts on Clinic, so Instagram is not asked for.
        social_enquiries: "not_yet",
      });
    } catch {
      return { ok: false, message: NOT_SAVED };
    }

    try {
      await agreeToTerms(token);
    } catch {
      // Not saved, so the dashboard asks again.
    }

    // Last, because this opens the app.
    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: formatDoctorDisplayName(input.fullName),
        profile_completed: true,
        // Migration 310 moves finished doctors without this to Creator.
        plan_choice: "clinic",
      },
    });
    return error ? { ok: false, message: NOT_SAVED } : { ok: true };
  } catch {
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}
