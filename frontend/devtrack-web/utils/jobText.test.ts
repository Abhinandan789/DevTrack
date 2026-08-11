import { describe, expect, it } from "vitest";

import { cleanField, decodeHtmlEntities, fixMojibake, stripHtml } from "./jobText";

describe("fixMojibake", () => {
  it("reverses UTF-8-as-CP1252 mangled text", () => {
    expect(fixMojibake("Itâ€™s a great role")).toBe("It\u2019s a great role");
    expect(fixMojibake("Itâ€™s also in the processâ€¦")).toBe(
      "It\u2019s also in the process\u2026",
    );
    expect(fixMojibake("cafÃ© in Paris")).toBe("café in Paris");
    expect(fixMojibake("â€œwowâ€\u009D experiences")).toBe(
      "\u201Cwow\u201D experiences",
    );
  });

  it("reverses the Latin-1 variant (C1 control chars)", () => {
    expect(fixMojibake("It\u00E2\u0080\u0099s a great role")).toBe(
      "It\u2019s a great role",
    );
    expect(fixMojibake("the process\u00E2\u0080\u0094the joy")).toBe(
      "the process\u2014the joy",
    );
    expect(fixMojibake("\u00E2\u0080\u009Cwow\u00E2\u0080\u009D")).toBe(
      "\u201Cwow\u201D",
    );
  });

  it("leaves legitimate text untouched", () => {
    expect(fixMojibake("café au lait")).toBe("café au lait");
    expect(fixMojibake("Salary €60k")).toBe("Salary €60k");
    expect(fixMojibake("")).toBe("");
  });
});

describe("decodeHtmlEntities", () => {
  it("decodes named entities", () => {
    expect(decodeHtmlEntities("J&amp;D Quality Smash Repairs")).toBe(
      "J&D Quality Smash Repairs",
    );
    expect(decodeHtmlEntities("Tom &amp; Jerry's &quot;double&quot;")).toBe(
      "Tom & Jerry's \"double\"",
    );
  });

  it("decodes numeric entities", () => {
    expect(decodeHtmlEntities("&#8212;")).toBe("—");
    expect(decodeHtmlEntities("&#x2019;")).toBe("\u2019");
  });

  it("leaves unknown entities as-is", () => {
    expect(decodeHtmlEntities("&bogus;")).toBe("&bogus;");
  });
});

describe("stripHtml", () => {
  it("strips tags, decodes entities and collapses whitespace", () => {
    expect(
      stripHtml("<p>Hello <strong>world</strong> &amp; welcome</p>"),
    ).toBe("Hello world & welcome");
  });

  it("removes markdown markers and links", () => {
    expect(stripHtml("Please mention the word **PLEASEES**")).toBe(
      "Please mention the word PLEASEES",
    );
    expect(stripHtml("See [our site](https://example.com) today")).toBe(
      "See our site today",
    );
  });

  it("cleans mojibake inside HTML", () => {
    expect(stripHtml("<p>Itâ€™s a <b>great</b> opportunity</p>")).toBe(
      "It\u2019s a great opportunity",
    );
  });

  it("handles empty input", () => {
    expect(stripHtml("")).toBe("");
    expect(stripHtml(null)).toBe("");
    expect(stripHtml(undefined)).toBe("");
  });
});

describe("cleanField", () => {
  it("decodes entities and mojibake in short fields", () => {
    expect(cleanField("J&amp;D Quality Smash Repairs")).toBe(
      "J&D Quality Smash Repairs",
    );
    expect(cleanField("Acme Itâ€™s")).toBe("Acme It\u2019s");
  });

  it("trims and collapses whitespace", () => {
    expect(cleanField("  Remote \n  First  ")).toBe("Remote First");
    expect(cleanField("")).toBe("");
    expect(cleanField(null)).toBe("");
  });
});
