import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CompleteProfilePage from "../page";

const getUser = vi.fn();
const getSession = vi.fn();
const updateUser = vi.fn();
const signOut = vi.fn();
const patchDoctorSettings = vi.fn();
const agreeToTerms = vi.fn();
const push = vi.fn();
const replace = vi.fn();
const refresh = vi.fn();
const router = { push, replace, refresh };

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser, getSession, updateUser, signOut },
  }),
}));

vi.mock("@/lib/api", () => ({
  patchDoctorSettings: (...args: unknown[]) => patchDoctorSettings(...args),
}));

vi.mock("@/lib/api/agreements", () => ({
  agreeToTerms: (...args: unknown[]) => agreeToTerms(...args),
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

const finish = () =>
  fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));

function pickSpecialty(label: string) {
  const field = screen.getByLabelText(/^specialty$/i);
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: label } });
  fireEvent.click(screen.getByRole("option", { name: label }));
}

async function open(name: string | null = "Dr. Ada") {
  getUser.mockResolvedValue({
    data: {
      user: {
        email: "ada@example.com",
        user_metadata: name ? { full_name: name } : {},
      },
    },
  });
  render(<CompleteProfilePage />);
  return screen.findByLabelText(/full name/i);
}

describe("CompleteProfilePage", () => {
  beforeEach(() => {
    for (const mock of [
      getUser,
      getSession,
      updateUser,
      signOut,
      patchDoctorSettings,
      agreeToTerms,
      push,
      replace,
      refresh,
    ]) {
      mock.mockReset();
    }
    getSession.mockResolvedValue({ data: { session: { access_token: "tok" } } });
    updateUser.mockResolvedValue({ error: null });
    signOut.mockResolvedValue({ error: null });
    patchDoctorSettings.mockResolvedValue({});
    agreeToTerms.mockResolvedValue({});
  });

  it("prefills the bare name, and asks for no plan or price", async () => {
    expect(await open()).toHaveValue("Ada");
    expect(screen.getByText("Dr.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(document.body.textContent).not.toContain("₹");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("asks for each missing thing in turn, and saves nothing until then", async () => {
    const name = await open(null);
    const says = async (text: RegExp) => {
      finish();
      expect(await screen.findByRole("alert")).toHaveTextContent(text);
    };
    await says(/full name/i);
    fireEvent.change(name, { target: { value: "Ada" } });
    await says(/specialty/i);
    pickSpecialty("Dermatology");
    await says(/clinic name/i);
    fireEvent.change(screen.getByLabelText(/clinic name/i), {
      target: { value: "Ada Clinic" },
    });
    await says(/tick the box/i);
    expect(patchDoctorSettings).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });

  async function fillAndFinish() {
    await open();
    pickSpecialty("Dermatology");
    fireEvent.change(screen.getByLabelText(/clinic name/i), {
      target: { value: " Ada Clinic " },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    finish();
  }

  it("saves the clinic, the agreement, and the name, then opens Getting started", async () => {
    await fillAndFinish();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/dashboard/getting-started")
    );
    expect(patchDoctorSettings).toHaveBeenCalledWith("tok", {
      practice_name: "Ada Clinic",
      specialty: "Dermatology",
      social_enquiries: "not_yet",
    });
    expect(agreeToTerms).toHaveBeenCalledWith("tok");
    expect(updateUser).toHaveBeenCalledWith({
      data: {
        full_name: "Dr. Ada",
        profile_completed: true,
        plan_choice: "clinic",
      },
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("does not open the app when the clinic name could not be saved, and can retry", async () => {
    patchDoctorSettings.mockRejectedValueOnce(new Error("down"));
    await fillAndFinish();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not save/i);
    expect(updateUser).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    finish();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/dashboard/getting-started")
    );
  });

  it("still opens the app when only the agreement cannot be saved", async () => {
    agreeToTerms.mockRejectedValue(new Error("down"));
    await fillAndFinish();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/dashboard/getting-started")
    );
  });

  it("goes to sign-in when the session has ended", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    await fillAndFinish();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(patchDoctorSettings).not.toHaveBeenCalled();
  });

  it("fills the clinic name from the doctor's name when there is none", async () => {
    await open("Asha Rao");
    fireEvent.click(screen.getByRole("button", { name: /use my name/i }));
    expect(screen.getByLabelText(/clinic name/i)).toHaveValue("Dr. Asha Rao");
    expect(screen.queryByRole("button", { name: /use my name/i })).toBeNull();
  });

  it("shows which account is open, and lets the doctor use another", async () => {
    await open();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /use another account/i }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/signup"));
    expect(signOut).toHaveBeenCalled();
  });
});
