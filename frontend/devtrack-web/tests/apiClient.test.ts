import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient, ApiError, type ApiResponse } from "@/utils/apiClient";

const API_BASE = "http://localhost:5165/api/v1";

describe("apiClient", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = API_BASE;
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it("sends credentials: include and omits Content-Type on GET requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, message: "ok", data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await apiClient.get<ApiResponse<unknown[]>>("/applications");

    expect(res.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE}/applications`);
    expect(init.credentials).toBe("include");
    const headers = init.headers as Headers;
    expect(headers.has("Content-Type")).toBe(false);
    expect(headers.has("Authorization")).toBe(false);
  });

  it("sets Content-Type: application/json and serializes body for JSON requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, message: "ok", data: null }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apiClient.post("/auth/logout", { confirm: true });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ confirm: true }));
    expect(init.credentials).toBe("include");
  });

  it("does not force Content-Type when sending FormData", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, message: "ok", data: null }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const form = new FormData();
    form.append("file", new Blob(["hello"], { type: "text/plain" }), "cv.txt");

    await apiClient.put("/profile/resume", form);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.has("Content-Type")).toBe(false);
    expect(init.body).toBe(form);
    expect(init.credentials).toBe("include");
  });

  it("throws server error message for non-401 error responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: false, message: "Bad input" }), {
          status: 400,
        }),
      ),
    );

    await expect(apiClient.get("/applications")).rejects.toThrow("Bad input");
  });

  it("throws session expired error on 401 responses for JSON and blob requests", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: false, message: "Unauthorized" }), {
          status: 401,
        }),
      ),
    );

    await expect(apiClient.get("/applications")).rejects.toThrow(
      "Your session expired. Please log in again.",
    );
    await expect(apiClient.getBlob("/profile/resume")).rejects.toThrow(
      "Your session expired. Please log in again.",
    );
  });

  it("preserves server message on 401 when skipAuthRedirect is true", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ success: false, message: "Invalid credentials." }),
          { status: 401 },
        ),
      ),
    );

    await expect(
      apiClient.post("/auth/login", { email: "a@b.com", password: "wrong" }, { skipAuthRedirect: true }),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof ApiError &&
        error.status === 401 &&
        error.message === "Invalid credentials."
      );
    });
  });

  it("returns a Blob from getBlob on success", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("resume-bytes", {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const blob = await apiClient.getBlob("/profile/resume");
    // Use cross-realm check: Node's Response.blob() and jsdom's global Blob can be different constructors.
    expect(Object.prototype.toString.call(blob)).toBe("[object Blob]");
    expect(blob.size).toBe("resume-bytes".length);
    expect(blob.type).toBe("text/plain");
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe("include");
  });
});
