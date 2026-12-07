import { parseCsvList } from "./sanitize";
import { deriveFinancialDisplay, DerivedFinancialBadges } from "../compensation";
import { KNOWN_SKILLS } from "./resume";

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
  stipend?: string | null;
  salary?: string | null;
  registrationFee?: string | null;
  price?: string | null;
  currency?: string | null;
  minCompensation?: number | null;
  maxCompensation?: number | null;
  isPaid?: boolean | null;
  isExternal?: boolean | null;
  description?: string | null;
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

export interface MatcherConstraints {
  paidOnly?: boolean;
  remoteOnly?: boolean;
  category?: string | null;
  deadline?: "open" | "24h" | "7d" | "30d" | "all" | null;
}

export interface ExtractedResumeMatchSignals {
  skills: string[];
  educationLevel: string | null;
  graduationYear: string | null;
  prefersRemote: boolean;
}

export interface MatcherRelaxationSuggestion {
  key: "paidOnly" | "remoteOnly" | "category" | "deadline";
  label: string;
  projectedCount: number;
}

export interface MatcherRankedItem {
  opportunity: OpportunityMatchCandidate;
  match: ExplainableMatchResult;
  financial: DerivedFinancialBadges;
  evidence: {
    userSignals: string[];
    listingSignals: string[];
  };
  sparseNotice: string | null;
}

const MATCHER_EXTRA_SKILLS = [
  "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "Python", "Java", "C++", "C",
  "Go", "Rust", "SQL", "PostgreSQL", "MongoDB", "Redis", "Prisma", "Docker", "Kubernetes",
  "AWS", "GCP", "Azure", "Linux", "Git", "TensorFlow", "PyTorch", "Scikit-learn", "LLM",
  "NLP", "Tailwind CSS", "GraphQL", "REST API", "FastAPI", "Django", "Spring Boot", "Figma",
  "HTML", "CSS", "Express", "Pandas", "NumPy", "Machine Learning", "Deep Learning",
  "Data Science", "Computer Vision", "Generative AI", "RAG", "LangChain", "Android", "Kotlin",
  "Swift", "Flutter", "Solidity", "Web3", "UI/UX",
];

