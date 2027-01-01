import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearProfile,
  fetchProfile,
  hasProfile,
  loadProfile,
  saveProfile,
  saveProfileToServer,
} from "@/services/profileService";

const API_BASE = "http://localhost:5165/api/v1";

describe("profileService", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = API_BASE;
    window.localStorage.clear();
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it("scopes cached profile per userId", () => {
    saveProfile(
      { name: "Ada", email: "ada@example.com", phone: "", resume: "", coverLetter: "" },
      "user-1",
    );
    saveProfile(
      { name: "Grace", email: "grace@example.com", phone: "", resume: "", coverLetter: "" },
      "user-2",
    );

    expect(loadProfile("user-1").name).toBe("Ada");
    expect(loadProfile("user-2").name).toBe("Grace");
    expect(loadProfile(null).name).toBe("");

    clearProfile("user-1");
    expect(loadProfile("user-1").name).toBe("");
    expect(loadProfile("user-2").name).toBe("Grace");
  });

  it("clears all scoped profile keys when userId is omitted", () => {
    saveProfile(
      { name: "Ada", email: "ada@example.com", phone: "", resume: "", coverLetter: "" },
      "user-1",
    );
    saveProfile(
      { name: "Grace", email: "grace@example.com", phone: "", resume: "", coverLetter: "" },
      "user-2",
    );

    clearProfile();
    expect(loadProfile("user-1").name).toBe("");
    expect(loadProfile("user-2").name).toBe("");
  });

  it("checks hasProfile based on name and email", () => {
    expect(
      hasProfile({ name: "Ada", email: "ada@example.com", phone: "", resume: "", coverLetter: "" }),
    ).toBe(true);
    expect(
      hasProfile({ name: "Ada", email: "  ", phone: "", resume: "", coverLetter: "" }),
    ).toBe(false);
  });

  it("fetches profile from API and syncs local cache", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            message: "ok",
            data: {
              name: "Ada Lovelace",
              email: "ada@example.com",
              phone: "555-0100",
              resume: "Backend engineer",
              coverLetter: "Hello team",
              resumeFileName: "ada.pdf",
            },
          }),
          { status: 200 },
        ),
      ),
    );

    const profile = await fetchProfile("user-1");
    expect(profile.name).toBe("Ada Lovelace");
    expect(profile.resumeFileName).toBe("ada.pdf");
    expect(loadProfile("user-1").name).toBe("Ada Lovelace");
  });

  it("persists profile to API via PUT /profile and updates cache", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            name: "Ada Lovelace",
            email: "ada@example.com",
            phone: "555-0100",
            resume: "Full stack",
            coverLetter: "Excited!",
            resumeFileName: "ada.pdf",
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const saved = await saveProfileToServer(
      {
        name: "Ada Lovelace",
        email: "ada@example.com",
        phone: "555-0100",
        resume: "Full stack",
        coverLetter: "Excited!",
      },
      "user-1",
    );

    expect(saved.resumeFileName).toBe("ada.pdf");
    expect(loadProfile("user-1").coverLetter).toBe("Excited!");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE}/profile`);
    expect(init.method).toBe("PUT");
    expect(init.credentials).toBe("include");
  });
});
