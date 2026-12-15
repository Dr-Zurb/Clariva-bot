import { describe, expect, it } from "vitest";

import {
  deskLabLoopProgress,
  formatDeskLabLoopBadge,
  formatDeskLabOrderLabels,
  isScanOrder,
} from "@/lib/desk/lab-fulfillment";

describe("deskLabLoopProgress", () => {
  it("counts closed orders and completion", () => {
    expect(
      deskLabLoopProgress([
        { status: "uploaded" },
        { status: "pending" },
        { status: "not_done" },
      ])
    ).toEqual({ total: 3, closed: 2, complete: false });
    expect(
      deskLabLoopProgress([{ status: "uploaded" }, { status: "not_done" }])
    ).toEqual({ total: 2, closed: 2, complete: true });
  });
});

describe("isScanOrder", () => {
  it("goes by the kind for catalog orders", () => {
    expect(isScanOrder({ label: "2D Echo", kind: "imaging" })).toBe(true);
    expect(isScanOrder({ label: "My scan panel", kind: "panel" })).toBe(false);
    expect(isScanOrder({ label: "Ferritin", kind: "analyte" })).toBe(false);
  });

  it.each([
    "X-ray left foot",
    "Xray hand",
    "X ray both wrists",
    "USG whole abdomen",
    "Ultrasound neck",
    "CT",
    "CT angio legs",
    "HRCT thorax",
    "MRI ankle",
    "Anomaly scan",
    "NT scan",
    "Penile Doppler",
    "Echocardiography",
    "Mammography",
  ])("reads typed %s as a scan", (label) => {
    expect(isScanOrder({ label, kind: "custom" })).toBe(true);
  });

  it.each([
    "BT CT",
    "BT/CT",
    "Clotting time (CT)",
    "NT-proBNP",
    "Urine microscopy",
    "ICT",
    "Direct Coombs",
    "Blood group and Rh typing",
    "Echinococcus IgG",
  ])("reads typed %s as a lab test", (label) => {
    expect(isScanOrder({ label, kind: "custom" })).toBe(false);
  });
});

describe("formatDeskLabOrderLabels", () => {
  it("marks uploaded and not-done tests", () => {
    expect(
      formatDeskLabOrderLabels([
        { label: "CBC", status: "uploaded" },
        { label: "Urine", status: "pending" },
        { label: "KFT", status: "not_done" },
      ])
    ).toBe("CBC ✓ · Urine · KFT ✕");
  });
});

describe("formatDeskLabLoopBadge", () => {
  it("shows Done, a fraction, or days pending", () => {
    expect(
      formatDeskLabLoopBadge(
        [{ status: "uploaded" }, { status: "not_done" }],
        2,
        () => "2 days pending"
      )
    ).toBe("Done");
    expect(
      formatDeskLabLoopBadge(
        [{ status: "uploaded" }, { status: "pending" }],
        2,
        () => "2 days pending"
      )
    ).toBe("1/2");
    expect(
      formatDeskLabLoopBadge([{ status: "pending" }], 3, (days) => `${days} days pending`)
    ).toBe("3 days pending");
  });
});
