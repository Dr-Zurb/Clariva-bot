import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HaloSenseProfile } from "@/components/liora/HaloSenseProfile";
import { addHaloSenseNote, getHaloSenseProfile, listHaloSenseNotes } from "@/lib/liora/api";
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
  HALO_SENSE_NOTE_LIMIT: 160,
  HALO_SENSE_NOTE_COUNT: 20,
  listHaloSenseNotes: vi.fn(async () => ({ data: { notes: [] as { id: string; text: string; updatedAt: string }[] } })),
  addHaloSenseNote: vi.fn(async (_token: string, text: string) => ({
    data: { note: { id: "note-1", text, updatedAt: "2026-11-25T00:00:00.000Z" } },
  })),
  editHaloSenseNote: vi.fn(async (_token: string, id: string, text: string) => ({
    data: { note: { id, text, updatedAt: "2026-11-25T00:00:00.000Z" } },
  })),
  deleteHaloSenseNote: vi.fn(async () => ({ data: { deleted: true as const } })),
  clearHaloSenseNotes: vi.fn(async () => ({ data: { cleared: true as const } })),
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

  it("adds, edits, deletes, and clears a note, and shows a refusal", async () => {
    render(<HaloSenseProfile token="token" active onBack={vi.fn()} onOpenPage={vi.fn()} />);
    expect(await screen.findByText("No notes yet.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Add a note"), { target: { value: "I post twice a week" } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    expect(await screen.findByRole("button", { name: "Delete I post twice a week" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit I post twice a week" }));
    fireEvent.change(screen.getByLabelText("Edit note"), { target: { value: "I post in Hindi" } });
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByRole("button", { name: "Delete I post in Hindi" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete I post in Hindi" }));
    expect(await screen.findByText("No notes yet.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Add a note"), { target: { value: "I post twice a week" } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    expect(await screen.findByRole("button", { name: "Clear notes" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear notes" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear notes" }));
    expect(await screen.findByText("Notes cleared.")).toBeInTheDocument();

    vi.mocked(addHaloSenseNote).mockRejectedValueOnce(new Error("That note names a person or a private detail. It was not saved."));
    fireEvent.change(screen.getByLabelText("Add a note"), { target: { value: "Meera likes short Reels" } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    expect(await screen.findByText("That note names a person or a private detail. It was not saved.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Meera likes short Reels" })).not.toBeInTheDocument();
  });

  it("shows a note that arrives after the profile", async () => {
    vi.mocked(getHaloSenseProfile).mockResolvedValueOnce({
      data: { specialty: "Dermatology", city: "Pune", languages: ["English"], claims: [] },
    });
    vi.mocked(listHaloSenseNotes).mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                data: {
                  notes: [{ id: "note-late", text: "I post twice a week", updatedAt: "2026-11-25T00:00:00.000Z" }],
                },
              }),
            30,
          );
        }),
    );

    render(<HaloSenseProfile token="token" active onBack={vi.fn()} onOpenPage={vi.fn()} />);
    expect(await screen.findByText("4 of 80")).toBeInTheDocument();
    expect(await screen.findByText("I post twice a week")).toBeInTheDocument();
    expect(screen.queryByText("No notes yet.")).not.toBeInTheDocument();

    vi.mocked(listHaloSenseNotes).mockImplementation(async () => ({ data: { notes: [] } }));
  });

  it("adds a note with Enter, and Escape cancels an edit without closing the field's line", async () => {
    vi.mocked(listHaloSenseNotes).mockResolvedValueOnce({
      data: { notes: [{ id: "note-1", text: "I post twice a week", updatedAt: "2026-11-25T00:00:00.000Z" }] },
    });
    render(<HaloSenseProfile token="token" active onBack={vi.fn()} onOpenPage={vi.fn()} />);

    const edit = await screen.findByRole("button", { name: "Edit I post twice a week" });
    expect(edit).toHaveTextContent("Edit");
    fireEvent.click(edit);
    const field = await screen.findByLabelText("Edit note");
    expect(field).toHaveFocus();
    fireEvent.keyDown(field, { key: "Escape" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit I post twice a week" })).toHaveFocus());
    expect(screen.queryByLabelText("Edit note")).not.toBeInTheDocument();

    const add = screen.getByLabelText("Add a note");
    fireEvent.change(add, { target: { value: "I film on Sundays" } });
    fireEvent.submit(add.closest("form") as HTMLFormElement);
    expect(await screen.findByRole("button", { name: "Delete I film on Sundays" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete I film on Sundays" })).toHaveTextContent("Delete");
  });

  it("shows loading, then a failure with a retry, and does not call an empty list a finished one", async () => {
    let fail = true;
    vi.mocked(listHaloSenseNotes).mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          setTimeout(() => {
            if (fail) {
              reject(new Error("Halo Sense could not load notes."));
              return;
            }
            resolve({
              data: { notes: [{ id: "note-2", text: "I film on Sundays", updatedAt: "2026-11-25T00:00:00.000Z" }] },
            });
          }, 20);
        }),
    );
    render(<HaloSenseProfile token="token" active onBack={vi.fn()} onOpenPage={vi.fn()} />);
    expect(screen.getByText("Loading notes.")).toBeInTheDocument();
    expect(screen.queryByText("No notes yet.")).not.toBeInTheDocument();

    expect(await screen.findByRole("alert")).toHaveTextContent("Halo Sense could not load notes.");
    expect(screen.queryByText("No notes yet.")).not.toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("I film on Sundays")).toBeInTheDocument();
    expect(screen.queryByText("No notes yet.")).not.toBeInTheDocument();

    vi.mocked(listHaloSenseNotes).mockImplementation(async () => ({ data: { notes: [] } }));
  });
});
