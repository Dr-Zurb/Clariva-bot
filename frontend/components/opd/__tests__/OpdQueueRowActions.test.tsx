import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { OpdQueueRowActions } from "@/components/opd/OpdQueueRowActions";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  patchQueueEntry: vi.fn(),
  checkIn: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  patchDoctorQueueEntry: mocks.patchQueueEntry,
  postAppointmentCheckIn: mocks.checkIn,
}));

type Props = React.ComponentProps<typeof OpdQueueRowActions>;

function renderMenu(overrides: Partial<Props["entry"]> = {}) {
  const onRowClick = vi.fn();
  const entry = {
    entryId: "entry-1",
    appointmentId: "appt-1",
    patientName: "Test Patient",
    queueStatus: "waiting",
    appointmentStatus: "confirmed",
    sessionDate: "2027-01-29",
    patientCheckedInAt: null,
    ...overrides,
  } as Props["entry"];
  render(
    <div onClick={onRowClick}>
      <OpdQueueRowActions
        entry={entry}
        token="token"
        onMutationSuccess={vi.fn()}
        overflowOpen
        onOverflowOpenChange={vi.fn()}
      />
    </div>,
  );
  return { onRowClick };
}

const item = (name: RegExp) => screen.queryByRole("menuitem", { name });

describe("OpdQueueRowActions — reschedule and cancel", () => {
  beforeEach(() => Object.values(mocks).forEach((fn) => fn.mockReset()));

  it.each([
    [/^Reschedule$/, "reschedule"],
    [/^Cancel appointment$/, "cancel"],
  ])("%s opens that dialog without calling or checking in the patient", (name, action) => {
    const { onRowClick } = renderMenu();
    fireEvent.click(item(name)!);
    expect(mocks.push).toHaveBeenCalledTimes(1);
    expect(mocks.push).toHaveBeenCalledWith(
      `/dashboard/appointments/appt-1?from=opd-today&date=2027-01-29&do=${action}`,
    );
    // A row click would mark the patient "called".
    expect(onRowClick).not.toHaveBeenCalled();
    expect(mocks.patchQueueEntry).not.toHaveBeenCalled();
    expect(mocks.checkIn).not.toHaveBeenCalled();
  });

  it.each([
    ["the patient has arrived", { patientCheckedInAt: "2027-01-29T04:30:00.000Z" }],
    ["the consultation is on", { queueStatus: "in_consultation" }],
    ["the visit is cancelled", { appointmentStatus: "cancelled", queueStatus: "skipped" }],
  ] as const)("hides both when %s", (_, overrides) => {
    renderMenu(overrides);
    expect(screen.getAllByRole("menuitem").length).toBeGreaterThan(0);
    expect(item(/^Reschedule$/)).not.toBeInTheDocument();
    expect(item(/^Cancel appointment$/)).not.toBeInTheDocument();
  });
});
