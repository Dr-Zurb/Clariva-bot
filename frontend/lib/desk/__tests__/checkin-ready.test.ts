import { describe, expect, it } from "vitest";
import {
  deskMissingCheckInFields,
  deskMissingFieldsLabel,
} from "@/lib/desk/checkin-ready";

const complete = {
  name: "Test Patient",
  age: 30,
  gender: "female",
  guardian_name: "Test Relative",
  phone: "9000000001",
};

describe("deskMissingCheckInFields", () => {
  it("is empty for a complete record", () => {
    expect(deskMissingCheckInFields(complete)).toEqual([]);
  });

  it("lists relative name and mobile for an imported record, top of form first", () => {
    expect(
      deskMissingCheckInFields({ ...complete, guardian_name: null, phone: "" })
    ).toEqual(["guardian", "mobile"]);
  });

  it("flags an infant recorded as 0 years with no DOB as missing age", () => {
    expect(deskMissingCheckInFields({ ...complete, age: 0 })).toEqual(["age"]);
    expect(
      deskMissingCheckInFields({ ...complete, age: 0, date_of_birth: "2026-06-01" })
    ).toEqual([]);
  });
});

describe("deskMissingFieldsLabel", () => {
  it("joins fields in plain words", () => {
    expect(deskMissingFieldsLabel(["mobile"])).toBe("mobile");
    expect(deskMissingFieldsLabel(["guardian", "mobile"])).toBe("relative name and mobile");
    expect(deskMissingFieldsLabel(["age", "guardian", "mobile"])).toBe(
      "age, relative name and mobile"
    );
  });
});
