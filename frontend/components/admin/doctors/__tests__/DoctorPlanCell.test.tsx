import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminDoctorListItem } from "@/lib/api";
import { DoctorPlanCell, freeMonthChoices } from "../DoctorPlanCell";

const changeDoctorPlan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/plan", () => ({ changeDoctorPlan }));

const doctor = {
  doctorId: "d1",
  email: "test@example.com",
  fullName: "Dr. Test",
  isStaff: false,
  plan: {
    plan: "creator",
    monthlyMinor: 349_900,
    socialOpen: true,
    next: null,
    freeUntil: null,
    canChange: true,
    paying: true,
  },
} as unknown as AdminDoctorListItem;

function show(row: AdminDoctorListItem) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <DoctorPlanCell token="t" doctor={row} />
    </QueryClientProvider>
  );
}

describe("DoctorPlanCell", () => {
  beforeEach(() => {
    changeDoctorPlan.mockReset();
  });

  it("sends only what the owner changed", async () => {
    changeDoctorPlan.mockResolvedValue(doctor.plan);
    show(doctor);
    fireEvent.click(screen.getByRole("button", { name: "Change plan for Dr. Test" }));
    const month = freeMonthChoices(new Date())[2];
    fireEvent.change(await screen.findByLabelText("Free until the end of"), { target: { value: month } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(changeDoctorPlan).toHaveBeenCalledWith("t", "d1", { freeUntil: month }));
  });

  it("moves a doctor to Clinic, and shows the server's message if it fails", async () => {
    changeDoctorPlan.mockRejectedValue(new Error("This is a staff login."));
    show(doctor);
    fireEvent.click(screen.getByRole("button", { name: "Change plan for Dr. Test" }));
    fireEvent.click(await screen.findByRole("radio", { name: /^clinic/i }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This is a staff login.");
    expect(changeDoctorPlan).toHaveBeenCalledWith("t", "d1", { plan: "clinic" });
  });

  it("marks a doctor on the free start as paying, and nothing else", async () => {
    changeDoctorPlan.mockResolvedValue(doctor.plan);
    show({ ...doctor, plan: { ...doctor.plan!, paying: false } });
    expect(screen.getByText("Free start")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Change plan for Dr. Test" }));
    fireEvent.click(await screen.findByRole("radio", { name: /^paying/i }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(changeDoctorPlan).toHaveBeenCalledWith("t", "d1", { paying: true }));
  });

  it("has no control for the owner's own account", () => {
    show({ ...doctor, plan: { ...doctor.plan!, owner: true } });
    expect(screen.getByText("Everything is open")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("has no control for a staff login", () => {
    show({ ...doctor, isStaff: true, plan: null });
    expect(screen.getByText("Staff login")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lists twelve months from the Indian date", () => {
    // 31 December 19:00 UTC is already January in India.
    const months = freeMonthChoices(new Date("2026-12-31T19:00:00.000Z"));
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2027-01-01");
    expect(months[11]).toBe("2027-12-01");
  });
});
