import { describe, expect, it } from "vitest";

import { buildApplicationsCsv, escapeCsvCell } from "@/utils/csv";
import type { Application } from "@/services/applicationService";

describe("csv helpers", () => {
  it("escapes commas, quotes, and newlines per RFC 4180", () => {
    expect(escapeCsvCell("Acme")).toBe("Acme");
    expect(escapeCsvCell('Hello, "world"')).toBe('"Hello, ""world"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralizes spreadsheet formula prefixes", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-cmd")).toBe("'-cmd");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
  });

  it("serializes applications including Assessment status and platform", () => {
    const apps: Application[] = [
      {
        id: "1",
        jobId: "j1",
        company: "Stripe, Inc.",
        title: "Backend Engineer",
        location: "Remote",
        sourcePlatform: "Naukri",
        url: "https://stripe.com/jobs/1",
        status: 4,
        appliedAt: "2027-01-02T10:00:00Z",
        interviewDate: null,
        notes: 'OA "due soon"',
      },
    ];

    const csv = buildApplicationsCsv(apps);
    const lines = csv.split("\r\n");

    expect(lines[0]).toBe(
      "Company,Role,Platform,Location,Status,Applied Date,Interview Date,URL,Notes",
    );
    expect(lines[1]).toBe(
      '"Stripe, Inc.",Backend Engineer,Naukri,Remote,Assessment,2027-01-02,,https://stripe.com/jobs/1,"OA ""due soon"""',
    );
  });
});
