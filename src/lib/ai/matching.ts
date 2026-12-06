import { parseCsvList } from "./sanitize";

export interface StudentMatchProfile {
  educationLevel?: string | null; // HIGH_SCHOOL | UG | PG | PHD | WORKING_PRO
  graduationYear?: string | null;
  skills?: string | null;
  interests?: string | null;
  preferredModes?: string | null; // REMOTE,HYBRID,ONSITE
  preferredCategories?: string | null;
  preferredLocations?: string | null;
  location?: string | null;
  careerGoals?: string | null;
  // Intentionally ignores protected/bias-prone attributes (name, gender, college prestige, photo)
}

export interface OpportunityMatchCandidate {
  id: string;
  title: string;
  slug: string;
  category: string;
  opportunityType?: string | null;
  organization: string;
  mode: string;
  location: string;
  skills?: string | null;
  preferredSkills?: string | null;
  educationLevel?: string | null;
  graduationYear?: string | null;
  experienceLevel?: string | null;
  eligibility?: string | null;
  compensationType?: string | null;
  feeType?: string | null;
  deadline: Date | string;
  status: string;
  hasPrizePool?: boolean | null;
}

export interface CategoryWeightConfig {
  skills: number;
  interests: number;
  modeAndLocation: number;
  academicFit: number;
  freshnessAndAccess: number;
}

export const CATEGORY_WEIGHT_PROFILES: Record<string, CategoryWeightConfig> = {
  INTERNSHIP: { skills: 45, interests: 20, modeAndLocation: 15, academicFit: 15, freshnessAndAccess: 5 },
  JOB: { skills: 50, interests: 15, modeAndLocation: 15, academicFit: 15, freshnessAndAccess: 5 },
  HACKATHON: { skills: 30, interests: 35, modeAndLocation: 15, academicFit: 10, freshnessAndAccess: 10 },
  SCHOLARSHIP: { skills: 15, interests: 25, modeAndLocation: 10, academicFit: 40, freshnessAndAccess: 10 },
  FELLOWSHIP: { skills: 30, interests: 30, modeAndLocation: 10, academicFit: 25, freshnessAndAccess: 5 },
  WORKSHOP: { skills: 20, interests: 40, modeAndLocation: 20, academicFit: 10, freshnessAndAccess: 10 },
  DEFAULT: { skills: 35, interests: 25, modeAndLocation: 15, academicFit: 15, freshnessAndAccess: 10 },
};

export interface ExplainableMatchResult {
  opportunityId: string;
  eligible: boolean;
  failedGates: string[];
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  breakdown: {
    skillsScore: number;
    interestsScore: number;
    modeLocationScore: number;
    academicScore: number;
    accessScore: number;
  };
  reasons: string[];
}

