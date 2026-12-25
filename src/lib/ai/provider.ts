import { prisma } from "@/lib/prisma";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { sanitizePromptInput, stripPiiFromText, parseCsvList } from "./sanitize";
import {getCareerBenchmark, localCareerAnswer} from "./career-guidance";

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
  allowExternal?: boolean;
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
    const highlightSkills = (matching.length > 0 ? matching : skills.slice(0, 4)).join(", ") || "[your relevant verified skills]";
    const org = opp?.organization || "[Target Organization]";
    const roleTitle = opp?.title || targetRole;

    const draft = [
      `Dear ${org} Hiring Team,`,
      ``,
      `I am applying for the ${roleTitle} opportunity${ctx.profile?.currentCourse ? ` as a ${ctx.profile.currentCourse} student` : ""}. My relevant skills include ${highlightSkills}.`,
      ``,
      `[Describe one real project or experience: your own contribution, the technology or method you used, and a verified outcome. Explain why that evidence fits this specific role.]`,
      ``,
      `[Add one genuine reason this organization or opportunity interests you. Refer to the actual job description rather than a generic claim.]`,
      ``,
      `Thank you for considering my application. I would welcome the opportunity to discuss how my skills align with your goals.`,
      ``,
      `Sincerely,`,
      `[Your Full Name]`,
    ].join("\n");

    resultPayload = {
      draft,
      highlightedSkills: matching.length > 0 ? matching : skills.slice(0, 4),
      tailoringContext: promptText || "Add the role requirements, organization, and your actual project context.",
      truthfulnessReminder: "Review and insert only verified metrics and real projects you built before sending.",
    };
  } else if (ctx.toolType === "RESUME_BUILDER") {
    const bulletTemplates = (skills.length > 0 ? skills.slice(0, 4) : [targetRole, "TypeScript", "SQL"]).map(
      (sk) =>
        `Designed and tested a production-style ${sk} module for [Project Name], improving [specific reliability or latency metric] by [verified %].`
    );
    resultPayload = {
      summary: `[Current education] student targeting ${targetRole}. Relevant skills: ${skills.join(", ") || "[skills you have actually used]"}. [Add one verified achievement or project contribution.]`,
      bulletTemplates,
      recommendedSections: ["Summary", "Education", "Technical Skills", "Verified Projects", "Achievements & Hackathons"],
    };
  } else if (ctx.toolType === "SKILL_GAP") {
    const benchmark = getCareerBenchmark(targetRole);
    const required = oppSkills.length > 0 ? oppSkills : benchmark.skills;
    const currentLower = new Set(skills.map((s) => s.toLowerCase()));
    const have = required.filter((r) => currentLower.has(r.toLowerCase()));
    const gaps = required.filter((r) => !currentLower.has(r.toLowerCase()));

    resultPayload = {
      targetRole,
      benchmarkSource: oppSkills.length ? "Skills listed by the selected opportunity" : `Illustrative ${benchmark.label} benchmark; compare with the official employer description.`,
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
    const benchmark = getCareerBenchmark(targetRole);
    const focusSkills = (skills.length > 0 ? skills.slice(0, 3) : benchmark.skills.slice(0,3));
    const phases = [
      { weekRange: "Weeks 1–2", milestone: "Foundations & Resume Verification", tasks: [`Audit profile & resume against ${targetRole} requirements`, `Build 1 tested baseline project using ${focusSkills[0]}`] },
      { weekRange: "Weeks 3–4", milestone: "Core Stack & Problem Solving", tasks: ["Complete 20 targeted coding & debugging exercises", "Publish architecture README & live demo"] },
      { weekRange: "Weeks 5–6", milestone: "Practical evidence", tasks: ["Complete a small role-relevant project or participate in a suitable community event", "Request peer review and document what improved"] },
      { weekRange: "Weeks 7–8", milestone: "Applications & Interview Readiness", tasks: ["Practice 4 structured STAR behavioral & system walkthroughs", `Apply directly to matched ${targetRole} openings on NIMBLUX`] },
    ];
    resultPayload = { targetRole, timeframeWeeks: weeks, focus: promptText || benchmark.label, phases };
  } else if (ctx.toolType === "INTERVIEW_COACH") {
    resultPayload = {
      targetRole,
      focus: promptText || "Role-relevant practice",
      questions: [
        {
          type: "Technical Architecture",
          question: `Walk through the hardest debugging or scaling challenge you solved in ${skills[0] || targetRole}. What trade-offs did you consider?`,
          evaluationFocus: "Clarity on constraints, alternatives considered, failure modes, and measurable verification.",
        },
        {
          type: "Data & Correctness",
          question: `Choose a key ${getCareerBenchmark(targetRole).label.toLowerCase()} skill: ${getCareerBenchmark(targetRole).skills.slice(0,3).join(", ")}. How would you approach a small real-world task and verify the outcome?`,
          evaluationFocus: "Relevant fundamentals, clear reasoning, verification and limits of your approach.",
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
      focus: promptText || seed,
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
        "Choose a realistic scope for the event duration: ship one complete end-to-end user flow",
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
    const cleanQuestion = stripPiiFromText(promptText);
    // Do not send identifying data, credentials, profile details or résumé-like
    // text. Live mode is opt-in; local guidance is the default.
    const eligibleQuestion = cleanQuestion === promptText &&
      !/(password|credential|secret|api[ -]?key|passport|aadhaar|pan card|home address|full name|my name is|resume text|cv text|\b(?:resume|résumé|cv)\s*:)/i.test(promptText) &&
      !(/\beducation\b/i.test(promptText) && /\bexperience\b/i.test(promptText) && /\bskills\b/i.test(promptText)) &&
      promptText.length <= 1000;
    const external = ctx.allowExternal && eligibleQuestion ? await tryExternalLlmEnhancement(
      "You are NIMBLUX AI, an honest, independent career advisor for students on nimblux.in. Never invent stats, guarantees, or external platforms.",
      promptText
    ) : null;
    if (external) {
      providerUsed = external.provider;
      resultPayload = { answer: external.text };
    } else {
      resultPayload = { answer: localCareerAnswer(promptText || targetRole, targetRole, skills) };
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
