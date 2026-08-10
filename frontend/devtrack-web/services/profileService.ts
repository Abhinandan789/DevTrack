export type JobSeekerProfile = {
  name: string;
  email: string;
  phone: string;
  resume: string;
  coverLetter: string;
  resumeFileName?: string;
};

const PROFILE_KEY = "devtrack-profile";

const emptyProfile: JobSeekerProfile = {
  name: "",
  email: "",
  phone: "",
  resume: "",
  coverLetter: "",
};

export function loadProfile(): JobSeekerProfile {
  if (typeof window === "undefined") {
    return emptyProfile;
  }

  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      return emptyProfile;
    }

    const parsed = JSON.parse(raw) as Partial<JobSeekerProfile>;
    return { ...emptyProfile, ...parsed };
  } catch {
    return emptyProfile;
  }
}

export function saveProfile(profile: JobSeekerProfile) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function hasProfile(profile: JobSeekerProfile) {
  return Boolean(profile.name.trim() && profile.email.trim());
}
