import { apiClient, type ApiResponse } from "@/utils/apiClient";

export type JobSeekerProfile = {
  name: string;
  email: string;
  phone: string;
  resume: string;
  coverLetter: string;
  resumeFileName?: string;
};

type ProfileDetailsDto = {
  name: string;
  email: string;
  phone: string;
  resume: string;
  coverLetter: string;
  resumeFileName?: string | null;
  updatedAt?: string | null;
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
  if (typeof window === "undefined" || !userId) {
    return null;
  }

  return `${PROFILE_KEY_PREFIX}:${userId}`;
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
  if (typeof window === "undefined") {
    return;
  }

  const key = getProfileKey(userId);
  if (key) {
    window.localStorage.removeItem(key);
    return;
  }

  // Fallback when userId isn't available: clear all scoped profile caches.
  const keysToRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const candidate = window.localStorage.key(i);
    if (candidate && candidate.startsWith(`${PROFILE_KEY_PREFIX}:`)) {
      keysToRemove.push(candidate);
    }
  }
  keysToRemove.forEach((entry) => window.localStorage.removeItem(entry));
}

export async function fetchProfile(userId?: string | null): Promise<JobSeekerProfile> {
  const response = await apiClient.get<ApiResponse<ProfileDetailsDto>>("/profile");

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to load profile.");
  }

  const profile: JobSeekerProfile = {
    name: response.data.name ?? "",
    email: response.data.email ?? "",
    phone: response.data.phone ?? "",
    resume: response.data.resume ?? "",
    coverLetter: response.data.coverLetter ?? "",
    resumeFileName: response.data.resumeFileName ?? undefined,
  };

  saveProfile(profile, userId);
  return profile;
}

export async function saveProfileToServer(
  profile: JobSeekerProfile,
  userId?: string | null,
): Promise<JobSeekerProfile> {
  const response = await apiClient.put<ApiResponse<ProfileDetailsDto>>("/profile", {
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    resume: profile.resume,
    coverLetter: profile.coverLetter,
  });

  if (!response.success || !response.data) {
    throw new Error(response.message || "Unable to save profile.");
  }

  const saved: JobSeekerProfile = {
    name: response.data.name ?? "",
    email: response.data.email ?? "",
    phone: response.data.phone ?? "",
    resume: response.data.resume ?? "",
    coverLetter: response.data.coverLetter ?? "",
    resumeFileName: response.data.resumeFileName ?? profile.resumeFileName,
  };

  saveProfile(saved, userId);
  return saved;
}

export function hasProfile(profile: JobSeekerProfile) {
  return Boolean(profile.name.trim() && profile.email.trim());
}
