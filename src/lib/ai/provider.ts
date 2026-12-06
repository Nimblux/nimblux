import { prisma } from "@/lib/prisma";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { sanitizePromptInput, stripPiiFromText, parseCsvList } from "./sanitize";

export type AiToolType =
  | "ASSISTANT"
  | "RESUME_ANALYZER"
  | "RESUME_BUILDER"
  | "COVER_LETTER"
  | "SKILL_GAP"
  | "ROADMAP"
  | "INTERVIEW_COACH"
  | "PROJECT_IDEAS"
  | "HACKATHON_ASSISTANT"
  | "APPLICATION_ANSWER";

const MAX_DAILY_AI_RUNS = 50;

export interface AiExecutionContext {
  userId: string;
  toolType: AiToolType;
  targetRole?: string;
  prompt?: string;
  profile?: {
    educationLevel?: string | null;
    graduationYear?: string | null;
    skills?: string | null;
    interests?: string | null;
    careerGoals?: string | null;
    currentCourse?: string | null;
  };
  opportunityContext?: {
    title: string;
    organization: string;
    category: string;
    skills?: string | null;
    eligibility?: string | null;
    description?: string | null;
  };
  resumeText?: string | null;
}

export async function checkDailyAiQuota(userId: string) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const usedToday = await prisma.aiUsageLog.count({
    where: { userId, createdAt: { gte: startOfDay } },
  });

  return {
    usedToday,
    limit: MAX_DAILY_AI_RUNS,
    remaining: Math.max(0, MAX_DAILY_AI_RUNS - usedToday),
    allowed: usedToday < MAX_DAILY_AI_RUNS,
  };
}

async function tryExternalLlmEnhancement(
  systemInstruction: string,
  userPrompt: string
): Promise<{ provider: string; text: string } | null> {
  const externalEnabled = await isFeatureEnabled("AI_EXTERNAL_LLM");
  if (!externalEnabled) return null;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const sanitizedUserPrompt = stripPiiFromText(sanitizePromptInput(userPrompt, 5000));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: sanitizedUserPrompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 900 },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === "string" && text.trim()) {
          return { provider: "GEMINI_API", text: text.trim() };
        }
      }
    }

    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: sanitizedUserPrompt },
          ],
          temperature: 0.35,
          max_tokens: 900,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim()) {
          return { provider: "OPENAI_API", text: text.trim() };
        }
      }
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }

  return null;
}

