import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  downloadResume,
  getResumeInfo,
  MAX_RESUME_BYTES,
  uploadResume,
  validateResumeFile,
} from "@/services/resumeService";

const API_BASE = "http://localhost:5165/api/v1";

describe("resumeService", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = API_BASE;
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it("validates allowed extensions and file size", () => {
    expect(validateResumeFile(new File(["ok"], "cv.pdf", { type: "application/pdf" }))).toBeNull();
    expect(validateResumeFile(new File(["ok"], "cv.docx"))).toBeNull();
    expect(validateResumeFile(new File(["ok"], "cv.exe"))).toMatch(/PDF, DOC, DOCX or TXT/);

    const oversized = new File([new Uint8Array(MAX_RESUME_BYTES + 1)], "cv.pdf");
    expect(validateResumeFile(oversized)).toMatch(/5 MB or smaller/);
  });

  it("uploads resume through apiClient with credentials and FormData", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            resumeFileName: "cv.txt",
            resumeContentType: "text/plain",
            updatedAt: "2027-01-01T00:00:00Z",
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await uploadResume(new File(["hello"], "cv.txt", { type: "text/plain" }));

    expect(result.data?.resumeFileName).toBe("cv.txt");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE}/profile/resume`);
    expect(init.method).toBe("PUT");
    expect(init.credentials).toBe("include");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.headers as Headers).has("Content-Type")).toBe(false);
  });

  it("returns null from getResumeInfo on 404 and rethrows other errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: false, message: "No resume on file.", data: null }),
          { status: 404 },
        ),
      ),
    );
    await expect(getResumeInfo()).resolves.toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: false, message: "Server error", data: null }),
          { status: 500 },
        ),
      ),
    );
    await expect(getResumeInfo()).rejects.toThrow("Server error");
  });

  it("propagates 401 session expiration on downloadResume", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 401 })));

    await expect(downloadResume("cv.pdf")).rejects.toThrow(
      "Your session expired. Please log in again.",
    );
  });
});
