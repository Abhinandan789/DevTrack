import { afterEach, describe, expect, it, vi } from "vitest";

import {
  importEmailApplications,
  previewEmailImport,
  type EmailApplicationRow,
} from "@/services/applicationService";
import { apiClient } from "@/utils/apiClient";

describe("email import service", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uploads multiple .eml files as FormData to the preview endpoint", async () => {
    const postSpy = vi.spyOn(apiClient, "post").mockResolvedValue({
      success: true,
      message: "ok",
      data: {
        rows: [],
        totalFiles: 2,
        validNewRows: 2,
        updateRows: 0,
        conflictRows: 0,
        duplicateRows: 0,
        lowConfidenceRows: 0,
        invalidRows: 0,
      },
    });

    const files = [
      new File(["From: noreply@naukri.com\n\nHi"], "naukri.eml", {
        type: "message/rfc822",
      }),
      new File(["From: notifications@wellfound.com\n\nHi"], "wellfound.eml", {
        type: "message/rfc822",
      }),
    ];

    const result = await previewEmailImport(files);

    expect(result.totalFiles).toBe(2);
    expect(postSpy).toHaveBeenCalledTimes(1);
    const [endpoint, body] = postSpy.mock.calls[0];
    expect(endpoint).toBe("/applications/import/eml/preview");
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).getAll("files")).toHaveLength(2);
  });

  it("posts reviewed email rows to the confirm endpoint", async () => {
    const postSpy = vi.spyOn(apiClient, "post").mockResolvedValue({
      success: true,
      message: "ok",
      data: {
        importedCount: 1,
        updatedCount: 0,
        skippedDuplicateCount: 0,
        failedCount: 0,
        errors: [],
        importedApplications: [],
        updatedApplications: [],
      },
    });

    const rows: EmailApplicationRow[] = [
      {
        rowNumber: 1,
        fileName: "naukri.eml",
        sender: "noreply@naukri.com",
        subject: "Applied",
        company: "Swiggy",
        title: "Backend Engineer",
        location: "Bengaluru",
        sourcePlatform: "Naukri",
        url: "",
        status: 0,
        confidenceScore: 95,
        confidenceLevel: "High",
        matchedSignals: [],
        isDuplicate: false,
        action: "Create",
        isConflict: false,
        allowDowngrade: false,
      },
    ];

    const result = await importEmailApplications(rows);

    expect(result.importedCount).toBe(1);
    expect(postSpy).toHaveBeenCalledWith("/applications/import/eml", { rows });
  });
});
