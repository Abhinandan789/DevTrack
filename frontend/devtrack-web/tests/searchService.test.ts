import { describe, expect, it } from "vitest";

import { buildSavedSearchHref } from "@/services/searchService";

describe("buildSavedSearchHref", () => {
  it("omits query params for empty keyword with techOnly=true", () => {
    expect(buildSavedSearchHref({ keyword: "", techOnly: true })).toBe("/jobs");
  });

  it("includes keyword and omits default techOnly=true", () => {
    expect(buildSavedSearchHref({ keyword: "  react roles ", techOnly: true })).toBe(
      "/jobs?keyword=react+roles",
    );
  });

  it("preserves techOnly=false with keyword", () => {
    expect(buildSavedSearchHref({ keyword: "product", techOnly: false })).toBe(
      "/jobs?keyword=product&techOnly=false",
    );
  });

  it("preserves techOnly=false without keyword", () => {
    expect(buildSavedSearchHref({ keyword: "", techOnly: false })).toBe(
      "/jobs?techOnly=false",
    );
  });
});
