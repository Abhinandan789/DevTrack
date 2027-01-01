import { describe, expect, it } from "vitest";

import {
  buildUserDisplay,
  getUserFromToken,
  getUserIdFromToken,
  isTokenExpired,
  sanitizeRedirectPath,
} from "@/utils/auth";

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");

  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.signature`;
}

describe("sanitizeRedirectPath", () => {
  it("allows valid relative app paths", () => {
    expect(sanitizeRedirectPath("/jobs")).toBe("/jobs");
    expect(sanitizeRedirectPath("/applications?status=1")).toBe("/applications?status=1");
  });

  it("rejects open redirect attempts and falls back to /dashboard", () => {
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeRedirectPath("")).toBe("/dashboard");
    expect(sanitizeRedirectPath(null)).toBe("/dashboard");
    expect(sanitizeRedirectPath(undefined, "/jobs")).toBe("/jobs");
  });
});

describe("buildUserDisplay", () => {
  it("derives two-letter initials from name", () => {
    expect(buildUserDisplay("Ada Lovelace", "ada@example.com")).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      initials: "AL",
    });
  });

  it("falls back to email when name is blank", () => {
    expect(buildUserDisplay("   ", "grace.hopper@example.com")).toEqual({
      name: "grace.hopper@example.com",
      email: "grace.hopper@example.com",
      initials: "GH",
    });
  });

  it("returns null when both name and email are blank", () => {
    expect(buildUserDisplay("", "  ")).toBeNull();
  });
});

describe("JWT helper functions", () => {
  it("extracts sub or nameidentifier claim", () => {
    const subToken = createFakeJwt({ sub: "user-123" });
    const msToken = createFakeJwt({
      "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier": "user-456",
    });

    expect(getUserIdFromToken(subToken)).toBe("user-123");
    expect(getUserIdFromToken(msToken)).toBe("user-456");
    expect(getUserIdFromToken("not-a-jwt")).toBeNull();
    expect(getUserIdFromToken(null)).toBeNull();
  });

  it("checks expiration accurately", () => {
    const future = Math.floor(Date.now() / 1000) + 300;
    const past = Math.floor(Date.now() / 1000) - 300;

    expect(isTokenExpired(createFakeJwt({ exp: future }))).toBe(false);
    expect(isTokenExpired(createFakeJwt({ exp: past }))).toBe(true);
    expect(isTokenExpired(createFakeJwt({ sub: "no-exp" }))).toBe(true);
    expect(isTokenExpired(null)).toBe(true);
  });

  it("returns null for expired tokens in getUserFromToken", () => {
    const expired = createFakeJwt({
      name: "Ada",
      email: "ada@example.com",
      exp: Math.floor(Date.now() / 1000) - 10,
    });

    expect(getUserFromToken(expired)).toBeNull();
  });

  it("parses valid user claims from token", () => {
    const valid = createFakeJwt({
      name: "Ada Lovelace",
      email: "ada@example.com",
      exp: Math.floor(Date.now() / 1000) + 300,
    });

    expect(getUserFromToken(valid)).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      initials: "AL",
    });
  });
});
