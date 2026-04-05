type JwtPayload = {
  email?: string;
  name?: string;
  unique_name?: string;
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

export function getUserFromToken(token: string | null) {
  if (!token) {
    return null;
  }

  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) {
      return null;
    }

    const payload = JSON.parse(decodeBase64Url(payloadPart)) as JwtPayload;
    const email =
      payload.email ??
      payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"] ??
      "";
    const name =
      payload.name ??
      payload.unique_name ??
      payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ??
      email;

    const display = name || email;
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
      email,
      initials: initials || "D",
    } satisfies AuthUser;
  } catch {
    return null;
  }
}