function escapeRegexToken(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function extractMatchSignalsFromResume(resumeText?: string | null): ExtractedResumeMatchSignals {
  const raw = typeof resumeText === "string" ? resumeText.trim() : "";
  if (!raw) {
    return { skills: [], educationLevel: null, graduationYear: null, prefersRemote: false };
  }

  const combinedSkills = Array.from(new Set([...KNOWN_SKILLS, ...MATCHER_EXTRA_SKILLS]));
  const lower = raw.toLowerCase();
  const skills = combinedSkills.filter((skill) => {
    const escaped = escapeRegexToken(skill.toLowerCase());
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lower);
  });

  let educationLevel: string | null = null;
  if (/\b(ph\.?d|doctorate|doctoral)\b/i.test(raw)) {
    educationLevel = "PHD";
  } else if (/\b(m\.?tech|m\.?sc|master'?s|mba|postgraduate|pg)\b/i.test(raw)) {
    educationLevel = "PG";
  } else if (/\b(b\.?tech|b\.?e\.?|b\.?sc|bca|bachelor'?s|undergraduate|ug)\b/i.test(raw)) {
    educationLevel = "UG";
  } else if (/\b(high school|class 12|higher secondary)\b/i.test(raw)) {
    educationLevel = "HIGH_SCHOOL";
  }

  const gradYearMatch = raw.match(/(?:graduat(?:ion|ing)|class of|expected|batch(?:\s+of)?)\D{0,16}(20[2-3]\d)/i)
    || raw.match(/20[2-3]\d\b/);
  const graduationYear = gradYearMatch ? (gradYearMatch[1] || gradYearMatch[0]) : null;
  const prefersRemote = /\bremote\b/i.test(raw);

  return {
    skills,
    educationLevel,
    graduationYear,
    prefersRemote,
  };
}

function normalizeMatcherCategory(raw?: string | null): string {
  const val = (raw || "").trim().toLowerCase();
  if (!val || val === "all") return "all";
  return val.replace(/s$/, "");
}

function matchesMatcherConstraints(
  opp: OpportunityMatchCandidate,
  constraints: MatcherConstraints,
  now: Date
): boolean {
  const fin = deriveFinancialDisplay({
    ...opp,
    compensationType: opp.compensationType,
    feeType: opp.feeType,
  });

  const targetCat = normalizeMatcherCategory(constraints.category);
  if (targetCat !== "all" && normalizeMatcherCategory(opp.category) !== targetCat) {
    return false;
  }

  if (constraints.remoteOnly && opp.mode.toUpperCase() !== "REMOTE") {
    return false;
  }

  // Strictly enforce verified compensation semantics: NOT_DISCLOSED and UNPAID never qualify as Paid
  if (constraints.paidOnly && fin.compensationType !== "PAID") {
    return false;
  }

  const deadlineMode = constraints.deadline || "open";
  const dl = new Date(opp.deadline);
  if (Number.isNaN(dl.getTime())) return false;
  const nowMs = now.getTime();
  const dlMs = dl.getTime();

  if (deadlineMode === "open" && dlMs < nowMs) return false;
  if (deadlineMode === "24h" && (dlMs < nowMs || dlMs > nowMs + 24 * 60 * 60 * 1000)) return false;
  if (deadlineMode === "7d" && (dlMs < nowMs || dlMs > nowMs + 7 * 24 * 60 * 60 * 1000)) return false;
  if (deadlineMode === "30d" && (dlMs < nowMs || dlMs > nowMs + 30 * 24 * 60 * 60 * 1000)) return false;

  return true;
}

export function filterAndRankOpportunitiesForMatcher(options: {
  profile: StudentMatchProfile;
  resumeText?: string | null;
  constraints?: MatcherConstraints;
  candidates: OpportunityMatchCandidate[];
  now?: Date;
}) {
  const now = options.now ?? new Date();
  const constraints: MatcherConstraints = {
    paidOnly: Boolean(options.constraints?.paidOnly),
    remoteOnly: Boolean(options.constraints?.remoteOnly),
    category: options.constraints?.category || "all",
    deadline: options.constraints?.deadline || "open",
  };

  const extractedSignals = extractMatchSignalsFromResume(options.resumeText);
  const manualSkills = parseCsvList(options.profile.skills);
  const mergedSkills = Array.from(new Set([...manualSkills, ...extractedSignals.skills]));

  const effectiveProfile: StudentMatchProfile = {
    ...options.profile,
    skills: mergedSkills.length > 0 ? mergedSkills.join(", ") : options.profile.skills || null,
    educationLevel: options.profile.educationLevel || extractedSignals.educationLevel || "UG",
    graduationYear: options.profile.graduationYear || extractedSignals.graduationYear || null,
    preferredModes:
      constraints.remoteOnly
        ? "REMOTE"
        : options.profile.preferredModes || (extractedSignals.prefersRemote ? "REMOTE,HYBRID" : "REMOTE,HYBRID"),
    preferredCategories:
      constraints.category && constraints.category !== "all"
        ? constraints.category
        : options.profile.preferredCategories || null,
  };

  const filteredCandidates = options.candidates.filter((opp) =>
    matchesMatcherConstraints(opp, constraints, now)
  );

  const ranked: MatcherRankedItem[] = filteredCandidates
    .map((opp) => {
      const fin = deriveFinancialDisplay({
        ...opp,
        compensationType: opp.compensationType,
        feeType: opp.feeType,
      });
      const normalizedOpp: OpportunityMatchCandidate = {
        ...opp,
        compensationType: fin.compensationType,
        feeType: fin.feeType,
      };
      const match = scoreOpportunityMatch(effectiveProfile, normalizedOpp, now);

      const userSignals: string[] = [];
      if (mergedSkills.length > 0) userSignals.push(`Skills provided: ${mergedSkills.slice(0, 6).join(", ")}`);
      if (effectiveProfile.educationLevel) userSignals.push(`Academic level: ${effectiveProfile.educationLevel}`);
      if (constraints.remoteOnly) userSignals.push("Constraint: Remote only");
      if (constraints.paidOnly) userSignals.push("Constraint: Paid only");

      const listingSignals: string[] = [
        `Mode: ${opp.mode}`,
        `Category: ${opp.category}`,
        `Compensation: ${fin.compensationLabel}`,
        `Fee: ${fin.feeLabel}`,
      ];
      if (opp.skills?.trim()) {
        listingSignals.push(`Listed skills: ${opp.skills.trim()}`);
      }

      const sparseReasons: string[] = [];
      if (!opp.skills?.trim() && !opp.preferredSkills?.trim()) {
        sparseReasons.push("no structured required-skills list published");
      }
      if (fin.compensationType === "NOT_DISCLOSED") {
        sparseReasons.push("compensation not disclosed");
      }
      if (!opp.eligibility?.trim()) {
        sparseReasons.push("eligibility criteria limited");
      }
      const sparseNotice =
        sparseReasons.length > 0
          ? `Limited listing evidence: ${sparseReasons.join("; ")}. Verify full details on the listing page.`
          : null;

      return {
        opportunity: normalizedOpp,
        match,
        financial: fin,
        evidence: { userSignals, listingSignals },
        sparseNotice,
      };
    })
    .sort((a, b) => {
      if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
      return b.match.score - a.match.score;
    });

  const eligibleMatches = ranked.filter((r) => r.match.eligible);
  const relaxationSuggestions: MatcherRelaxationSuggestion[] = [];

  if (eligibleMatches.length === 0) {
    if (constraints.paidOnly) {
      const relaxed = options.candidates.filter((c) =>
        matchesMatcherConstraints(c, { ...constraints, paidOnly: false }, now)
      );
      relaxationSuggestions.push({
        key: "paidOnly",
        label: "Include undisclosed or unpaid opportunities",
        projectedCount: relaxed.length,
      });
    }
    if (constraints.remoteOnly) {
      const relaxed = options.candidates.filter((c) =>
        matchesMatcherConstraints(c, { ...constraints, remoteOnly: false }, now)
      );
      relaxationSuggestions.push({
        key: "remoteOnly",
        label: "Allow Hybrid and On-site modes",
        projectedCount: relaxed.length,
      });
    }
    if (constraints.category && constraints.category !== "all") {
      const relaxed = options.candidates.filter((c) =>
        matchesMatcherConstraints(c, { ...constraints, category: "all" }, now)
      );
      relaxationSuggestions.push({
        key: "category",
        label: "Search across all categories",
        projectedCount: relaxed.length,
      });
    }
    if (constraints.deadline && constraints.deadline !== "open" && constraints.deadline !== "all") {
      const relaxed = options.candidates.filter((c) =>
        matchesMatcherConstraints(c, { ...constraints, deadline: "open" }, now)
      );
      relaxationSuggestions.push({
        key: "deadline",
        label: "Expand to all open deadlines",
        projectedCount: relaxed.length,
      });
    }
  }

  return {
    matches: ranked,
    eligibleCount: eligibleMatches.length,
    ineligibleCount: ranked.length - eligibleMatches.length,
    totalEvaluated: options.candidates.length,
    totalAfterConstraints: filteredCandidates.length,
    extractedSignals,
    activeConstraints: constraints,
    relaxationSuggestions,
  };
}
