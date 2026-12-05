import { describe, expect, it } from "vitest";
import { DURATION, QUIZ_END, QUIZ_START, REGISTRATION_CLOSE } from "../src/lib/ai-quiz";
import { attemptEnd, parseQuizBank, publicQuestions, scoreQuiz, type QuizBank } from "../src/lib/ai-quiz-questions";

const bank: QuizBank = Array.from({ length: 15 }, (_, i) => ["Sample " + i, ["A", "B", "C", "D"], i % 4]);
describe("native AI quiz", () => {
  it("accepts a complete private bank only", () => {
    expect(parseQuizBank(JSON.stringify(bank))).toEqual(bank);
    expect(parseQuizBank("invalid")).toBeNull();
    expect(parseQuizBank(JSON.stringify(bank.slice(0, 14)))).toBeNull();
    expect(parseQuizBank(JSON.stringify([...bank.slice(1), ["bad", ["A","B","C","D"], 4]]))).toBeNull();
  });
  it("never sends the key with the public questions", () => {
    expect(publicQuestions(bank)[1]).toEqual({ prompt: "Sample 1", options: ["A","B","C","D"] });
  });
  it("scores correct answers and leaves blanks unpenalized", () => {
    const all = bank.map(item => item[2]);
    expect(scoreQuiz(bank, all)).toBe(15);
    expect(scoreQuiz(bank, [null, ...all.slice(1)])).toBe(14);
    expect(scoreQuiz(bank, [...all.slice(0, 14), 99])).toBeNull();
    expect(scoreQuiz(bank, all.slice(0, 4))).toBeNull();
  });
  it("enforces the IST schedule and caps late starts", () => {
    expect(new Date(REGISTRATION_CLOSE).toISOString()).toBe("2027-01-01T18:30:00.000Z");
    expect(new Date(QUIZ_START).toISOString()).toBe("2027-01-03T12:30:00.000Z");
    expect(attemptEnd(QUIZ_START)).toBe(QUIZ_START + DURATION);
    expect(attemptEnd(QUIZ_END - 1000)).toBe(QUIZ_END);
  });
});
