import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPrismaConnectionError, recordDbQueryResult } from "@/lib/db-health";
import { AI_QUIZ_SLUG, QUIZ_START, QUIZ_END, REGISTRATION_CLOSE } from "@/lib/ai-quiz";
import { attemptEnd, publicQuestions, parseQuizBank, scoreQuiz } from "@/lib/ai-quiz-questions";

export const dynamic = "force-dynamic";
const reply = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (error: string, status = 400) => reply({ error }, status);
type Attempt = { startedAt?: number; submittedAt?: number; score?: number };
function readAttempt(raw: string | null): Attempt {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    if (value && typeof value === "object") return value;
  } catch {}
  return {};
}
async function context() {
  const opportunity = await prisma.opportunity.findUnique({
    where: { slug: AI_QUIZ_SLUG },
    select: { id: true, status: true, isExternal: true, organization: true },
  });
  return opportunity?.status === "APPROVED" && !opportunity.isExternal && opportunity.organization === "NIMBLUX" ? opportunity : null;
}

export async function GET() {
  try {
    const bank = parseQuizBank(process.env.NIMBLUX_AI_QUIZ_BANK);
    if (!bank) return fail("Quiz setup is not available yet.", 503);
    const opportunity = await context();
    if (!opportunity) return fail("This quiz is not open for registration yet.", 404);
    const user = await getCurrentUser();
    const now = Date.now();
    if (!user) return reply({ signedIn: false, now });
    const registration = await prisma.opportunityRegistration.findUnique({
      where: { opportunityId_userId: { opportunityId: opportunity.id, userId: user.id } },
      select: { status: true, answers: true },
    });
    const registered = registration?.status === "REGISTERED";
    const state = registered ? readAttempt(registration.answers) : {};
    const endAt = state.startedAt ? attemptEnd(state.startedAt) : null;
    const canResume = !!endAt && now < endAt && now >= QUIZ_START && !state.submittedAt;
    return reply({
      signedIn: true, registered, now, endAt, submitted: Boolean(state.submittedAt),
      score: now >= QUIZ_END ? state.score : undefined,
      questions: canResume ? publicQuestions(bank) : undefined,
    });
  } catch (error) {
    recordDbQueryResult({ route: "/api/ai-quiz", durationMs: 0, error });
    if (isPrismaConnectionError(error)) {
      return fail("Quiz service is temporarily busy. Please retry shortly.", 503);
    }
    return fail("Unable to load quiz status.", 500);
  }
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in to your NIMBLUX account first.", 401);
  const bank = parseQuizBank(process.env.NIMBLUX_AI_QUIZ_BANK);
  if (!bank) return fail("Quiz setup is not available yet.", 503);
  const opportunity = await context();
  if (!opportunity) return fail("This quiz is not open for registration yet.", 404);
  const body = await req.json().catch(() => null);
  const now = Date.now();
  const key = { opportunityId: opportunity.id, userId: user.id };
  if (body?.action === "register") {
    if (now >= REGISTRATION_CLOSE) return fail("Registration has closed.");
    await prisma.opportunityRegistration.createMany({
      data: [{ ...key, name: user.name, email: user.email, status: "REGISTERED" }],
      skipDuplicates: true,
    });
    return reply({ ok: true });
  }
  if (body?.action !== "start" && body?.action !== "submit") return fail("Unknown action.");
  if (now < QUIZ_START || now >= QUIZ_END) return fail("The quiz window is not open.");
  const registration = await prisma.opportunityRegistration.findUnique({ where: { opportunityId_userId: key } });
  if (registration?.status !== "REGISTERED") return fail("Register before attempting the quiz.", 403);
  const state = readAttempt(registration.answers);
  const lock = { id: registration.id, status: "REGISTERED", answers: registration.answers };
  if (state.submittedAt) return fail("You already submitted this quiz.", 409);
  if (body.action === "start") {
    if (state.startedAt) {
      if (now >= attemptEnd(state.startedAt)) return fail("Your attempt has ended.", 409);
      return reply({ ok: true });
    }
    const saved = await prisma.opportunityRegistration.updateMany({
      where: lock, data: { answers: JSON.stringify({ startedAt: now }) },
    });
    return saved.count ? reply({ ok: true }) : fail("An attempt is already starting. Refresh to resume.", 409);
  }
  if (!state.startedAt || now >= attemptEnd(state.startedAt)) return fail("Your attempt has ended or has not started.", 409);
  const score = scoreQuiz(bank, body.answers);
  if (score === null) return fail("Invalid quiz answers.");
  const saved = await prisma.opportunityRegistration.updateMany({
    where: lock,
    data: { answers: JSON.stringify({ startedAt: state.startedAt, submittedAt: now, score }) },
  });
  return saved.count ? reply({ ok: true }) : fail("This attempt has already changed. Refresh to check its status.", 409);
}
