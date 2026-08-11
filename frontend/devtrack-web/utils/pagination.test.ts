import { describe, expect, it } from "vitest";

import { clampPage, getPaginationItems } from "./pagination";

describe("getPaginationItems", () => {
  it("returns no items for a single page", () => {
    expect(getPaginationItems(1, 1)).toEqual([]);
  });

  it("lists every page when the range is small", () => {
    expect(getPaginationItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getPaginationItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("adds ellipses for large ranges", () => {
    expect(getPaginationItems(1, 20)).toEqual([1, 2, 3, "ellipsis", 20]);
    expect(getPaginationItems(10, 20)).toEqual([
      1,
      "ellipsis",
      8,
      9,
      10,
      11,
      12,
      "ellipsis",
      20,
    ]);
    expect(getPaginationItems(20, 20)).toEqual([
      1,
      "ellipsis",
      18,
      19,
      20,
    ]);
  });

  it("keeps the current page within bounds", () => {
    const items = getPaginationItems(0, 20);
    expect(items[0]).toBe(1);
    expect(items).toContain(2);
  });
});

describe("clampPage", () => {
  it("clamps into the valid range", () => {
    expect(clampPage(1, 10)).toBe(1);
    expect(clampPage(10, 10)).toBe(10);
    expect(clampPage(11, 10)).toBe(10);
    expect(clampPage(0, 10)).toBe(1);
    expect(clampPage(-3, 10)).toBe(1);
  });

  it("defaults garbage input to page one", () => {
    expect(clampPage(Number.NaN, 10)).toBe(1);
    expect(clampPage(Number.POSITIVE_INFINITY, 10)).toBe(1);
  });

  it("handles empty result sets", () => {
    expect(clampPage(2, 0)).toBe(1);
    expect(clampPage(2, 1)).toBe(1);
  });
});