function normalizeToken(val: string): string {
  return val.trim().toLowerCase().replace(/[^a-z0-9+.#]/g, "");
}

function parseYears(raw?: string | null): number[] {
  if (!raw) return [];
  const matches = raw.match(/\b20[2-3]\d\b/g);
  return matches ? Array.from(new Set(matches.map(Number))) : [];
}

function normalizeEducationLevel(raw?: string | null): string {
  if (!raw) return "ANY";
  const upper = raw.trim().toUpperCase();
  if (upper === "UG_PG" || upper === "UG/PG" || (upper.includes("UG") && upper.includes("PG"))) return "UG_PG";
  if (upper.includes("HIGH")) return "HIGH_SCHOOL";
  if (upper.includes("PHD") || upper.includes("DOCT")) return "PHD";
  if (upper.includes("PG") || upper.includes("MASTER") || upper.includes("M.TECH") || upper.includes("MBA")) return "PG";
  if (upper.includes("UG") || upper.includes("B.TECH") || upper.includes("B.E") || upper.includes("BACHELOR")) return "UG";
  if (upper.includes("WORKING") || upper.includes("GRAD") || upper.includes("PRO")) return "WORKING_PRO";
  return upper;
}

export function checkMandatoryEligibilityGates(
  profile: StudentMatchProfile,
  opp: OpportunityMatchCandidate,
  now: Date = new Date()
): string[] {
  const failedGates: string[] = [];

  // Gate 1: Approved and active status
  if (opp.status !== "APPROVED") {
    failedGates.push("Opportunity is not currently published/approved.");
  }

  // Gate 2: Deadline open
  const deadline = new Date(opp.deadline);
  if (Number.isNaN(deadline.getTime()) || deadline.getTime() < now.getTime()) {
    failedGates.push("Application deadline has passed.");
  }

  // Gate 3: Mandatory Education Level gate
  const requiredEdu = normalizeEducationLevel(opp.educationLevel);
  const studentEdu = normalizeEducationLevel(profile.educationLevel);
  if (requiredEdu && requiredEdu !== "ANY" && studentEdu !== "ANY") {
    const allowedMap: Record<string, string[]> = {
      HIGH_SCHOOL: ["HIGH_SCHOOL"],
      UG: ["UG"],
      PG: ["PG"],
      PHD: ["PHD"],
      WORKING_PRO: ["WORKING_PRO", "PG"],
      UG_PG: ["UG", "PG"],
    };
    const allowed = allowedMap[requiredEdu] || [requiredEdu];
    if (!allowed.includes(studentEdu)) {
      failedGates.push(`Requires education level ${requiredEdu} (profile is ${studentEdu}).`);
    }
  }

  // Gate 4: Explicit Graduation Year gate
  const oppYears = parseYears(opp.graduationYear);
  const studentYears = parseYears(profile.graduationYear);
  if (oppYears.length > 0 && studentYears.length > 0) {
    const overlap = studentYears.some((y) => oppYears.includes(y));
    if (!overlap) {
      failedGates.push(`Restricted to graduation cohort(s): ${oppYears.join(", ")}.`);
    }
  }

  // Gate 5: Explicit Senior / Mid-level experience gate vs student
  const exp = (opp.experienceLevel || "").toUpperCase();
  if (
    (exp.includes("SENIOR") || /\b[3-9]\+\s*YEARS\b/i.test(exp)) &&
    (studentEdu === "HIGH_SCHOOL" || studentEdu === "UG")
  ) {
    failedGates.push(`Requires ${opp.experienceLevel} experience level beyond entry-level student cohort.`);
  }

  // Gate 6: Textual "PhD only" / "Working professionals only" in eligibility text
  const eligText = (opp.eligibility || "").toLowerCase();
  if (/\bphd\s+only\b/.test(eligText) && studentEdu !== "ANY" && studentEdu !== "PHD") {
    failedGates.push("Eligibility explicitly restricted to PhD candidates.");
  }

  return failedGates;
}

export function scoreOpportunityMatch(
  profile: StudentMatchProfile,
  opp: OpportunityMatchCandidate,
  now: Date = new Date()
): ExplainableMatchResult {
  const failedGates = checkMandatoryEligibilityGates(profile, opp, now);
  const catKey = (opp.opportunityType || opp.category || "").toUpperCase().replace(/S$/, "");
  const weights = CATEGORY_WEIGHT_PROFILES[catKey] || CATEGORY_WEIGHT_PROFILES.DEFAULT;

  const studentSkills = parseCsvList(profile.skills);
  const studentInterests = parseCsvList(`${profile.interests || ""},${profile.careerGoals || ""},${profile.preferredCategories || ""}`)
    .map(normalizeToken)
    .filter(Boolean);
  const preferredModes = parseCsvList(profile.preferredModes).map((m) => m.toUpperCase());
  const preferredLocations = parseCsvList(`${profile.preferredLocations || ""},${profile.location || ""}`)
    .map((l) => l.toLowerCase());

  const requiredSkills = parseCsvList(opp.skills);
  const preferredOppSkills = parseCsvList(opp.preferredSkills);
  const allOppSkills = Array.from(new Set([...requiredSkills, ...preferredOppSkills]));

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  const canonicalize = (tok: string) => {
    const cleaned = normalizeToken(tok).replace(/\.js$/, "");
    if (cleaned === "postgresql" || cleaned === "postgres") return "sql_postgres";
    return cleaned;
  };

  const studentCanonicalSet = new Set(studentSkills.map(canonicalize).filter(Boolean));
  const studentRawSet = new Set(studentSkills.map(normalizeToken).filter(Boolean));

  for (const sk of allOppSkills) {
    const norm = normalizeToken(sk);
    const can = canonicalize(sk);
    if (!norm) continue;
    const matched =
      studentRawSet.has(norm) ||
      studentCanonicalSet.has(can) ||
      (can === "sql" && studentCanonicalSet.has("sql_postgres")) ||
      (can === "sql_postgres" && (studentRawSet.has("sql") || studentCanonicalSet.has("sql_postgres")));
    if (matched) matchedSkills.push(sk);
    else missingSkills.push(sk);
  }

  // 1. Skills score
  let skillsScore = 0;
  if (allOppSkills.length === 0) {
    skillsScore = Math.round(weights.skills * 0.65);
  } else {
    const ratio = matchedSkills.length / allOppSkills.length;
    skillsScore = Math.round(weights.skills * ratio);
  }

  // 2. Interests & Category fit score
  let interestsScore = 0;
  const oppText = `${opp.title} ${opp.category} ${opp.skills || ""} ${opp.eligibility || ""}`.toLowerCase();
  const oppCatLower = opp.category.toLowerCase();
  const catPrefMatch = parseCsvList(profile.preferredCategories).some(
    (c) => oppCatLower.includes(c.toLowerCase()) || c.toLowerCase().includes(oppCatLower.replace(/s$/, ""))
  );
  const interestHits = studentInterests.filter((tok) => tok.length >= 2 && oppText.includes(tok)).length;
  if (catPrefMatch) {
    interestsScore += Math.round(weights.interests * 0.55);
  }
  if (interestHits > 0) {
    interestsScore += Math.round(weights.interests * Math.min(1, 0.35 + interestHits * 0.25));
  } else if (studentInterests.length === 0) {
    interestsScore += Math.round(weights.interests * 0.45);
  }
  interestsScore = Math.min(weights.interests, interestsScore);

  // 3. Mode & Location alignment
  let modeLocationScore = 0;
  const oppMode = opp.mode.toUpperCase();
  if (preferredModes.length === 0 || preferredModes.includes(oppMode) || oppMode === "REMOTE") {
    modeLocationScore += Math.round(weights.modeAndLocation * 0.65);
  }
  const oppLoc = opp.location.toLowerCase();
  if (
    oppMode === "REMOTE" ||
    preferredLocations.length === 0 ||
    preferredLocations.some((l) => oppLoc.includes(l) || l.includes(oppLoc))
  ) {
    modeLocationScore += Math.round(weights.modeAndLocation * 0.35);
  }
  modeLocationScore = Math.min(weights.modeAndLocation, modeLocationScore);

  // 4. Academic alignment
  let academicScore = 0;
  const reqEdu = normalizeEducationLevel(opp.educationLevel);
  const stuEdu = normalizeEducationLevel(profile.educationLevel);
  if (failedGates.length === 0) {
    academicScore = reqEdu === stuEdu ? weights.academicFit : Math.round(weights.academicFit * 0.8);
  }

  // 5. Access & Compensation clarity bonus
  let accessScore = 0;
  if (opp.feeType === "FREE") accessScore += Math.round(weights.freshnessAndAccess * 0.5);
  if (opp.compensationType === "PAID" || opp.hasPrizePool) accessScore += Math.round(weights.freshnessAndAccess * 0.5);
  accessScore = Math.min(weights.freshnessAndAccess, accessScore);

  const rawTotal = skillsScore + interestsScore + modeLocationScore + academicScore + accessScore;
  const eligible = failedGates.length === 0;
  const finalScore = eligible ? Math.min(100, Math.max(0, rawTotal)) : 0;

  const reasons: string[] = [];
  if (!eligible) {
    reasons.push(...failedGates);
  } else {
    if (matchedSkills.length > 0) {
      reasons.push(`Matches ${matchedSkills.length}/${Math.max(1, allOppSkills.length)} listed skills (${matchedSkills.slice(0, 4).join(", ")})`);
    }
    if (catPrefMatch) {
      reasons.push(`Aligns with your target ${opp.category} track`);
    }
    if (oppMode === "REMOTE" || preferredModes.includes(oppMode)) {
      reasons.push(`Fits your ${oppMode.toLowerCase()} work preference`);
    }
    if (opp.compensationType === "PAID") {
      reasons.push("Paid compensation verified");
    } else if (opp.feeType === "FREE") {
      reasons.push("Free registration");
    }
  }

  return {
    opportunityId: opp.id,
    eligible,
    failedGates,
    score: finalScore,
    matchedSkills,
    missingSkills,
    breakdown: {
      skillsScore,
      interestsScore,
      modeLocationScore,
      academicScore,
      accessScore,
    },
    reasons,
  };
}

export function rankOpportunitiesForStudent(
  profile: StudentMatchProfile,
  candidates: OpportunityMatchCandidate[],
  now: Date = new Date()
) {
  return candidates
    .map((opp) => ({
      opportunity: opp,
      match: scoreOpportunityMatch(profile, opp, now),
    }))
    .sort((a, b) => {
      if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
      return b.match.score - a.match.score;
    });
}
