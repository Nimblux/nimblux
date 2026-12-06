import { describe, it, expect } from "vitest";
import {
  scoreOpportunityMatch,
  rankOpportunitiesForStudent,
  OpportunityMatchCandidate,
  StudentMatchProfile,
} from "../src/lib/ai/matching";

const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

function makeOpp(overrides: Partial<OpportunityMatchCandidate> = {}): OpportunityMatchCandidate {
  return {
    id: "opp_1",
    title: "Backend Engineering Intern",
    slug: "backend-engineering-intern",
    category: "internships",
    opportunityType: "INTERNSHIP",
    organization: "Acme Labs",
    mode: "REMOTE",
    location: "Remote",
    skills: "TypeScript, Node.js, PostgreSQL",
    preferredSkills: "Docker",
    educationLevel: "UG",
    graduationYear: "2026, 2027",
    experienceLevel: "FRESHER",
    eligibility: "Open to B.Tech / B.E CS & IT students",
    compensationType: "PAID",
    feeType: "FREE",
    deadline: futureDate,
    status: "APPROVED",
    ...overrides,
  };
}

function makeStudent(overrides: Partial<StudentMatchProfile> = {}): StudentMatchProfile {
  return {
    educationLevel: "UG",
    graduationYear: "2027",
    skills: "TypeScript, Node.js, PostgreSQL, React",
    interests: "Backend Engineering, Distributed Systems",
    preferredModes: "REMOTE, HYBRID",
    preferredCategories: "internships, hackathons",
    preferredLocations: "Bengaluru, Remote",
    ...overrides,
  };
}

