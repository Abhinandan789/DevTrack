import { getUserIdFromToken } from "@/utils/auth";

export type JobSeekerProfile = {
  name: string;
  email: string;
  phone: string;
  resume: string;
  coverLetter: string;
  resumeFileName?: string;
};

const PROFILE_KEY_PREFIX = "devtrack-profile";

const emptyProfile: JobSeekerProfile = {
  name: "",
  email: "",
  phone: "",
  resume: "",
  coverLetter: "",
};

function getProfileKey(userId?: string | null): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  const resolvedUserId =
    userId ?? getUserIdFromToken(window.localStorage.getItem("token"));
  if (!resolvedUserId) {
    return null;
  }

  return `${PROFILE_KEY_PREFIX}:${resolvedUserId}`;
}

export function loadProfile(userId?: string | null): JobSeekerProfile {
  const key = getProfileKey(userId);
  if (!key) {
    return emptyProfile;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return emptyProfile;
    }

    const parsed = JSON.parse(raw) as Partial<JobSeekerProfile>;
    return { ...emptyProfile, ...parsed };
  } catch {
    return emptyProfile;
  }
}

export function saveProfile(profile: JobSeekerProfile, userId?: string | null) {
  const key = getProfileKey(userId);
  if (!key) {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(profile));
}

export function clearProfile(userId?: string | null) {
  const key = getProfileKey(userId);
  if (!key) {
    return;
  }

  window.localStorage.removeItem(key);
}

export function hasProfile(profile: JobSeekerProfile) {
  return Boolean(profile.name.trim() && profile.email.trim());
}
