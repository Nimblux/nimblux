import { prisma } from "@/lib/prisma";

export interface FeatureFlagDefinition {
  key: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  phase: "PHASE_1" | "PHASE_2" | "PHASE_3" | "PHASE_4" | "PHASE_5" | "PHASE_6";
  requiresEnv?: string;
}

export const FEATURE_FLAG_DEFINITIONS: FeatureFlagDefinition[] = [
  {
    key: "THEME_SYSTEM",
    name: "Light, Dark & System Theme",
    description: "Enables light, dark, and system theme switching across NIMBLUX.",
    defaultEnabled: true,
    phase: "PHASE_1",
  },
  {
    key: "GLOBAL_COMMAND_SEARCH",
    name: "Global Command Search (Cmd/Ctrl+K)",
    description: "Keyboard-accessible global opportunity, event, hackathon, and tool search.",
    defaultEnabled: true,
    phase: "PHASE_1",
  },
  {
    key: "STUDENT_CALENDAR",
    name: "Deadline Calendar & ICS Export",
    description: "Student calendar view with .ics file downloads and Google Calendar links.",
    defaultEnabled: true,
    phase: "PHASE_1",
  },
  {
    key: "ORGANIZER_CUSTOM_FORMS",
    name: "Organizer Custom Application Form Builder",
    description: "Visual custom form builder and dynamic validation for native applications.",
    defaultEnabled: true,
    phase: "PHASE_2",
  },
  {
    key: "EMAIL_JOBS_AUDIT",
    name: "Transactional Email Queue & Logs",
    description: "Persists transactional email dispatch outcomes with idempotency tracking.",
    defaultEnabled: true,
    phase: "PHASE_2",
    requiresEnv: "SMTP_HOST",
  },
  {
    key: "AI_CAREER_SUITE",
    name: "Independent NIMBLUX AI Hub & Tools",
    description: "Enables AI career assistant, resume analyzer, explainable matcher, and tools.",
    defaultEnabled: true,
    phase: "PHASE_3",
  },
  {
    key: "AI_EXTERNAL_LLM",
    name: "Optional External LLM Enhancement",
    description: "Uses Gemini or OpenAI when API credentials are configured; falls back cleanly otherwise.",
    defaultEnabled: false,
    phase: "PHASE_3",
    requiresEnv: "GEMINI_API_KEY",
  },
  {
    key: "COMMUNITY_GROWTH",
    name: "Leaderboards, Referrals, Ambassadors & Showcase",
    description: "Enables verified leaderboard, referrals ledger, campus ambassadors, and project showcase.",
    defaultEnabled: true,
    phase: "PHASE_4",
  },
  {
    key: "LEARNING_PORTAL",
    name: "Learn Tracks & Guides",
    description: "Enables structured career learning paths and interview/hackathon guides.",
    defaultEnabled: true,
    phase: "PHASE_4",
  },
  {
    key: "PARTNER_PORTAL",
    name: "Partner & Sponsor Inquiry Portal",
    description: "Enables public /partners onboarding intake and admin partner triage.",
    defaultEnabled: true,
    phase: "PHASE_5",
  },
  {
    key: "PAYMENTS_ENABLED",
    name: "Razorpay Billing & Pro Subscriptions",
    description: "Remains disabled until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured.",
    defaultEnabled: false,
    phase: "PHASE_6",
    requiresEnv: "RAZORPAY_KEY_ID",
  },
];

export function hasRequiredEnv(envKey?: string | null): boolean {
  if (!envKey) return true;
  if (envKey === "GEMINI_API_KEY") {
    return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
  }
  if (envKey === "RAZORPAY_KEY_ID") {
    return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  }
  return Boolean(process.env[envKey]);
}

export async function ensureFeatureFlagsSeeded() {
  for (const def of FEATURE_FLAG_DEFINITIONS) {
    await prisma.featureFlag.upsert({
      where: { key: def.key },
      update: {
        name: def.name,
        description: def.description,
        phase: def.phase,
        requiresEnv: def.requiresEnv ?? null,
      },
      create: {
        key: def.key,
        name: def.name,
        description: def.description,
        enabled: def.requiresEnv ? hasRequiredEnv(def.requiresEnv) && def.defaultEnabled : def.defaultEnabled,
        phase: def.phase,
        requiresEnv: def.requiresEnv ?? null,
      },
    });
  }
}

export async function getAllFeatureFlags() {
  try {
    const dbFlags = await prisma.featureFlag.findMany({ orderBy: [{ phase: "asc" }, { key: "asc" }] });
    const dbMap = new Map(dbFlags.map((f) => [f.key, f]));

    return FEATURE_FLAG_DEFINITIONS.map((def) => {
      const dbFlag = dbMap.get(def.key);
      const envConfigured = hasRequiredEnv(def.requiresEnv);
      const rawEnabled = dbFlag ? dbFlag.enabled : def.defaultEnabled;
      const effectiveEnabled = def.key === "PAYMENTS_ENABLED" || def.key === "AI_EXTERNAL_LLM"
        ? rawEnabled && envConfigured
        : rawEnabled;

      return {
        key: def.key,
        name: def.name,
        description: def.description,
        phase: def.phase,
        requiresEnv: def.requiresEnv ?? null,
        envConfigured,
        enabled: effectiveEnabled,
        storedEnabled: rawEnabled,
        updatedAt: dbFlag?.updatedAt ?? null,
      };
    });
  } catch {
    return FEATURE_FLAG_DEFINITIONS.map((def) => {
      const envConfigured = hasRequiredEnv(def.requiresEnv);
      return {
        key: def.key,
        name: def.name,
        description: def.description,
        phase: def.phase,
        requiresEnv: def.requiresEnv ?? null,
        envConfigured,
        enabled: def.key === "PAYMENTS_ENABLED" || def.key === "AI_EXTERNAL_LLM"
          ? def.defaultEnabled && envConfigured
          : def.defaultEnabled,
        storedEnabled: def.defaultEnabled,
        updatedAt: null,
      };
    });
  }
}

export async function isFeatureEnabled(key: string): Promise<boolean> {
  const flags = await getAllFeatureFlags();
  const found = flags.find((f) => f.key === key);
  return Boolean(found?.enabled);
}