export async function runIndependentAiTool(ctx: AiExecutionContext) {
  const startedAt = Date.now();
  const quota = await checkDailyAiQuota(ctx.userId);
  if (!quota.allowed) {
    throw new Error(`Daily NIMBLUX AI quota (${quota.limit} runs) reached. Try again tomorrow.`);
  }

  const targetRole = sanitizePromptInput(ctx.targetRole || "Software Engineer", 120);
  const promptText = sanitizePromptInput(ctx.prompt || "", 4000);
  const skills = parseCsvList(ctx.profile?.skills);
  const interests = parseCsvList(ctx.profile?.interests);

  let resultPayload: Record<string, unknown> = {};
  let providerUsed = "LOCAL_DETERMINISTIC";

  const opp = ctx.opportunityContext;
  const oppSkills = opp ? parseCsvList(opp.skills) : [];

  if (ctx.toolType === "COVER_LETTER") {
    const matching = skills.filter((s) =>
      oppSkills.some((o) => o.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(o.toLowerCase()))
    );
    const highlightSkills = (matching.length > 0 ? matching : skills.slice(0, 4)).join(", ") || "software engineering fundamentals";
    const org = opp?.organization || "[Target Organization]";
    const roleTitle = opp?.title || targetRole;

    const draft = [
      `Dear ${org} Hiring Team,`,
      ``,
      `I am writing to express my strong interest in the ${roleTitle} opportunity${ctx.profile?.currentCourse ? ` as a ${ctx.profile.currentCourse} student` : ""}. Having focused on ${highlightSkills}, I am excited to contribute measurable engineering work to your team.`,
      ``,
      `In my recent coursework and technical projects, I applied ${skills.slice(0, 3).join(", ") || targetRole} to build reliable software with clear attention to testing, clean architecture, and real user impact. I particularly value ${org}'s focus on practical execution.`,
      ``,
      `Thank you for considering my application. I would welcome the opportunity to discuss how my skills align with your goals.`,
      ``,
      `Sincerely,`,
      `[Your Full Name]`,
    ].join("\n");

    resultPayload = {
      draft,
      highlightedSkills: matching.length > 0 ? matching : skills.slice(0, 4),
      truthfulnessReminder: "Review and insert only verified metrics and real projects you built before sending.",
    };
  } else if (ctx.toolType === "RESUME_BUILDER") {
    const bulletTemplates = (skills.length > 0 ? skills.slice(0, 4) : [targetRole, "TypeScript", "SQL"]).map(
      (sk) =>
        `Designed and tested a production-style ${sk} module for [Project Name], improving [specific reliability or latency metric] by [verified %].`
    );
    resultPayload = {
      summary: `${ctx.profile?.educationLevel || "Engineering"} student focusing on ${targetRole} with hands-on experience in ${skills.join(", ") || "software development"}.`,
      bulletTemplates,
      recommendedSections: ["Summary", "Education", "Technical Skills", "Verified Projects", "Achievements & Hackathons"],
    };
  } else if (ctx.toolType === "SKILL_GAP") {
    const roleBenchmarks: Record<string, string[]> = {
      "software engineer": ["TypeScript", "Data Structures", "SQL", "Git", "REST APIs", "Testing", "Docker"],
      "ai / ml engineer": ["Python", "PyTorch", "Linear Algebra", "SQL", "FastAPI", "Evaluation Metrics", "Docker"],
      "backend engineer": ["Node.js", "Python", "PostgreSQL", "Redis", "Authentication", "Docker", "System Design"],
      "frontend engineer": ["React", "TypeScript", "Next.js", "Accessibility (a11y)", "Tailwind CSS", "Testing"],
    };
    const key =
      Object.keys(roleBenchmarks).find((k) => targetRole.toLowerCase().includes(k.split(" ")[0])) ||
      "software engineer";
    const required = oppSkills.length > 0 ? oppSkills : roleBenchmarks[key];
    const currentLower = new Set(skills.map((s) => s.toLowerCase()));
    const have = required.filter((r) => currentLower.has(r.toLowerCase()));
    const gaps = required.filter((r) => !currentLower.has(r.toLowerCase()));

    resultPayload = {
      targetRole,
      coveredSkills: have,
      missingSkills: gaps,
      recommendedActions: gaps.map((g) => ({
        skill: g,
        action: `Complete a hands-on project module using ${g} and document benchmark tests on GitHub.`,
        resourceHref: `/opportunities?skills=${encodeURIComponent(g)}`,
      })),
    };
  } else if (ctx.toolType === "ROADMAP") {
    const weeks = 8;
    const focusSkills = (skills.length > 0 ? skills.slice(0, 3) : ["Core Fundamentals", targetRole, "System Design"]);
    const phases = [
      { weekRange: "Weeks 1–2", milestone: "Foundations & Resume Verification", tasks: [`Audit profile & resume against ${targetRole} requirements`, `Build 1 tested baseline project using ${focusSkills[0]}`] },
      { weekRange: "Weeks 3–4", milestone: "Core Stack & Problem Solving", tasks: ["Complete 20 targeted coding & debugging exercises", "Publish architecture README & live demo"] },
      { weekRange: "Weeks 5–6", milestone: "Hackathons & Public Credentials", tasks: ["Join 1 verified NIMBLUX hackathon to build team delivery evidence", "Request peer code review & document trade-offs"] },
      { weekRange: "Weeks 7–8", milestone: "Applications & Interview Readiness", tasks: ["Practice 4 structured STAR behavioral & system walkthroughs", `Apply directly to matched ${targetRole} openings on NIMBLUX`] },
    ];
    resultPayload = { targetRole, timeframeWeeks: weeks, phases };
  } else if (ctx.toolType === "INTERVIEW_COACH") {
    resultPayload = {
      targetRole,
      questions: [
        {
          type: "Technical Architecture",
          question: `Walk through the hardest debugging or scaling challenge you solved in ${skills[0] || targetRole}. What trade-offs did you consider?`,
          evaluationFocus: "Clarity on constraints, alternatives considered, failure modes, and measurable verification.",
        },
        {
          type: "Data & Correctness",
          question: "How do you validate user inputs and prevent authorization/IDOR bugs across backend API endpoints?",
          evaluationFocus: "Server-side ownership scoping, schema validation, and explicit negative testing.",
        },
        {
          type: "Behavioral (STAR)",
          question: "Tell me about a time a teammate disagreed on implementation approach or a deadline slipped. How did you handle it?",
          evaluationFocus: "Situation, Task, Action, and concrete verified Result.",
        },
      ],
    };
  } else if (ctx.toolType === "PROJECT_IDEAS") {
    const seed = skills[0] || interests[0] || targetRole;
    resultPayload = {
      targetRole,
      ideas: [
        {
          title: `Open Telemetry & Latency Inspector for ${seed}`,
          scope: "2-Week Portfolio Build",
          deliverables: ["CLI + dashboard visualizer", "Automated Vitest/Pytest benchmark suite", "Clear architecture diagram"],
        },
        {
          title: `Accessible Study & Deadline Planner with Offline Sync`,
          scope: "Hackathon-Ready MVP",
          deliverables: ["Keyboard-accessible UI", "ICS export integration", "Strict RBAC & unit test coverage"],
        },
        {
          title: `Verified Portfolio Credential Verifier Tool`,
          scope: "Systems & Security Project",
          deliverables: ["SHA-256 document verification", "Signed token check", "Zero-dependency verification API"],
        },
      ],
    };
  } else if (ctx.toolType === "HACKATHON_ASSISTANT") {
    resultPayload = {
      theme: promptText || targetRole,
      checklist: [
        "1-sentence user problem statement grounded in measurable pain",
        "Narrow 36-hour scope: ship 1 complete end-to-end user flow live",
        "Prepare 3-minute demo script covering Problem -> Live Working Flow -> Architecture -> Verified Next Step",
      ],
      suggestedTeamRoles: ["Frontend & Accessibility Lead", "Backend API & Database Engineer", "AI / Domain Pipeline & Demo Presenter"],
    };
  } else if (ctx.toolType === "APPLICATION_ANSWER") {
    const question = promptText || "Why do you want to join this opportunity?";
    resultPayload = {
      question,
      structuredOutline: [
        `Hook: Connect your work in ${skills.slice(0, 3).join(", ") || targetRole} specifically to ${opp?.organization || "this organization"}'s mission.`,
        "Evidence: Cite 1 real project you built, the constraints you handled, and the verified outcome.",
        "Forward fit: State what you aim to learn and contribute during the program.",
      ],
    };
  } else {
    // ASSISTANT
    const external = await tryExternalLlmEnhancement(
      "You are NIMBLUX AI, an honest, independent career advisor for students on nimblux.xyz. Never invent stats, guarantees, or external platforms.",
      `Role focus: ${targetRole}\nStudent skills: ${skills.join(", ")}\nQuestion: ${promptText}`
    );
    if (external) {
      providerUsed = external.provider;
      resultPayload = { answer: external.text };
    } else {
      resultPayload = {
        answer: [
          `Here is a focused NIMBLUX recommendation for "${promptText || targetRole}":`,
          `1. Skills baseline detected: ${skills.length > 0 ? skills.join(", ") : "None listed yet — add your core technical skills in Profile to sharpen matching"}.`,
          `2. Next immediate step: Run the Opportunity Matcher (/ai?tab=matcher) to check mandatory eligibility gates across verified openings, then upload your resume to inspect keyword gaps.`,
          `3. Explore verified listings directly matching your skills on /opportunities?skills=${encodeURIComponent(skills[0] || targetRole)}.`,
        ].join("\n\n"),
      };
    }
  }

  const latencyMs = Date.now() - startedAt;
  await prisma.aiUsageLog.create({
    data: {
      userId: ctx.userId,
      toolType: ctx.toolType,
      provider: providerUsed,
      status: "SUCCESS",
      latencyMs,
    },
  });

  return {
    toolType: ctx.toolType,
    provider: providerUsed,
    quota: { ...quota, usedToday: quota.usedToday + 1, remaining: Math.max(0, quota.remaining - 1) },
    result: resultPayload,
  };
}
