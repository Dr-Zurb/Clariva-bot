import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { OpdSlotRowActions } from "@/components/opd/OpdSlotRowActions";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

type Props = React.ComponentProps<typeof OpdSlotRowActions>;

function renderMenu(overrides: Partial<Props["entry"]> = {}) {
  const entry = {
    appointmentId: "appt-1",
    patientName: "Test Patient",
    slotStatus: "upcoming",
    appointmentStatus: "confirmed",
    patientCheckedInAt: null,
    ...overrides,
  } as Props["entry"];
  render(
    <OpdSlotRowActions
      entry={entry}
      token="token"
      sessionDate="2027-01-29"
      onMutationSuccess={vi.fn()}
      allSessionEntries={[entry]}
      overflowOpen
      onOverflowOpenChange={vi.fn()}
    />,
  );
}

const item = (name: string) => screen.queryByRole("menuitem", { name });

describe("OpdSlotRowActions — reschedule and cancel", () => {
  beforeEach(() => push.mockReset());

  it.each([
    ["upcoming", "Reschedule", "reschedule"],
    ["upcoming", "Cancel slot", "cancel"],
    ["running_late", "Reschedule", "reschedule"],
    ["running_late", "Cancel slot", "cancel"],
  ] as const)("on a %s row, %s opens the visit with that dialog", (slotStatus, name, action) => {
    renderMenu({ slotStatus });
    fireEvent.click(item(name)!);
    expect(push).toHaveBeenCalledWith(
      `/dashboard/appointments/appt-1?from=opd-today&date=2027-01-29&do=${action}`,
    );
  });

  it("Open stays a plain opening", () => {
    renderMenu();
    fireEvent.click(item("Open")!);
    expect(push).toHaveBeenCalledWith(
      "/dashboard/appointments/appt-1?from=opd-today&date=2027-01-29",
    );
  });

  it("offers a late patient no link that is never sent", () => {
    renderMenu({ slotStatus: "running_late" });
    expect(
      screen.getAllByRole("menuitem").map((el) => el.textContent?.trim()),
    ).toEqual([
      "Open",
      "Arrive",
      "Mark no-show",
      "Reschedule",
      "Approve overflow",
      "Cancel slot",
    ]);
  });

  it.each(["upcoming", "running_late"] as const)("hides both on a %s row once the patient has arrived", (slotStatus) => {
    renderMenu({ slotStatus, patientCheckedInAt: "2027-01-29T04:30:00.000Z" });
    expect(item("Open")).toBeInTheDocument();
    expect(item("Reschedule")).not.toBeInTheDocument();
    expect(item("Cancel slot")).not.toBeInTheDocument();
  });
});
