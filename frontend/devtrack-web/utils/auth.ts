type JwtPayload = {
  sub?: string;
  exp?: number;
  email?: string;
  name?: string;
  unique_name?: string;
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"?: string;
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"?: string;
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"?: string;
};

export type AuthUser = {
  name: string;
  email: string;
  initials: string;
};

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");

  return atob(padded);
}

function decodeJwtPayload(token: string | null): JwtPayload | null {
  if (!token) {
    return null;
  }

  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) {
      return null;
    }

    return JSON.parse(decodeBase64Url(payloadPart)) as JwtPayload;
  } catch {
    return null;
  }
}

export function buildUserDisplay(name: string, email: string): AuthUser | null {
  const display = name.trim() || email.trim();
  if (!display) {
    return null;
  }

  const initials = display
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return {
    name: display,
    email: email.trim(),
    initials: initials || "D",
  };
}

export function sanitizeRedirectPath(
  redirectTarget: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (
    redirectTarget &&
    redirectTarget.startsWith("/") &&
    !redirectTarget.startsWith("//") &&
    !redirectTarget.startsWith("/\\")
  ) {
    return redirectTarget;
  }

  return fallback;
}

export function getUserIdFromToken(token: string | null): string | null {
  const payload = decodeJwtPayload(token);
  if (!payload) {
    return null;
  }

  return (
    payload.sub ??
    payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"] ??
    null
  );
}

export function isTokenExpired(token: string | null): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) {
    return true;
  }

  if (typeof payload.exp !== "number") {
    return true;
  }

  return payload.exp * 1000 <= Date.now();
}

export function getUserFromToken(token: string | null) {
  const payload = decodeJwtPayload(token);
  if (!payload || (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now())) {
    return null;
  }

  const email =
    payload.email ??
    payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"] ??
    "";
  const name =
    payload.name ??
    payload.unique_name ??
    payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ??
    email;

  return buildUserDisplay(name, email);
}
