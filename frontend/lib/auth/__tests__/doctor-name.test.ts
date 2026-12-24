import { describe, expect, it } from "vitest";
import {
  formatDoctorDisplayName,
  stripDoctorPrefix,
} from "@/lib/auth/doctor-name";

describe("stripDoctorPrefix", () => {
  it("strips Dr. / Dr / dr variants", () => {
    expect(stripDoctorPrefix("Dr. Ada Sharma")).toBe("Ada Sharma");
    expect(stripDoctorPrefix("Dr Ada")).toBe("Ada");
    expect(stripDoctorPrefix("dr. Ada")).toBe("Ada");
  });

  it("leaves bare names alone", () => {
    expect(stripDoctorPrefix("Ada Sharma")).toBe("Ada Sharma");
  });

  it("keeps a name that starts with the letters Dr", () => {
    expect(stripDoctorPrefix("Dr")).toBe("Dr");
    expect(stripDoctorPrefix("Drishti Rao")).toBe("Drishti Rao");
    expect(stripDoctorPrefix("Dr. Drishti Rao")).toBe("Drishti Rao");
  });

  it("keeps a trailing space so a last name can be typed", () => {
    expect(stripDoctorPrefix("Ada ")).toBe("Ada ");
    expect(stripDoctorPrefix("Ada Sharma ")).toBe("Ada Sharma ");
  });

  it("drops leading spaces that are not part of a name", () => {
    expect(stripDoctorPrefix("  Ada")).toBe("Ada");
  });
});

describe("formatDoctorDisplayName", () => {
  it("prefixes bare names", () => {
    expect(formatDoctorDisplayName("Ada Sharma")).toBe("Dr. Ada Sharma");
    expect(formatDoctorDisplayName("Ada ")).toBe("Dr. Ada");
  });

  it("is idempotent for already-prefixed names", () => {
    expect(formatDoctorDisplayName("Dr. Ada")).toBe("Dr. Ada");
    expect(formatDoctorDisplayName("dr Ada")).toBe("Dr. Ada");
  });

  it("keeps a name that starts with the letters Dr", () => {
    expect(formatDoctorDisplayName("Drishti Rao")).toBe("Dr. Drishti Rao");
    expect(formatDoctorDisplayName("Dr. Drona Singh")).toBe("Dr. Drona Singh");
  });

  it("returns empty for blank", () => {
    expect(formatDoctorDisplayName("Dr")).toBe("");
    expect(formatDoctorDisplayName("   ")).toBe("");
    expect(formatDoctorDisplayName("Dr.")).toBe("");
  });
});
