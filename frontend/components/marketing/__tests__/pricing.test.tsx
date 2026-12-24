import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ClinicsPage from "@/app/clinics/page";
import PricingPage from "@/app/pricing/page";
import { TrustAndPrice } from "@/components/marketing/TrustAndPrice";
import {
  CLINIC_PLAN,
  CREATOR_PLAN,
  yearlySaving,
} from "@/components/marketing/plans";

vi.mock("next/navigation", () => ({
  usePathname: () => "/pricing",
  useRouter: () => ({ push: vi.fn() }),
}));

/** The sheet before Dec 2026: ₹999, ₹49 a teleconsult, ₹12,499 at most. */
const OLD_PRICES = /₹999|₹49\b|₹12,499|₹1,179|₹14,749/;

describe("public prices", () => {
  it("shows both plans on the pricing page, monthly and yearly", () => {
    const { container } = render(<PricingPage />);
    const text = container.textContent ?? "";
    for (const price of ["₹1,999", "₹17,990", "₹3,499", "₹34,990"]) {
      expect(text).toContain(price);
    }
    expect(text).toContain("exclude GST");
    expect(text).not.toMatch(OLD_PRICES);
  });

  it("works out the yearly saving from the prices", () => {
    expect(yearlySaving(CLINIC_PLAN)).toBe(5998);
    expect(yearlySaving(CREATOR_PLAN)).toBe(6998);
  });

  it("marks WhatsApp as coming soon wherever a plan lists it", () => {
    render(<PricingPage />);
    const line = screen.getByText(/on WhatsApp, 2,000 messages a month/);
    expect(within(line).getByText("Coming soon")).toBeInTheDocument();
  });

  it("leads with Creator on the home page and Clinic on the clinics page", () => {
    const home = render(<TrustAndPrice />);
    expect(home.container.textContent).toContain("Creator plan₹3,499");
    expect(home.container.textContent).toContain("₹1,999 a month");
    expect(home.container.textContent).not.toMatch(OLD_PRICES);
    home.unmount();

    const clinics = render(<ClinicsPage />);
    expect(clinics.container.textContent).toContain("₹1,999");
    expect(clinics.container.textContent).not.toContain("₹3,499");
    expect(clinics.container.textContent).not.toMatch(/emailed/i);
  });
});
