import { describe, expect, it } from "vitest";

import {
  compareDateOnly,
  formatDateOnly,
  parseDateOnly,
  toDateOnlyInput,
  toIcsDateValue,
} from "@/utils/date";

describe("date-only utilities", () => {
  it("parses UTC midnight timestamps as the exact calendar date without shifting", () => {
    const parsed = parseDateOnly("2027-01-08T00:00:00Z");
    expect(parsed).not.toBeNull();
    expect(parsed?.getFullYear()).toBe(2027);
    expect(parsed?.getMonth()).toBe(0);
    expect(parsed?.getDate()).toBe(8);
  });

  it("handles plain YYYY-MM-DD strings and rejects invalid dates", () => {
    expect(toDateOnlyInput("2027-01-08")).toBe("2027-01-08");
    expect(toDateOnlyInput("2027-01-08T00:00:00Z")).toBe("2027-01-08");
    expect(toDateOnlyInput("2027-02-31")).toBe("");
    expect(toDateOnlyInput(null)).toBe("");
  });

  it("formats dates for display and RFC 5545 VALUE=DATE exports", () => {
    expect(formatDateOnly("2027-01-08T00:00:00Z")).toContain("Jan 8, 2027");
    expect(formatDateOnly("2027-01-08T00:00:00Z", { month: "short", day: "numeric" })).toBe("Jan 8");
    expect(toIcsDateValue("2027-01-08T00:00:00Z")).toBe("20270108");
    expect(toIcsDateValue(undefined)).toBeNull();
  });

  it("sorts date-only values chronologically with missing dates last", () => {
    const sorted = ["2027-01-12T00:00:00Z", null, "2027-01-04T00:00:00Z"].sort(compareDateOnly);
    expect(sorted).toEqual(["2027-01-04T00:00:00Z", "2027-01-12T00:00:00Z", null]);
  });
});
