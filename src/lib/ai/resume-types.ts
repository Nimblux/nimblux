export interface ResumeEducationEntry {
  id: string;
  institution: string;
  degree: string;
  period: string;
  grade: string;
  details: string;
}

export interface ResumeProjectEntry {
  id: string;
  title: string;
  techStack: string;
  period: string;
  link: string;
  bullets: string;
}

export interface ResumeExperienceEntry {
  id: string;
  role: string;
  organization: string;
  location: string;
  period: string;
  bullets: string;
}

export interface ResumeAchievementEntry {
  id: string;
  title: string;
  issuer: string;
  year: string;
  details: string;
}

export interface ResumeDraft {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  summary: string;
  skills: string;
  education: ResumeEducationEntry[];
  projects: ResumeProjectEntry[];
  experience: ResumeExperienceEntry[];
  achievements: ResumeAchievementEntry[];
}

export const EMPTY_RESUME_DRAFT: ResumeDraft = {
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  linkedin: "",
  github: "",
  portfolio: "",
  summary: "",
  skills: "",
  education: [
    {
      id: "edu-1",
      institution: "",
      degree: "",
      period: "",
      grade: "",
      details: "",
    },
  ],
  projects: [
    {
      id: "proj-1",
      title: "",
      techStack: "",
      period: "",
      link: "",
      bullets: "",
    },
  ],
  experience: [],
  achievements: [],
};

export function normalizeResumeDraftForRender(draft: ResumeDraft) {
  const clean = (v?: string) => (typeof v === "string" ? v.trim() : "");
  const splitBullets = (v?: string) =>
    clean(v)
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-•*]\s*/, "").trim())
      .filter(Boolean);

  const education = (draft.education || [])
    .map((e) => ({
      ...e,
      institution: clean(e.institution),
      degree: clean(e.degree),
      period: clean(e.period),
      grade: clean(e.grade),
      details: clean(e.details),
    }))
    .filter((e) => e.institution || e.degree || e.details);

  const projects = (draft.projects || [])
    .map((p) => ({
      ...p,
      title: clean(p.title),
      techStack: clean(p.techStack),
      period: clean(p.period),
      link: clean(p.link),
      bulletList: splitBullets(p.bullets),
    }))
    .filter((p) => p.title || p.bulletList.length > 0);

  const experience = (draft.experience || [])
    .map((x) => ({
      ...x,
      role: clean(x.role),
      organization: clean(x.organization),
      location: clean(x.location),
      period: clean(x.period),
      bulletList: splitBullets(x.bullets),
    }))
    .filter((x) => x.role || x.organization || x.bulletList.length > 0);

  const achievements = (draft.achievements || [])
    .map((a) => ({
      ...a,
      title: clean(a.title),
      issuer: clean(a.issuer),
      year: clean(a.year),
      details: clean(a.details),
    }))
    .filter((a) => a.title || a.details);

  const skillsList = clean(draft.skills)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const contactItems = [
    clean(draft.email),
    clean(draft.phone),
    clean(draft.location),
    clean(draft.linkedin),
    clean(draft.github),
    clean(draft.portfolio),
  ].filter(Boolean);

  return {
    fullName: clean(draft.fullName) || "Your Name",
    hasRealName: Boolean(clean(draft.fullName)),
    headline: clean(draft.headline),
    contactItems,
    summary: clean(draft.summary),
    skillsList,
    education,
    projects,
    experience,
    achievements,
  };
}
