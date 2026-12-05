import { DURATION, QUIZ_END } from "./ai-quiz";

export type QuizBank = [string, string[], number][];
export function parseQuizBank(raw?: string): QuizBank | null {
  try {
    const v = JSON.parse(raw ?? "");
    if (!Array.isArray(v) || v.length !== 15) return null;
    return v.every(([prompt, choices, correct]) => typeof prompt === "string" && prompt.trim().length &&
      Array.isArray(choices) && choices.length === 4 && choices.every(c => typeof c === "string" && c.trim().length) &&
      Number.isInteger(correct) && correct >= 0 && correct < 4) ? v : null;
  } catch { return null; }
}
export function publicQuestions(bank: QuizBank) {
  return bank.map(([prompt, options]) => ({ prompt, options }));
}
export function scoreQuiz(bank: QuizBank, answers: unknown): number | null {
  if (!Array.isArray(answers) || answers.length !== bank.length) return null;
  let marks = 0;
  for (let i = 0; i < bank.length; i++) {
    const value = answers[i];
    if (value === null) continue;
    if (!Number.isInteger(value) || value < 0 || value >= bank[i][1].length) return null;
    if (value === bank[i][2]) marks++;
  }
  return marks;
}
export function attemptEnd(startedAt: number) {
  return Math.min(startedAt + DURATION, QUIZ_END);
}