describe("Explainable Opportunity Matching Engine — 55+ Labeled Test Cases", () => {
  // 1–12: Mandatory Deadline & Publication Status Gates
  const gateStatusCases: Array<[string, Partial<OpportunityMatchCandidate>, Partial<StudentMatchProfile>]> = [
    ["expired 2 days ago", { deadline: pastDate }, {}],
    ["expired 1ms ago", { deadline: new Date(Date.now() - 10) }, {}],
    ["invalid deadline date string", { deadline: "not-a-date" }, {}],
    ["pending moderation status", { status: "PENDING" }, {}],
    ["rejected status", { status: "REJECTED" }, {}],
    ["draft status", { status: "DRAFT" }, {}],
    ["PG only rejected for UG student", { educationLevel: "PG" }, { educationLevel: "UG" }],
    ["PhD only rejected for PG student", { educationLevel: "PHD" }, { educationLevel: "PG" }],
    ["UG only rejected for High School", { educationLevel: "UG" }, { educationLevel: "HIGH_SCHOOL" }],
    ["PhD only eligibility text gate for UG", { educationLevel: "ANY", eligibility: "Strictly PhD only candidates" }, { educationLevel: "UG" }],
    ["Grad year 2025 rejected for 2028 student", { graduationYear: "2025" }, { graduationYear: "2028" }],
    ["Senior 5+ years experience rejected for UG", { experienceLevel: "SENIOR (5+ YEARS)" }, { educationLevel: "UG" }],
  ];

  it.each(gateStatusCases)(
    "Eligibility Gate Reject (0 violations invariant): %s",
    (_label, oppOverrides, studentOverrides) => {
      const res = scoreOpportunityMatch(makeStudent(studentOverrides), makeOpp(oppOverrides));
      expect(res.eligible).toBe(false);
      expect(res.score).toBe(0);
      expect(res.failedGates.length).toBeGreaterThan(0);
    }
  );

  // 13–24: Valid Eligibility Gate Acceptance Cases
  const gatePassCases: Array<[string, Partial<OpportunityMatchCandidate>, Partial<StudentMatchProfile>]> = [
    ["exact UG match", { educationLevel: "UG" }, { educationLevel: "UG" }],
    ["ANY education accepts High School", { educationLevel: "ANY", graduationYear: null }, { educationLevel: "HIGH_SCHOOL" }],
    ["ANY education accepts PhD", { educationLevel: "ANY", graduationYear: null }, { educationLevel: "PHD" }],
    ["UG_PG accepts PG", { educationLevel: "UG_PG", graduationYear: null }, { educationLevel: "PG" }],
    ["UG_PG accepts UG", { educationLevel: "UG_PG", graduationYear: null }, { educationLevel: "UG" }],
    ["graduation year comma list matches second year", { graduationYear: "2025, 2027" }, { graduationYear: "2027" }],
    ["graduation year space/range matches", { graduationYear: "Batch of 2026 / 2027" }, { graduationYear: "2026" }],
    ["missing student graduation year does not false-fail", { graduationYear: "2026" }, { graduationYear: null }],
    ["missing opportunity graduation year passes", { graduationYear: null }, { graduationYear: "2029" }],
    ["PhD student eligible for Senior Research Fellowship", { experienceLevel: "SENIOR", educationLevel: "PHD", graduationYear: null }, { educationLevel: "PHD" }],
    ["Working Pro eligible for PG/Pro fellowship", { educationLevel: "WORKING_PRO", graduationYear: null }, { educationLevel: "WORKING_PRO" }],
    ["B.Tech alias normalizes to UG", { educationLevel: "B.Tech", graduationYear: null }, { educationLevel: "UG" }],
  ];

  it.each(gatePassCases)(
    "Eligibility Gate Pass: %s",
    (_label, oppOverrides, studentOverrides) => {
      const res = scoreOpportunityMatch(makeStudent(studentOverrides), makeOpp(oppOverrides));
      expect(res.eligible).toBe(true);
      expect(res.failedGates).toEqual([]);
      expect(res.score).toBeGreaterThan(0);
    }
  );

  // 25–38: Skills & Keyword Scoring Precision
  const skillCases: Array<[string, string, string, number, number]> = [
    ["3/3 exact skill match", "TypeScript, Node.js, PostgreSQL, Docker", "TypeScript, Node.js, PostgreSQL", 3, 0],
    ["partial 1/3 core skills", "TypeScript", "TypeScript, Go, Kubernetes", 1, 2],
    ["zero skill overlap still scores non-skill fit", "Figma", "Rust, C++, CUDA", 0, 3],
    ["empty required skills gives neutral skill baseline", "Python, React", "", 0, 0],
    ["case insensitive matching", "typescript, postgresql", "TypeScript, PostgreSQL", 2, 0],
    ["ReactJS substring/prefix match", "React", "React.js, Next.js", 1, 1],
    ["ML Python + PyTorch exact", "Python, PyTorch, TensorFlow", "Python, PyTorch", 2, 0],
    ["SQL + PostgreSQL overlap", "PostgreSQL, Python", "SQL, Docker", 1, 1],
    ["Java vs JavaScript boundary safety", "JavaScript", "Java, Spring Boot", 0, 2],
    ["C++ exact preserve", "C++, Python", "C++, CUDA", 1, 1],
    ["C#/.NET normalized", "C#", "C#, Azure", 1, 1],
    ["Node.js vs Express", "Node.js, Express", "Node.js, Express", 2, 0],
    ["multi-newline skills parsed cleanly", "Python\nFastAPI\nDocker", "Python; FastAPI", 2, 0],
    ["duplicate opp skills deduplicated", "Python", "Python, Python", 1, 0],
  ];

  it.each(skillCases)(
    "Skill Matching Case: %s",
    (_label, stuSkills, oppSkills, minMatched, minMissing) => {
      const res = scoreOpportunityMatch(
        makeStudent({ skills: stuSkills }),
        makeOpp({ skills: oppSkills, preferredSkills: null })
      );
      expect(res.eligible).toBe(true);
      expect(res.matchedSkills.length).toBeGreaterThanOrEqual(minMatched);
      expect(res.missingSkills.length).toBeGreaterThanOrEqual(minMissing);
    }
  );

  // 39–48: Category Weight Profiles, Mode/Location & Free/Paid Transparency
  const categoryFitCases: Array<[string, Partial<OpportunityMatchCandidate>, Partial<StudentMatchProfile>]> = [
    ["Remote internship matches Onsite-preferring student remotely", { mode: "REMOTE" }, { preferredModes: "ONSITE" }],
    ["Hybrid internship in Bengaluru matches Bengaluru student", { mode: "HYBRID", location: "Bengaluru" }, { preferredModes: "HYBRID", preferredLocations: "Bengaluru" }],
    ["Paid internship earns access bonus", { category: "internships", compensationType: "PAID", feeType: "FREE" }, {}],
    ["Hackathon prioritizes interests & theme", { category: "hackathons", opportunityType: "HACKATHON", skills: "AI, LLM", title: "Distributed AI Hack", hasPrizePool: true }, { interests: "AI, Distributed Systems", preferredCategories: "hackathons" }],
    ["Scholarship prioritizes academic match", { category: "scholarships", opportunityType: "SCHOLARSHIP", educationLevel: "UG", skills: null }, { educationLevel: "UG", preferredCategories: "scholarships" }],
    ["Workshop alignment", { category: "workshops", opportunityType: "WORKSHOP", title: "Docker Workshop", skills: "Docker" }, { skills: "Docker" }],
    ["Fellowship category alignment", { category: "fellowships", opportunityType: "FELLOWSHIP", title: "Open Source Fellowship", skills: "Git, TypeScript" }, { preferredCategories: "fellowships", skills: "Git, TypeScript" }],
    ["Competition category alignment", { category: "competitions", opportunityType: "COMPETITION", title: "Algorithms Cup", skills: "C++" }, { skills: "C++" }],
    ["Job fresher full-time weighting", { category: "jobs", opportunityType: "JOB", experienceLevel: "FRESHER", skills: "TypeScript, PostgreSQL" }, { skills: "TypeScript, PostgreSQL" }],
    ["Free hackathon without stipend still scores high on interest & free access", { category: "hackathons", opportunityType: "HACKATHON", compensationType: "NOT_DISCLOSED", feeType: "FREE" }, {}],
  ];

  it.each(categoryFitCases)(
    "Category Weighting Case: %s",
    (_label, oppOverrides, studentOverrides) => {
      const res = scoreOpportunityMatch(makeStudent(studentOverrides), makeOpp(oppOverrides));
      expect(res.eligible).toBe(true);
      expect(res.score).toBeGreaterThanOrEqual(35);
      expect(res.reasons.length).toBeGreaterThan(0);
    }
  );

  // 49–58: Ranking Invariants, Determinism, Fairness & Boundary Assertions
  it("49. ranks eligible strong matches strictly above partial matches and ineligible listings", () => {
    const strong = makeOpp({ id: "strong", skills: "TypeScript, Node.js, PostgreSQL, React" });
    const partial = makeOpp({ id: "partial", skills: "Go, Rust, Kubernetes", preferredCategories: undefined } as any);
    const expired = makeOpp({ id: "expired", deadline: pastDate, skills: "TypeScript, Node.js, PostgreSQL, React" });
    const ranked = rankOpportunitiesForStudent(makeStudent(), [expired, partial, strong]);
    expect(ranked.map((r) => r.opportunity.id)).toEqual(["strong", "partial", "expired"]);
    expect(ranked[2].match.eligible).toBe(false);
    expect(ranked[2].match.score).toBe(0);
  });

  it("50. produces identical deterministic scores across repeated evaluations", () => {
    const profile = makeStudent();
    const opp = makeOpp();
    const r1 = scoreOpportunityMatch(profile, opp, futureDate);
    const r2 = scoreOpportunityMatch(profile, opp, futureDate);
    expect(r1).toEqual(r2);
  });

  it("51. excludes Java false match against JavaScript when matching skills", () => {
    const res = scoreOpportunityMatch(
      makeStudent({ skills: "JavaScript" }),
      makeOpp({ skills: "Java", preferredSkills: null })
    );
    expect(res.matchedSkills).toEqual([]);
    expect(res.missingSkills).toContain("Java");
  });

  it("52. ignores arbitrary extra non-eligibility profile metadata (fairness check)", () => {
    const base = scoreOpportunityMatch(makeStudent(), makeOpp());
    const withProtectedBiasFields = scoreOpportunityMatch(
      { ...makeStudent(), college: "Tier-3 Local College", gender: "X", photo: "none" } as any,
      makeOpp()
    );
    expect(withProtectedBiasFields.score).toBe(base.score);
  });

  it("53. keeps score strictly within 0..100 bounds", () => {
    const maxed = scoreOpportunityMatch(makeStudent(), makeOpp());
    expect(maxed.score).toBeLessThanOrEqual(100);
    expect(maxed.score).toBeGreaterThanOrEqual(0);
  });

  it("54. explains every failed mandatory gate in human-readable reasons", () => {
    const res = scoreOpportunityMatch(
      makeStudent({ educationLevel: "HIGH_SCHOOL", graduationYear: "2029" }),
      makeOpp({ educationLevel: "PG", graduationYear: "2025", deadline: pastDate })
    );
    expect(res.eligible).toBe(false);
    expect(res.failedGates.length).toBeGreaterThanOrEqual(3);
    expect(res.reasons).toEqual(res.failedGates);
  });

  it("55. surfaces missing skills clearly for Student Skill Gap actionability", () => {
    const res = scoreOpportunityMatch(
      makeStudent({ skills: "TypeScript" }),
      makeOpp({ skills: "TypeScript, GraphQL, Redis", preferredSkills: null })
    );
    expect(res.matchedSkills).toEqual(["TypeScript"]);
    expect(res.missingSkills).toEqual(["GraphQL", "Redis"]);
  });

  it("56. checks high school vs scholarship PhD restriction independently", () => {
    const res = scoreOpportunityMatch(
      makeStudent({ educationLevel: "HIGH_SCHOOL" }),
      makeOpp({ category: "scholarships", opportunityType: "SCHOLARSHIP", educationLevel: "ANY", eligibility: "PhD only research grant", graduationYear: null })
    );
    expect(res.eligible).toBe(false);
    expect(res.score).toBe(0);
  });
});
