import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import BillingSettingsPage from "../page";
import type { DoctorPlan } from "@/lib/api/plan";
import type { DoctorBillingSnapshot } from "@/types/billing";

const getMyBilling = vi.fn();
vi.mock("@/lib/api", () => ({
  getMyBilling: (...args: unknown[]) => getMyBilling(...args),
}));
const fetchMyPlan = vi.fn();
const changeMyPlan = vi.fn();
vi.mock("@/lib/api/plan", () => ({
  fetchMyPlan: (...args: unknown[]) => fetchMyPlan(...args),
  changeMyPlan: (...args: unknown[]) => changeMyPlan(...args),
}));
const getHaloSenseStatus = vi.fn();
vi.mock("@/lib/liora/api", () => ({
  getHaloSenseStatus: (...args: unknown[]) => getHaloSenseStatus(...args),
}));
vi.mock("@/hooks/useSessionAccessToken", () => ({
  useSessionAccessToken: () => ({ token: "test-token", isLoading: false }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/settings/billing",
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

function snapshot(
  subscription: Partial<DoctorBillingSnapshot["subscription"]>,
  rest: Partial<DoctorBillingSnapshot> = {}
): DoctorBillingSnapshot {
  return {
    billingPeriod: "2026-12-01",
    subscription: {
      planKind: "clinic",
      status: "active",
      monthlyMinor: 199_900,
      includedConsults: 20,
      perConsultMinor: 0,
      baseWaivedUntil: null,
      levelsLockedUntil: null,
      baseWaivedThisPeriod: false,
      ...subscription,
    },
    billableCount: 7,
    notBilledCount: 0,
    consultsUntilCap: 0,
    capReached: false,
    capReachedCopy: null,
    bill: {
      baseMinor: 199_900,
      meteredMinor: 0,
      subtotalMinor: 199_900,
      cappedMinor: 199_900,
      gstMinor: 35_982,
      totalMinor: 235_882,
      inclusiveRupees: { base: 2359, perConsult: 0, cap: 2359, total: 2359 },
    },
    consults: [],
    invoices: [],
    ...rest,
  };
}

const CLINIC: DoctorPlan = {
  plan: "clinic",
  monthlyMinor: 199_900,
  socialOpen: false,
  next: null,
  freeUntil: null,
  canChange: true,
  paying: true,
};

function open() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BillingSettingsPage />
    </QueryClientProvider>
  );
}

function show(data: DoctorBillingSnapshot, plan: DoctorPlan = CLINIC) {
  getMyBilling.mockResolvedValue({ data });
  fetchMyPlan.mockResolvedValue(plan);
  return open();
}

describe("Billing settings", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the flat Clinic price and the count, with no charge per consult", async () => {
    const { container } = show(snapshot({}));
    expect(await screen.findByText("Clinic plan")).toBeInTheDocument();
    expect(container.textContent).toContain("₹1,999");
    expect(container.textContent).toContain("Your plan has 20 a month.");
    expect(container.textContent).not.toMatch(/maximum|each\./i);
  });

  it("shows a free doctor how many AxoAid questions are left in total", async () => {
    const status = { enabled: true, asksLeft: 100, asksLimit: 100, freeLeft: 243, freeLimit: 300 };
    getHaloSenseStatus.mockResolvedValue({ data: status });
    const { container } = show(snapshot({}), { ...CLINIC, paying: false });
    expect(await screen.findByText("of 300 free questions left")).toBeInTheDocument();
    expect(container.textContent).toContain("243");
    expect(container.textContent).toContain("up to 100 a day");
  });

  it("shows a paying doctor no AxoAid count", async () => {
    show(snapshot({}));
    await screen.findByText("Clinic plan");
    await screen.findByRole("button", { name: /Move to Creator/ });
    expect(getHaloSenseStatus).not.toHaveBeenCalled();
    expect(screen.queryByText("AxoAid")).not.toBeInTheDocument();
  });

  it("tells a Clinic doctor above 20 that nothing stops or costs more", async () => {
    show(snapshot({}, { billableCount: 24 }));
    expect(
      await screen.findByText(/Nothing stops, and there is no extra charge/)
    ).toBeInTheDocument();
  });

  it("shows Creator with fair use, the free months, and the held price", async () => {
    const { container } = show(
      snapshot({
        planKind: "creator",
        monthlyMinor: 349_900,
        includedConsults: 150,
        baseWaivedUntil: "2027-03-01",
        levelsLockedUntil: "2027-12-01",
        baseWaivedThisPeriod: true,
      })
    );
    expect(await screen.findByText("Creator plan")).toBeInTheDocument();
    expect(container.textContent).toContain("₹3,499");
    expect(container.textContent).toContain("Free until the end of March 2027");
    expect(container.textContent).toContain("Fair use is about 150 a month");
    expect(container.textContent).toContain("stays the same until December 2027");
  });

  it("still explains a row that carries a charge per consult", async () => {
    const { container } = show(
      snapshot({ planKind: "custom", perConsultMinor: 4_900 })
    );
    expect(await screen.findByText("Custom plan")).toBeInTheDocument();
    expect(container.textContent).toContain("then ₹49 each");
  });

  it("shows the error when billing cannot load", async () => {
    getMyBilling.mockRejectedValue(new Error("Could not load billing"));
    fetchMyPlan.mockResolvedValue(CLINIC);
    open();
    expect(await screen.findByText(/Could not load billing/)).toBeInTheDocument();
  });

  it("says the price before moving a Clinic doctor up, and moves only on yes", async () => {
    changeMyPlan.mockResolvedValue(CLINIC);
    show(snapshot({}));
    expect(await screen.findByText(/₹1,500 more a month/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Move to Creator" }));
    const ask = await screen.findByRole("alertdialog");
    expect(ask.textContent).toContain("₹3,499 a month before GST");
    expect(changeMyPlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Move to Creator" }));
    await waitFor(() => expect(changeMyPlan).toHaveBeenCalledWith("test-token", "creator"));
  });

  it("lets a doctor take back a move to Clinic that has not started", async () => {
    changeMyPlan.mockResolvedValue(CLINIC);
    show(snapshot({ planKind: "creator", monthlyMinor: 349_900 }), {
      ...CLINIC,
      plan: "creator",
      monthlyMinor: 349_900,
      socialOpen: true,
      next: { plan: "clinic", from: "2027-01-01" },
    });
    expect(await screen.findByText(/You move to Clinic on 1 January 2027/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stay on Creator" }));
    await waitFor(() => expect(changeMyPlan).toHaveBeenCalledWith("test-token", "creator"));
  });

  it("sends a doctor on an agreed price to us instead of a button", async () => {
    show(snapshot({ planKind: "custom" }), { ...CLINIC, plan: "custom", canChange: false });
    expect(await screen.findByText(/Your price was agreed with us/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Move to/ })).toBeNull();
  });

  it("shows the owner no price, no count to stay under, and no plan button", async () => {
    const { container } = show(snapshot({ planKind: "creator", monthlyMinor: 349_900 }), {
      ...CLINIC,
      plan: "creator",
      socialOpen: true,
      canChange: false,
      owner: true,
    });
    expect(await screen.findByText(/Everything is open, AxoAid has no question limit/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/₹|Fair use|month-end|agreed with us/);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("still shows the bill when the plan cannot be read", async () => {
    getMyBilling.mockResolvedValue({ data: snapshot({}) });
    fetchMyPlan.mockRejectedValue(new Error("no"));
    open();
    expect(await screen.findByText("Clinic plan")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Move to/ })).toBeNull();
  });
});
