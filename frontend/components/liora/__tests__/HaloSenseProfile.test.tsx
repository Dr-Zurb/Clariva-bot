import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HaloSenseProfile } from "@/components/liora/HaloSenseProfile";
import { HALO_SENSE_NAME } from "@/lib/liora/name";

const profile = {
  specialty: "Dermatology",
  city: null as string | null,
  languages: [] as string[],
  claims: [] as string[],
};

vi.mock("@/lib/liora/api", () => ({
  getHaloSenseProfile: vi.fn(async () => ({ data: { ...profile, languages: [...profile.languages], claims: [...profile.claims] } })),
  patchHaloSenseProfile: vi.fn(async (_token: string, body: Partial<typeof profile>) => {
    if (body.city !== undefined) profile.city = body.city;
    if (body.languages) profile.languages = body.languages;
    if (body.claims) profile.claims = body.claims;
    return { data: { ...profile, languages: [...profile.languages], claims: [...profile.claims] } };
  }),
  clearHaloSenseProfile: vi.fn(async () => {
    profile.city = null;
    profile.languages = [];
    profile.claims = [];
    return { data: { ...profile } };
  }),
  HALO_SENSE_CITY_LIMIT: 80,
  HALO_SENSE_LANGUAGE_LIMIT: 40,
  HALO_SENSE_LANGUAGE_COUNT: 8,
  HALO_SENSE_CLAIM_LIMIT: 160,
  HALO_SENSE_CLAIM_COUNT: 12,
}));

describe("HaloSenseProfile", () => {
  it("shows specialty as read-only, saves a field, and clears the rest", async () => {
    const onOpenPage = vi.fn();
    render(<HaloSenseProfile token="token" active onBack={vi.fn()} onOpenPage={onOpenPage} />);

    expect(await screen.findByRole("heading", { name: `What ${HALO_SENSE_NAME} knows about you` })).toBeInTheDocument();
    expect(screen.getByText(`${HALO_SENSE_NAME} uses this only when a skill needs it. Chats are not saved.`)).toBeInTheDocument();
    expect(screen.getByText("Dermatology")).toBeInTheDocument();
    expect(screen.getByText("No city yet.")).toBeInTheDocument();
    expect(screen.getByText("0 of 80")).toBeInTheDocument();
    expect(screen.getByText("0 of 8. 0 of 40 on this line.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Practice setup → Practice info" }));
    expect(onOpenPage).toHaveBeenCalledWith("/dashboard/settings/practice-setup/practice-info");

    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Pune" } });
    fireEvent.click(screen.getByRole("button", { name: "Save city" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Add a language"), { target: { value: "Hindi" } });
    fireEvent.click(screen.getByRole("button", { name: "Add language" }));
    expect(await screen.findByRole("button", { name: "Remove Hindi" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Add a claim"), { target: { value: "No cure claims" } });
    fireEvent.click(screen.getByRole("button", { name: "Add claim" }));
    expect(await screen.findByRole("button", { name: "Remove No cure claims" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(await screen.findByText("Cleared.")).toBeInTheDocument();
    expect(screen.getByText("Dermatology")).toBeInTheDocument();
    expect(screen.getByText("No claims yet.")).toBeInTheDocument();
  });
});
