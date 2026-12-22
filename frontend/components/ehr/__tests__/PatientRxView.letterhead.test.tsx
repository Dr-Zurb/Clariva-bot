import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PatientRxView, {
  type PatientRxViewModel,
} from "@/components/ehr/PatientRxView";

const viewModel = {
  doctorName: "Dr. Asha Sharma",
  clinicName: "City Clinic",
  medicines: [],
} as unknown as PatientRxViewModel;

describe("PatientRxView letterhead", () => {
  it("shows the doctor under the clinic", () => {
    render(<PatientRxView viewModel={viewModel} />);
    expect(
      screen.getByRole("heading", { name: "City Clinic" }).nextElementSibling,
    ).toHaveTextContent("Dr. Asha Sharma");
  });

  it("shows one name when the clinic is named after a doctor", () => {
    render(
      <PatientRxView viewModel={{ ...viewModel, clinicName: "Dr A. Sharma" }} />,
    );
    expect(screen.getByRole("heading", { name: "Dr A. Sharma" })).toBeInTheDocument();
    expect(screen.queryByText("Dr. Asha Sharma")).not.toBeInTheDocument();
  });
});

describe("PatientRxView medicines", () => {
  it("puts the form in front of the medicine name", () => {
    render(
      <PatientRxView
        viewModel={{
          ...viewModel,
          medicines: [
            {
              medicineName: "Telmisartan",
              form: "tablet",
              dosage: "40 mg",
              route: null,
              routeCode: "oral",
              frequency: null,
              frequencyCode: "OD",
              duration: null,
              durationValue: 30,
              durationUnit: "days",
              instructions: null,
            },
          ],
        }}
      />,
    );
    // The table and the narrow-screen card are both in the document.
    expect(screen.getAllByText("Tab Telmisartan").length).toBeGreaterThan(0);
  });
});
